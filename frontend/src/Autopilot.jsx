import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Radar,
  ArrowRight,
  RotateCw,
  ShieldCheck,
  CloudRain,
  BrainCircuit,
  ListChecks,
  Settings2,
} from "lucide-react";
import { api, notify } from "./service";

function useMonitor(path, signal) {
  const [data, set] = useState(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const seq = useRef(0);
  async function run(settings, force = false) {
    const id = ++seq.current;
    wait(true);
    try {
      const r = settings
        ? await api.put(path + "/autopilot", settings)
        : await api.post(path + "/autopilot?force=" + force);
      if (seq.current === id) {
        set(r.data);
        fail(false);
      }
      return r.data;
    } catch {
      if (seq.current === id) fail(true);
    } finally {
      if (seq.current === id) wait(false);
    }
  }
  useEffect(() => {
    run(null, Boolean(signal));
    const timer = setInterval(() => {
      if (!document.hidden) run();
    }, 60000);
    return () => {
      seq.current++;
      clearInterval(timer);
    };
  }, [path, signal]);
  return { data, busy, error, run };
}
export function Pulse({ path }) {
  const { data, error } = useMonitor(path);
  const first = data?.state.alerts?.[0];
  return (
    <Link className="pulse" to={path + "#Autopilot"}>
      <Radar />
      <span>
        <b>Trip Autopilot</b>
        {error
          ? "Check unavailable"
          : !data
            ? "Checking your trip…"
            : !data.settings.enabled
              ? "Paused"
              : first
                ? first.title + " · " + first.detail
                : "No open reminders"}
      </span>
      <ArrowRight />
    </Link>
  );
}

export default function Autopilot({
  d,
  path,
  tab,
  switchTab,
  edit,
  choose,
  draft,
  refresh,
  reply,
}) {
  const { data, busy, error, run } = useMonitor(
    path,
    [
      d.revision,
      d.spent,
      d.items.length,
      d.items.filter((x) => x.done).length,
    ].join("/"),
  );
  const [prefs, set] = useState(null);
  if (!data)
    return (
      <p role="status">
        {error ? (
          <button onClick={() => run()}>Retry trip checks</button>
        ) : (
          "Checking your trip…"
        )}
      </p>
    );
  const s = data.state,
    cfg = prefs || data.settings;
  const money = (v) =>
    d.input.currency +
    " " +
    v?.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const changed = (k, v) => set({ ...cfg, [k]: v });
  function preview() {
    if (d.revision !== s.revision)
      return notify("The trip has changed. Refresh before reviewing.");
    const activities = d.versions.at(-1).activities.map((x, i) => {
      const match = s.changes.find((c) => c.index === i);
      return match && !x.done
        ? { ...x, title: match.title, outdoor: false, cost: 0 }
        : x;
    });
    reply(
      s.changes
        .map((c) => "Day " + c.day + " · " + c.old + " → " + c.title)
        .join(" / "),
    );
    edit({
      activities,
      revision: s.revision,
      reason: "Weather backup for " + s.changes.length + " stops",
    });
    choose(s.changes[0].day);
    switchTab("Itinerary");
  }
  if (tab !== "Autopilot")
    return tab === "Overview" ? (
      <button className="pulse" onClick={() => switchTab("Autopilot")}>
        <Radar />
        <span>
          <b>Trip Autopilot</b>
          {!data.settings.enabled
            ? "Paused"
            : s.alerts[0]?.detail || "All clear"}
        </span>
        <ArrowRight />
      </button>
    ) : null;
  return (
    <section className="pilot">
      <div className="pilotTop">
        <Radar size={39} />
        <div className="grow">
          <small>
            TRIP AUTOPILOT · {data.settings.enabled ? "ON" : "PAUSED"}
          </small>
          <h3>
            {s.checked
              ? s.alerts.length + " trip reminders"
              : "Monitoring paused"}
          </h3>
          {s.checked && (
            <span>
              Last check {new Date(s.checked).toLocaleString()} · Local rules
            </span>
          )}
        </div>
        <button
          disabled={busy || !data.settings.enabled}
          onClick={async () => {
            await run(null, true);
            await refresh();
          }}
        >
          <RotateCw size={17} />
          {busy ? "Checking…" : "Check now"}
        </button>
      </div>
      {error && (
        <p role="alert">Update failed. Showing the last available results.</p>
      )}
      <details className="card" open={!data.settings.enabled || undefined}>
        <summary>
          <Settings2 size={18} /> Automation settings
        </summary>
        <p>
          Once opened, this trip is checked about every minute while the backend
          runs. Alerts stay inside Beyond Miles.
        </p>
        {[
          [
            "enabled",
            "Run automatic checks",
            "Track departure, daily pace, return day, spending, packing and overdue activities.",
          ],
          [
            "weather",
            "Weather watch",
            "Send the destination to Open-Meteo within the seven-day forecast window. Preview indoor swaps before saving.",
          ],
          [
            "auto_pack",
            "Pack for weather",
            "With Weather watch, add a rain jacket or sun essentials once when needed.",
          ],
          [
            "daily_ai",
            "Daily Gemini briefing",
            data.gemini
              ? "Once a day in the week around departure and during travel, send city, day, duration and pending activity names to Gemini. Uses your API quota."
              : "Requires a Gemini key and model on the server. Local checks work without them.",
          ],
        ].map(([key, title, desc]) => (
          <label className="setting" key={key}>
            <input
              type="checkbox"
              checked={cfg[key]}
              disabled={key === "daily_ai" && !data.gemini && !cfg[key]}
              onChange={(e) => changed(key, e.target.checked)}
            />
            <span>
              {title}
              <small>{desc}</small>
            </span>
          </label>
        ))}
        <div className="row">
          {[
            ["threshold", "Spending alert", 50],
            ["rain", "Rain chance", 20],
          ].map(([key, title, min]) => (
            <label key={key}>
              {title} · {cfg[key]}%
              <input
                type="range"
                min={min}
                max="100"
                step="5"
                value={cfg[key]}
                onChange={(e) => changed(key, +e.target.value)}
              />
            </label>
          ))}
          <button
            disabled={busy}
            onClick={async () => {
              if (
                await run({ ...cfg, offset: -new Date().getTimezoneOffset() })
              ) {
                set(null);
                await refresh();
                notify("Automation settings saved");
              }
            }}
          >
            Save automations
          </button>
        </div>
        <p>Saving uses your device’s current UTC offset for reminders.</p>
      </details>
      {s.checked && (
        <>
          <div className="pilotGrid">
            <div>
              <small>Before reserve</small>
              <h3>{money(s.remaining)}</h3>
            </div>
            <div>
              <small>Daily allowance</small>
              <h3>{s.daily === null ? "Trip ended" : money(s.daily)}</h3>
            </div>
            <div>
              <small>Checklist additions</small>
              <h3>{s.added.length}</h3>
            </div>
          </div>
          {s.offer && (
            <article className="card">
              <small>Sample cost comparison · 20 combinations</small>
              <h3>
                Save {money(s.offer.saving)} with{" "}
                {s.offer.transport.toLowerCase()} travel and a{" "}
                {s.offer.stay.toLowerCase()}
              </h3>
              <p>
                Estimated total including reserve: {money(s.offer.total)}.{" "}
                {s.offer.balance < 0
                  ? money(-s.offer.balance) + " still over budget."
                  : "Within your target."}{" "}
                Verify the route, availability and accessibility first.
              </p>
              <Link
                className="button"
                to="/new"
                state={{
                  ...d.input,
                  transport: s.offer.transport,
                  stay: s.offer.stay,
                }}
              >
                Review as a new trip
              </Link>
            </article>
          )}
          {s.forecast.source && (
            <p>
              {s.forecast.source} · {s.forecast.place} · {s.forecast.updated}
            </p>
          )}
          {s.changes.length > 0 && (
            <article className="card">
              <h3>
                <CloudRain /> Weather backup
              </h3>
              {s.changes.map((c) => (
                <p key={c.index}>
                  Day {c.day} · {c.time} · {c.rain}% rain · {c.old} → {c.title}
                </p>
              ))}
              <button disabled={!!draft} onClick={preview}>
                Preview rain plan
              </button>
            </article>
          )}
          {data.settings.daily_ai && s.brief.date && (
            <article className="card">
              <h3>
                <BrainCircuit /> Gemini · {s.brief.tool} · {s.brief.date}
              </h3>
              {s.brief.error ||
                s.brief.ideas?.map((i, k) => (
                  <p key={k}>
                    <b>{i.title}</b> {i.detail}
                  </p>
                ))}
            </article>
          )}
          {s.alerts.map((a, i) => (
            <button
              className={"pulse " + a.level}
              key={i}
              onClick={() => {
                choose(s.day);
                switchTab(a.tab);
              }}
            >
              <ShieldCheck />
              <span>
                <b>{a.title}</b>
                {a.detail}
              </span>
              <ArrowRight />
            </button>
          ))}
          <details className="card">
            <summary>
              <ListChecks size={18} />
              Recent changes
            </summary>
            {s.history.map((h) => (
              <p key={h.at}>
                {new Date(h.at).toLocaleString()} · {h.summary}
              </p>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
