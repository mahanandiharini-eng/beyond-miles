import React, { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
const MapView = React.lazy(() => import("./MapView"));
const Budget = React.lazy(() => import("./Budget"));
import { api, notify, today } from "./service";
import Studio, { tools } from "./Studio";
import Autopilot from "./Autopilot";
const tabs = [
  "Autopilot",
  "AI Studio",
  "Overview",
  "Itinerary",
  "Journey",
  "Map",
  "Budget",
  "Packing",
  "Companion",
  "Weather",
  "Journal",
  "Reports",
  "Agents",
];
function Data({ data }) {
  return (
    <dl>
      {Object.entries(data).map(([key, v]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>
            {String(v).startsWith("https://") &&
            ["search", "advisories"].includes(key) ? (
              <a href={v} target="_blank" rel="noreferrer">
                Open external resource ↗
              </a>
            ) : Array.isArray(v) ? (
              v.join(" · ")
            ) : (
              String(v)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
import { Connection, useConnection } from "./AIStatus";
function SummaryEmail({ path, revision, draft }) {
  const [status, set] = useState(null),
    [busy, wait] = useState(false),
    [message, show] = useState("");
  useEffect(() => {
    api
      .get("/mail/status")
      .then((r) => set(r.data))
      .catch(() => show("Email settings unavailable."));
  }, []);
  async function send() {
    if (
      !confirm(
        "Send your saved route, dates and activity schedule to " +
          status.email +
          " through Resend?",
      )
    )
      return;
    wait(true);
    try {
      await api.post(path + "/summary-email", {
        request_id: crypto.randomUUID(),
        confirm: true,
        revision,
      });
      show("Resend accepted the summary. Check your inbox.");
    } catch (e) {
      show(
        e.response?.data?.detail ||
          "Check delivery status in Resend before retrying.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <article className="card">
      <small>Beyond Miles / Reports</small>
      <h3>Email my itinerary</h3>
      {status?.configured ? (
        <>
          <p>
            Send the saved schedule to {status.email}. Journal, expenses and
            packing list are excluded.
          </p>
          {draft ? (
            <p>Approve or discard your preview before sending.</p>
          ) : (
            <button disabled={busy} onClick={send}>
              {busy ? "Submitting…" : "Email saved summary"}
            </button>
          )}
        </>
      ) : (
        status && (
          <p>
            Run <strong>Connect Resend.cmd</strong> in the project folder using
            the same email as your Beyond Miles account. Reopen Reports after
            setup.
          </p>
        )
      )}
      <p role="status">{message}</p>
    </article>
  );
}
export default function Trip() {
  const status = useConnection();
  const path = "/trips/" + useParams().id,
    [d, set] = useState(),
    [tab, select] = useState(() => {
      const hash = decodeURIComponent(location.hash.slice(1));
      return tools.some((t) => t[0] === hash)
        ? "AI Studio"
        : tabs.includes(hash)
          ? hash
          : "Overview";
    }),
    [day, choose] = useState(1),
    [draft, edit] = useState(null),
    [answer, reply] = useState(""),
    [weather, forecast] = useState();
  async function refresh() {
    let r = await api.get(path);
    set(r.data);
    return r.data.status;
  }
  useEffect(() => {
    let timer,
      stop = false;
    async function poll() {
      if ((await refresh()) === "running" && !stop)
        timer = setTimeout(poll, 700);
    }
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [path]);
  if (!d) return <p>Opening your trip…</p>;
  const p = d.input,
    a = d.plan,
    versions = d.versions,
    list = versions.at(-1)?.activities || [],
    rows = draft?.activities || list,
    n = (Date.parse(p.end) - Date.parse(p.start)) / 86400000 + 1;
  const actualDay = 1 + (Date.parse(today()) - Date.parse(p.start)) / 86400000;
  const view = tab === "Journey" ? actualDay : day;
  const events = Object.values(
    Object.fromEntries(d.events.map((e) => [e.name, e])),
  );
  const done = d.items.filter((i) => i.done).length,
    score = Math.round((done * 100) / (d.items.length || 1));
  async function save(url, body, method = "put") {
    await api[method](path + "/" + url, body);
    await refresh();
    notify("Saved");
  }
  async function approve() {
    if (confirm("Save this revision as the current itinerary?")) {
      await save("versions", draft, "post");
      edit(null);
      reply("");
    }
  }
  function propose(activities, reason = "Manual edits") {
    edit({ activities, reason, revision: d.revision });
  }
  function update(i, change) {
    propose(rows.map((r, j) => (j === i ? { ...r, ...change } : r)));
  }
  function switchTab(t) {
    select(t);
    window.history.replaceState(
      window.history.state,
      "",
      "#" + encodeURIComponent(t),
    );
    window.scrollTo(0, 0);
  }
  const selector = (
    <label>
      Travel day
      <select value={day} onChange={(e) => choose(+e.target.value)}>
        {Array.from({ length: n }, (_, i) => (
          <option key={i} value={i + 1}>
            Day {i + 1}
          </option>
        ))}
      </select>
    </label>
  );
  const w = weather || a?.Weather;
  const spent =
    d.expenses
      .filter((x) => x.date === today())
      .reduce((v, x) => v + Math.round(x.amount * 100), 0) / 100;
  return (
    <>
      <small>
        {p.start} — {p.end} / {p.travelers} TRAVELERS · DEMO PRICING ·{" "}
        {a?.Experiences.provider || "Planning"}
      </small>
      <h2>
        {p.origin} → {p.destination}
      </h2>
      {a && (
        <nav className="tabs">
          {tabs.map((t) => (
            <button
              key={t}
              className={tab === t ? "" : "plain"}
              onClick={() => switchTab(t)}
            >
              {t}
            </button>
          ))}
        </nav>
      )}
      {draft && (
        <article className="card">
          <strong>Unsaved preview • {draft.reason}</strong>
          <p>{answer}</p>
          <button onClick={approve}>Approve & save version</button>{" "}
          <button
            className="plain"
            onClick={() => {
              edit(null);
              reply("");
            }}
          >
            Discard
          </button>
        </article>
      )}
      {(!a || tab === "Agents") && (
        <>
          <h3>Planning workflow · {d.status}</h3>
          <progress
            max={d.expected.length}
            value={
              events.filter(
                (x) => d.expected.includes(x.name) && x.status === "completed",
              ).length
            }
          />
          <p>
            {d.status === "running" &&
              d.expected
                .filter((x) => !events.some((e) => e.name === x))
                .map((x) => x + " pending")
                .join(" · ")}
          </p>
          {d.status === "failed" && (
            <Link state={p} to="/new">
              Review preferences and retry
            </Link>
          )}
          <div className="grid">
            {events.map((e) => (
              <article key={e.name} className="card">
                <small>
                  {e.status} / {e.ms} ms · attempt {e.attempt}
                </small>
                <h3>{e.name}</h3>
                <p>{e.summary}</p>
                {e.source}
              </article>
            ))}
          </div>
        </>
      )}
      {a && (
        <>
          <Autopilot
            {...{
              d,
              path,
              tab,
              switchTab,
              edit,
              choose,
              draft,
              refresh,
              reply,
            }}
          />
          {tab === "AI Studio" && (
            <Studio
              city={p.destination}
              {...{ day, path, selector, save, status }}
            />
          )}
          {tab === "Overview" && (
            <>
              <div className="grid">
                {[
                  ["Sample cost", p.currency + " " + a.Budget.total],
                  ["Readiness", score + "%"],
                  ["Saved versions", versions.length],
                ].map(([x, y]) => (
                  <article className="card" key={x}>
                    <small>{x}</small>
                    <h3>{y}</h3>
                  </article>
                ))}
              </div>
              <p>{a.Validation.warnings.join(" ")}</p>
              <div className="grid">
                {[
                  "Transport",
                  "Accommodation",
                  "Options",
                  "Experiences",
                  "Food",
                  "Safety",
                  "Destination",
                ].map((k) => (
                  <article className="card" key={k}>
                    <h3>{k}</h3>
                    <Data data={a[k]} />
                  </article>
                ))}
              </div>
              <Link to="/new" state={p}>
                Edit preferences as a new trip →
              </Link>
            </>
          )}
          {["Itinerary", "Journey"].includes(tab) && (
            <>
              {tab === "Journey" ? (
                <article className="card">
                  <h3>
                    {view < 1
                      ? "Departure upcoming"
                      : view > n
                        ? "Trip ended"
                        : "Today · Day " + view}
                  </h3>
                  <p>
                    Spent {spent} · Daily allowance remaining{" "}
                    {(p.budget / n - spent).toFixed(2)} {p.currency} ·{" "}
                    {w.current != null ? w.current + " °C" : w.notice}
                  </p>
                  <button onClick={() => switchTab("Budget")}>
                    Record expense
                  </button>{" "}
                  <button onClick={() => switchTab("Companion")}>
                    Report delay
                  </button>
                </article>
              ) : (
                selector
              )}
              {rows.map(
                (r, i) =>
                  r.day === view && (
                    <article key={i} className="card row">
                      <input
                        type="checkbox"
                        aria-label="Completed"
                        checked={r.done}
                        onChange={() => update(i, { done: !r.done })}
                      />
                      <label>
                        Time
                        <input
                          type="time"
                          value={r.time}
                          onChange={(e) => update(i, { time: e.target.value })}
                        />
                      </label>
                      <label className="grow">
                        Activity
                        <input
                          value={r.title}
                          onChange={(e) => update(i, { title: e.target.value })}
                        />
                      </label>
                      {["minutes", "cost"].map((k) => (
                        <label key={k}>
                          {k}
                          <input
                            style={{ width: 100 }}
                            type="number"
                            value={r[k]}
                            onChange={(e) =>
                              update(i, { [k]: +e.target.value })
                            }
                          />
                        </label>
                      ))}
                      <button
                        className="plain"
                        onClick={() => propose(rows.filter((x) => x !== r))}
                      >
                        Remove
                      </button>
                    </article>
                  ),
              )}
              {tab === "Itinerary" && (
                <>
                  <button
                    onClick={() =>
                      propose([
                        ...rows,
                        {
                          day,
                          time: "21:00",
                          title: "Custom stop",
                          minutes: 30,
                          cost: 0,
                          done: false,
                          outdoor: false,
                        },
                      ])
                    }
                  >
                    Add activity
                  </button>
                  <p>
                    Change times to reorder stops. Conflicts are checked when
                    saving.
                  </p>
                  <h3>Version history</h3>
                  {versions.map((v, i) => (
                    <button
                      className="plain"
                      key={v.id}
                      onClick={() =>
                        propose(v.activities, "Restore version " + (i + 1))
                      }
                    >
                      v{i + 1} · {v.reason}
                    </button>
                  ))}
                </>
              )}
            </>
          )}
          {tab === "Budget" && <Budget {...{ a, p, d, path, save }} />}
          {tab === "Packing" && (
            <article className="card">
              <h3>{score}% ready</h3>
              <progress max="100" value={score} />
              {d.items.map((i) => (
                <div key={i.id} className="row">
                  <label className="grow">
                    <input
                      type="checkbox"
                      checked={i.done}
                      onChange={() =>
                        save("items?rid=" + i.id, {
                          label: i.label,
                          done: !i.done,
                        })
                      }
                    />{" "}
                    {i.label}
                  </label>
                  <button
                    className="plain"
                    onClick={() => save("items/" + i.id, null, "delete")}
                  >
                    Remove
                  </button>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save("items", { label: e.target.elements.label.value });
                  e.target.reset();
                }}
              >
                <input required name="label" aria-label="Custom item" />
                <button>Add item</button>
              </form>
            </article>
          )}
          {tab === "Companion" && (
            <form
              className="card"
              onSubmit={async (e) => {
                e.preventDefault();
                let question = e.target.elements.question.value;
                let r = (
                  await api.post(path + "/assistant", {
                    question,
                    day,
                    use_ai: !!e.target.elements.use_ai?.checked,
                  })
                ).data;
                reply(r.answer);
                if (r.changes?.length) {
                  propose(r.activities, question);
                  switchTab("Itinerary");
                }
              }}
            >
              <h3>Travel companion</h3>
              <Connection status={status} />
              {status?.gemini && (
                <label>
                  <input name="use_ai" type="checkbox" /> Send question to
                  Gemini for tool selection. Unchecked uses local rules.
                </label>
              )}
              {selector}
              <label>
                Ask about sightseeing, packing, budget, food, cheaper options,
                rain, relaxing a day or a 30-minute delay
                <input name="question" required />
              </label>
              <button disabled={!!draft}>Ask companion</button>
              <p>{answer}</p>
            </form>
          )}
          {tab === "Map" && (
            <>
              {selector}
              <MapView
                key={day}
                path={path}
                city={p.destination}
                stops={rows.filter((r) => r.day === day)}
                center={w.center}
              />
            </>
          )}
          {tab === "Weather" && (
            <article className="card">
              <h3>Weather & alerts</h3>
              <p>{a.Weather.changes?.join(" · ")}</p>
              {w.notice || (
                <p>
                  {w.place} · {w.current} °C · {w.source} · {w.updated}
                </p>
              )}
              {Object.entries(w.forecast || {}).map(([date, [temp, rain]]) => (
                <p key={date}>
                  {date} · High {temp} °C · Rain {rain}%{" "}
                  {rain >= 50 ? "— consider indoor stops" : ""}
                </p>
              ))}
              <p>Dates outside the forecast window are unavailable.</p>
              {score < 100 && <p>Finish packing before {p.start}.</p>}
              <button
                onClick={async () =>
                  forecast((await api.get(path + "/live/weather")).data)
                }
              >
                Refresh forecast
              </button>
            </article>
          )}
          {tab === "Journal" && (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                save("journal", { notes: e.target.elements.notes.value });
              }}
            >
              <h3>
                {list.filter((x) => x.done).length} of {list.length} activities
                completed · {p.currency} {d.spent} spent
              </h3>
              <label>
                Memories, notes and feedback
                <textarea name="notes" rows="10" defaultValue={d.notes} />
              </label>
              <button>Save journal</button>
            </form>
          )}
          {tab === "Reports" && (
            <SummaryEmail path={path} revision={d.revision} draft={draft} />
          )}
          {tab === "Reports" &&
            ["Itinerary", "Expenses"].map((name, i) => (
              <button
                key={name}
                onClick={async () => {
                  let r = await api.get(path + "/pdf?expenses=" + !!i, {
                    responseType: "blob",
                  });
                  let el = document.createElement("a");
                  el.href = URL.createObjectURL(r.data);
                  el.download = name + ".pdf";
                  el.click();
                  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
                }}
              >
                Download {name} PDF
              </button>
            ))}
        </>
      )}
    </>
  );
}
