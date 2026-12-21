// Shared provider router for Supabase Edge Functions (Deno).
// Keys remain server-side. Providers are best-effort; no free-tier quota is guaranteed.
export type ChatTurn = { role: "user" | "model"; content: string };
export type ProviderReply = { text: string; provider: string; model: string };

type ProviderConfig = {
  name: string;
  key: string;
  model: string;
  endpoint: string;
};

const timeoutMs = 8_000;

function configuredProviders(): ProviderConfig[] {
  const providers: ProviderConfig[] = [];
  const geminiKey =
    Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_API_KEY");
  if (geminiKey)
    providers.push({
      name: "gemini",
      key: geminiKey,
      model: Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash",
      endpoint: "https://generativelanguage.googleapis.com/v1beta",
    });

  const groqKey = Deno.env.get("GROQ_API_KEY");
  if (groqKey)
    providers.push({
      name: "groq",
      key: groqKey,
      model: Deno.env.get("GROQ_MODEL") || "llama-3.3-70b-versatile",
      endpoint: "https://api.groq.com/openai/v1",
    });

  const openRouterKey = Deno.env.get("OPENROUTER_API_KEY");
  if (openRouterKey)
    providers.push({
      name: "openrouter",
      key: openRouterKey,
      model:
        Deno.env.get("OPENROUTER_MODEL") ||
        "meta-llama/llama-3.3-70b-instruct:free",
      endpoint: "https://openrouter.ai/api/v1",
    });

  return providers;
}

function shouldFailOver(status: number): boolean {
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

async function callGemini(
  provider: ProviderConfig,
  system: string,
  history: ChatTurn[],
  message: string,
): Promise<string> {
  const contents = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.content }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];
  const response = await fetch(
    `${provider.endpoint}/models/${provider.model}:generateContent`,
    {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": provider.key,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: system }] },
        contents,
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 1600,
          topP: 0.9,
        },
      }),
    },
  );
  if (!response.ok) {
    const error = new Error(`Gemini returned ${response.status}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text || "")
    .join("")
    .trim();
  if (!text) throw new Error("Gemini returned an empty response");
  return text;
}

async function callOpenAICompatible(
  provider: ProviderConfig,
  system: string,
  history: ChatTurn[],
  message: string,
): Promise<string> {
  const response = await fetch(`${provider.endpoint}/chat/completions`, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.key}`,
      ...(provider.name === "openrouter"
        ? { "HTTP-Referer": "https://bcavault.in", "X-Title": "BCA Vault" }
        : {}),
    },
    body: JSON.stringify({
      model: provider.model,
      messages: [
        { role: "system", content: system },
        ...history.map((turn) => ({
          role: turn.role === "model" ? "assistant" : "user",
          content: turn.content,
        })),
        { role: "user", content: message },
      ],
      temperature: 0.55,
      max_tokens: 1600,
    }),
  });
  if (!response.ok) {
    const error = new Error(`${provider.name} returned ${response.status}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`${provider.name} returned an empty response`);
  return text;
}

export async function generateWithFallback(
  system: string,
  history: ChatTurn[],
  message: string,
): Promise<ProviderReply | null> {
  const providers = configuredProviders();
  for (const provider of providers) {
    for (let attempt = 0; attempt < 2; attempt++)
      try {
        const text =
          provider.name === "gemini"
            ? await callGemini(provider, system, history, message)
            : await callOpenAICompatible(provider, system, history, message);
        return { text, provider: provider.name, model: provider.model };
      } catch (error) {
        const status = (error as Error & { status?: number }).status;
        // Invalid credentials/configuration should not be retried on every request.
        if (status && !shouldFailOver(status)) {
          console.error(
            `AI provider ${provider.name} configuration/request failure:`,
            status,
          );
          break;
        }
        if (!attempt && status && status >= 500) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
        console.warn(
          `AI provider ${provider.name} unavailable; trying next configured provider.`,
          status,
        );
        break;
      }
  }
  return null;
}
