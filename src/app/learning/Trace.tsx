import { useState } from "react";

type Props = {
  game: string;
  level: number;
  answer: string;
  type: (value: string) => void;
};
export function Trace({ game, level, answer, type }: Props) {
  const [step, move] = useState(0);
  const [delta, write] = useState(0);
  if (game === "c-pointer-memory-lab") {
    const values = level === 1 ? [7] : level === 2 ? [4, 8, 12] : [0, 0, 0, 0];
    const pointer = level === 3 ? 3 - step : step;
    return (
      <section>
        <h3>Memory trace</h3>
        <p>
          Move the pointer by one cell per step. Select a cell to use its value
          or address.
        </p>
        <div className="row">
          {values.map((value, i) => {
            const address = level === 3 ? 500 + 4 * i : 100 + 4 * i;
            return (
              <button
                type="button"
                key={i}
                aria-pressed={pointer === i}
                onClick={() =>
                  type(
                    String(
                      level === 3 ? address : value + (i === 1 ? delta : 0),
                    ),
                  )
                }
              >
                {pointer === i ? "p → " : ""}
                {address}{" "}
                {level !== 3 ? " · " + (value + (i === 1 ? delta : 0)) : ""}
              </button>
            );
          })}
        </div>
        <div className="row">
          {level > 1 && (
            <button
              type="button"
              disabled={step === values.length - 1}
              onClick={() => move(step + 1)}
            >
              {level === 3 ? "−−p" : "++p"}
            </button>
          )}
          {level === 2 && (
            <button
              type="button"
              disabled={step !== 1 || delta !== 0}
              onClick={() => write(3)}
            >
              *p += 3
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              move(0);
              write(0);
              type("");
            }}
          >
            Reset trace
          </button>
        </div>
      </section>
    );
  }
  if (game === "c-recursion-stack-quest") {
    const events: string[][] = [],
      stack: string[] = [];
    function visit(n: number): number {
      stack.push("f(" + n + ")");
      events.push([...stack]);
      let value = n;
      if (level === 3) {
        if (n > 1) value = visit(n - 1) + visit(n - 2);
      } else if (n > 0) value = level === 2 ? n * visit(n - 1) : visit(n - 1);
      else value = 1;
      stack.pop();
      events.push([...stack, level === 2 ? "Return " + value : "Return"]);
      return value;
    }
    visit(level === 1 ? 3 : 4);
    return (
      <section>
        <h3>Call stack</h3>
        <p>Step through the calls. The newest frame is at the bottom.</p>
        <ol aria-live="polite">
          {events[step].map((s, i) => (
            <li className="frame" key={i}>
              {s}
            </li>
          ))}
        </ol>
        <div className="row">
          <button type="button" disabled={!step} onClick={() => move(step - 1)}>
            Back
          </button>
          <button
            type="button"
            disabled={step === events.length - 1}
            onClick={() => move(step + 1)}
          >
            Step forward
          </button>
          <button type="button" onClick={() => move(0)}>
            Rewind
          </button>
        </div>
      </section>
    );
  }
  if (game === "web-dom-bug-hunt") {
    const options = [
      [".out", "out", "#out"],
      ["save()", "save", '"save"'],
      ["stopPropagation", "cancel", "preventDefault"],
    ][level - 1];
    return (
      <section>
        <p>Choose a replacement to patch the snippet.</p>
        <code>
          {
            [
              'querySelector("' + (answer || "?") + '")',
              'button.addEventListener("click", ' + (answer || "?") + ")",
              "event." + (answer || "?") + "()",
            ][level - 1]
          }
        </code>
        <div className="row">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={answer === o}
              onClick={() => type(o)}
            >
              {o}
            </button>
          ))}
        </div>
      </section>
    );
  }
  return null;
}
