import React, { useState, useEffect } from "react";
import {
  Camera,
  Utensils,
  Compass,
  Clock3,
  CloudRain,
  Backpack,
  Wallet,
  NotebookPen,
  Sparkles,
  Plus,
  Check,
} from "lucide-react";
import { motion } from "framer-motion";
import { api } from "./service";
export const tools = [
  ["photo", "Photo scout", Camera, "Find your best angles"],
  ["food", "Food finder", Utensils, "Explore local flavors"],
  ["hidden", "Hidden gems", Compass, "Look beyond landmarks"],
  ["pace", "Pace coach", Clock3, "Make room for rest"],
  ["rain", "Rain plan", CloudRain, "Keep a backup ready"],
  ["packing", "Packing guide", Backpack, "Check your essentials"],
  ["savings", "Budget coach", Wallet, "Compare alternatives"],
  ["journal", "Story starter", NotebookPen, "Capture your memories"],
];
import { Connection } from "./AIStatus";
import { useReducedMotion } from "framer-motion";
export default function Studio({ path, day, selector, save, city, status }) {
  const [tool, pick] = useState(
    tools.find((t) => t[0] === location.hash.slice(1))?.[0] || "photo",
  );
  const reduce = useReducedMotion();
  const [result, show] = useState(),
    [busy, wait] = useState(false),
    [saved, mark] = useState([]),
    [error, fail] = useState(""),
    [focus, write] = useState("");
  const [, name, Icon, detail] = tools.find((x) => x[0] === tool);
  const controller = React.useRef();
  async function generate(ai) {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    wait(true);
    fail("");
    if (!ai) {
      show(null);
      mark([]);
    }
    try {
      const r = await api.post(
        path + "/studio",
        { day, tool, ai, focus: ai ? focus : "" },
        { signal: c.signal },
      );
      if (!c.signal.aborted) {
        show({ ...r.data, ai });
        mark([]);
      }
    } catch (e) {
      if (!c.signal.aborted)
        fail(
          e.response?.data?.detail ||
            "Unable to reach the planner. Please retry.",
        );
    } finally {
      if (!c.signal.aborted) wait(false);
    }
  }
  useEffect(() => {
    generate(false);
    return () => controller.current?.abort();
  }, [day, tool, path]);
  function select(id) {
    if (id === tool) return;
    window.history.replaceState(window.history.state, "", "#" + id);
    pick(id);
    write("");
  }
  return (
    <section className="studio workbench">
      <div className="studioBar">
        <div>
          <small>BEYOND MILES / STUDIO</small>
          <h3>Ideas for {city}</h3>
        </div>
        <Connection status={status} />
      </div>
      <div className="studioLayout">
        <nav className="specialists" aria-label="Planning tools">
          {tools.map(([id, title, Symbol, desc]) => (
            <button
              key={id}
              aria-pressed={tool === id}
              onClick={() => select(id)}
            >
              <Symbol size={20} />
              <span>
                {title}
                <small>{desc}</small>
              </span>
            </button>
          ))}
        </nav>
        <div className="canvasAI">
          <div className="focusHeader">
            <div>
              <Icon size={27} />
              <h3>{name}</h3>
              <p>{detail}</p>
            </div>
            {selector}
          </div>
          {status?.gemini && (
            <form
              className="focusPrompt"
              onSubmit={(e) => {
                e.preventDefault();
                generate(true);
              }}
            >
              <label>
                What would make this day special?
                <input
                  value={focus}
                  onChange={(e) => write(e.target.value)}
                  placeholder="Optional, e.g. Quiet places with a view"
                  maxLength={120}
                />
              </label>
              <button disabled={busy}>
                <Sparkles size={17} />
                {busy ? "Working…" : "Generate with Gemini"}
              </button>
              <small>
                Shares destination, trip length, day, activity names, completion
                and focus with Gemini.
              </small>
            </form>
          )}
          <div aria-live="polite" aria-busy={busy}>
            {busy && <div className="shimmer">Preparing ideas…</div>}
            {error && (
              <p className="studioError" role="alert">
                {String(error)}{" "}
                <button className="plain" onClick={() => generate(false)}>
                  Reload local ideas
                </button>
              </p>
            )}
            {result && (
              <>
                <div className="resultLabel">
                  <small>{result.source}</small>
                  {result.ai && (
                    <button className="plain" onClick={() => generate(false)}>
                      Show local ideas
                    </button>
                  )}
                </div>
                {result.ideas.map((x, i) => (
                  <motion.article
                    key={tool + day + result.source + i}
                    className="idea"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                  >
                    <span className="ordinal">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h4>{x.title}</h4>
                      <p>{x.detail}</p>
                      {(tool !== "packing" || result.ai) && (
                        <button
                          className="plain"
                          disabled={busy || saved.includes(i)}
                          onClick={async () => {
                            mark((v) => [...v, i]);
                            try {
                              await save("items", {
                                label: (x.title + " · " + x.detail).slice(
                                  0,
                                  300,
                                ),
                              });
                            } catch {
                              mark((v) => v.filter((j) => j !== i));
                            }
                          }}
                        >
                          {saved.includes(i) ? (
                            <>
                              <Check size={16} />
                              Saved
                            </>
                          ) : (
                            <>
                              <Plus size={16} />
                              Add to checklist
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </motion.article>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
