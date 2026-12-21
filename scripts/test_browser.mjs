import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const server = await preview({
  preview: { host: "127.0.0.1", port: 4177, strictPort: true },
});
const base = "http://127.0.0.1:4177";
const user = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "student@example.org",
  user_metadata: {},
  app_metadata: {},
};
const session = {
  expires_in: 3600,
  access_token: "fixture",
  refresh_token: "fixture",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user,
  token_type: "bearer",
};
const subject = {
  id: "subject",
  title: "C programming",
  code: "101",
  semester: 1,
};
const task = {
  id: "task",
  title: "Trace recursion",
  done: false,
  deadline: "2027-01-15",
};
const game = {
  id: "sql",
  title: "SQL result lab",
  description: "Count rows",
  published: true,
};
const note = {
  id: "note",
  title: "C lecture notes",
  subject: "C programming",
  resource_type: "note",
  published: true,
};
const question = {
  id: "q",
  kind: "short",
  prompt: "Define recursion",
  answer: "Self reference",
  topics: { title: "Recursion", subjects: subject },
};
const tables = {
  profiles: {
    user_id: user.id,
    status: "active",
    full_name: "Student",
    semester: 1,
  },
  subjects: [subject],
  topics: [{ id: "topic", title: "Recursion" }],
  units: [{ id: "unit", title: "Functions", unit_number: 1 }],
  study_tasks: [],
  study_questions: [question],
  learning_games: [game],
  game_tasks: [{ task: "Enter the count" }],
  student_reading: [note],
  notices: [
    { id: "n", title: "Exam timetable", created_at: new Date().toISOString() },
  ],
  academic_index: [{ ...subject, subject_id: subject.id, kind: "subject" }],
  search_academics: [{ ...note, kind: "note", semester: 1 }],
  submit_game: { score: 100, reason: "Correct count", answer: "2" },
  "student-learning-chat": { reply: "Review your notes", aiUnavailable: true },
  "student-note-signed-url": { signedUrl: base + "/fixture.pdf?token=test" },
};
try {
  for (const width of [375, 768, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    const writes = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(
      ({ session }) => {
        localStorage.setItem("bca-vault-legal-v1.0.0", "accepted");
        if (
          location.pathname.startsWith("/auth/") ||
          location.pathname === "/admin-root-login"
        )
          return;
        localStorage.setItem("bca_student_auth", JSON.stringify(session));
        localStorage.setItem("bca_admin_auth", JSON.stringify(session));
      },
      { session },
    );
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        name = url.pathname.split("/").pop();
      if (url.origin === base)
        return name === "fixture.pdf"
          ? route.fulfill({ contentType: "application/pdf", body: "%PDF-1.4" })
          : route.continue();
      if (!url.hostname.endsWith("supabase.co")) return route.abort();
      let data = tables[name] ?? [];
      if (name === "admin_profiles")
        data = url.searchParams.has("role")
          ? {
              user_id: user.id,
              status: "active",
              role: "superadmin",
              email: user.email,
            }
          : null;
      if (req.method() === "PATCH") {
        writes.push(name);
        data = { id: name };
      }
      if (name === "user") data = user;
      if (req.method() === "POST") {
        writes.push(name);
        if (["subjects", "notes", "units", "study_questions"].includes(name))
          data = { id: name };
        if (name === "academic_metrics") data = { "Published resources": 1 };
        if (name === "study_cards")
          tables.study_cards = [
            {
              id: "card",
              front: "Recursion prompt",
              back: "Self reference",
              topics: question.topics,
              due: new Date().toISOString(),
            },
          ];
        if (name.endsWith(".pdf")) data = { Key: "fixture.pdf" };
      }
      if (name === "signup") data = user;
      if (name === "token") data = session;
      if (req.method() === "POST" && name === "study_tasks")
        tables.study_tasks = [task];
      await route.fulfill({
        json: data,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Headers": "*",
          "Access-Control-Allow-Methods": "*",
        },
      });
    });
    async function visit(path, text) {
      await page.goto(base + path, { waitUntil: "domcontentloaded" });
      try {
        await page
          .getByText(text, { exact: true })
          .first()
          .waitFor({ state: "visible" });
      } catch (e) {
        console.error(
          path,
          errors,
          (await page.locator("body").innerText()).slice(0, 350),
        );
        throw e;
      }
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      );
      assert.doesNotMatch(
        await page.locator("body").innerText(),
        /₹|payment|checkout|premium|referral program/i,
      );
    }
    await visit("/", "What are you studying today?");
    await visit("/app/dashboard", "My studies");
    await visit("/app/syllabus", "C programming");
    await visit("/app/notes", "C lecture notes");
    await page.getByText("Read PDF").click();
    await page.getByText("Download", { exact: true }).waitFor();
    await visit("/app/arcade", "SQL result lab");
    await page.getByText("Play SQL result lab").click();
    await page.getByLabel("Your result").fill("2");
    await page.getByText("Check answer").click();
    await page.getByText("Correct count").waitFor();
    await visit("/app/assistant", "Ask tutor");
    await page.locator("textarea").fill("Pointers");
    await page.getByText("Ask tutor").click();
    await page.getByText("Review your notes", { exact: true }).waitFor();
    await visit("/app/exam", "Define recursion");
    await page.getByText("Check response").click();
    await page.getByText("Self reference").waitFor();
    await visit("/app/viva", "Define recursion");
    await visit("/app/planner", "Add task");
    await page.getByLabel("Study task").fill(task.title);
    await page.getByLabel("Deadline").fill(task.deadline);
    await page.getByText("Add task").click();
    await page.getByText(/Trace recursion/).waitFor();
    await visit("/app/search", "Type a keyword to search.");
    await page.getByRole("searchbox").fill("lecture");
    await page.getByText("C lecture notes").click();
    await page.getByText("Read PDF").waitFor();
    await visit(
      "/app/cards?s=1&subject=subject&unit=unit&topic=topic",
      "Recent reviews",
    );
    await page.getByLabel("Front").fill("Recursion prompt");
    await page.getByLabel("Back", { exact: true }).fill("Self reference");
    await page.getByText("Add flashcard").click();
    await page.getByText("Show answer").click();
    await page.getByText("Known", { exact: true }).click();
    await page.getByText("Review saved", { exact: true }).first().waitFor();
    assert.ok(writes.includes("study_reviews"));
    await visit("/app/quiz?mode=practice", "Start Practice Quiz Now →");
    await page.getByText("Start Practice Quiz Now →").click();
    await page.getByText("Practice Mode", { exact: true }).first().waitFor();

    await visit("/app/notices", "Exam timetable");
    await visit("/admin/academic", "Academic management");
    await page.locator(".fields select").first().selectOption("1");
    await page.getByLabel("Title", { exact: true }).fill("C programming");
    await page.getByLabel("Official code").fill("101");
    await page.getByText("Save", { exact: true }).click();
    await page.getByText("Saved", { exact: true }).first().waitFor();
    assert.ok(writes.includes("subjects"));
    if (width === 1366) {
      const filter = page.locator(".fields select");
      await filter.nth(1).selectOption("subject");
      await page.getByRole("button", { name: "Units", exact: true }).click();
      await page.locator("input[name=title]").fill("Functions");
      await page.locator("input[name=unit_number]").fill("1");
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.waitForFunction(
        () => document.querySelector("input[name=title]")?.value === "",
      );
      assert.ok(writes.includes("units"));
      await filter.nth(2).selectOption("unit");
      await filter.nth(3).selectOption("topic");
      await page.getByRole("button", { name: "Resources & papers" }).click();
      await page.locator("input[name=title]").fill("C lecture notes");
      await page
        .locator("input[type=file]")
        .setInputFiles({
          name: "study.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("%PDF-1.4\n%%EOF"),
        });
      await page.locator("input[name=published]").check();
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.waitForFunction(
        () => document.querySelector("input[name=title]")?.value === "",
      );
      assert.ok(
        writes.includes("notes") && writes.some((n) => n.endsWith(".pdf")),
      );
      await page.getByRole("button", { name: "Questions & viva" }).click();
      await page.locator("textarea[name=prompt]").fill("Define recursion");
      await page.locator("textarea[name=answer]").fill("Self reference");
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.waitForFunction(
        () => document.querySelector("textarea[name=prompt]")?.value === "",
      );
      assert.ok(writes.includes("study_questions"));
      await page.getByRole("button", { name: "Games", exact: true }).click();
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.getByRole("button", { name: "Save", exact: true }).click();
      await page.locator("input[name=title]").waitFor({ state: "detached" });
      assert.ok(writes.includes("learning_games"));
      await page.getByRole("button", { name: "Monitoring" }).click();
      await page.getByText("Published resources · 1").waitFor();
      await visit("/admin/notices", "Notice Board");
      await page.getByRole("button", { name: "Create Notice" }).click();
      await page.getByPlaceholder("Notice title").fill("Revision reminder");
      await page
        .getByPlaceholder("Write your notice...")
        .fill("Review the latest paper");
      await page.getByRole("button", { name: "Publish Notice" }).click();
      await page
        .getByPlaceholder("Notice title")
        .waitFor({ state: "detached" });
      assert.ok(writes.includes("notices"));
    }
    await visit("/pricing", "Page not found");
    if (width === 375) {
      await page.addInitScript(() => {
        if (
          location.pathname.startsWith("/auth/") ||
          location.pathname === "/admin-root-login"
        ) {
          localStorage.removeItem("bca_student_auth");
          localStorage.removeItem("bca_admin_auth");
        }
      });
      await page.evaluate(() => {
        localStorage.clear();
      });
      await page.goto(base + "/auth/signup");
      await page
        .locator("form input[type=text],form input:not([type])")
        .first()
        .fill("Student");
      await page.locator("form input[type=email]").fill(user.email);
      await page
        .locator("form input[type=password]")
        .nth(0)
        .fill("student-fixture");
      await page
        .locator("form input[type=password]")
        .nth(1)
        .fill("student-fixture");
      await page.locator("form button[type=submit]").click();
      await page
        .getByText(
          "Check your email to confirm your account before signing in.",
        )
        .waitFor();
      assert.ok(writes.includes("signup"));
      await page.goto(base + "/auth/login");
      await page.locator("form input[type=email]").fill(user.email);
      await page.locator("form input[type=password]").fill("student-fixture");
      await page.locator("form button[type=submit]").click();
      await page.waitForURL("**/app/dashboard").catch(async (e) => {
        console.log(
          page.url(),
          writes,
          errors,
          await page.locator("body").innerText(),
        );
        throw e;
      });
      assert.ok(writes.includes("token"));
      await page.evaluate(() => localStorage.removeItem("bca_admin_auth"));
      await page.goto(base + "/admin-root-login");
      await page.locator("input[type=email]").fill(user.email);
      await page.locator("input[type=password]").fill("student-fixture");
      await page.locator("button[type=submit]").click();
      await page.waitForURL("**/admin/dashboard");
    }
    assert.deepEqual(errors, []);
    console.log("PASS Chromium fixture routes and interactions", width);
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
