import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function listenMotion(update) {
  reducedMotion.addEventListener("change", update);
  return () => reducedMotion.removeEventListener("change", update);
}
import {
  CalendarDays,
  ArrowUpRight,
  Search,
  Trash2,
  Copy,
  Shuffle,
  Plus,
  Plane,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Compass,
  Sparkles,
  Heart,
  MapPin,
  Wallet,
  Backpack,
  CloudSun,
  Map,
  BookOpen,
} from "lucide-react";
import { api, today } from "./service";
import { tools } from "./Studio";
import { Pulse } from "./Autopilot";
import Sky from "./Sky";
import Coast from "./Coast";
import { Mountain, Waves, MoonStar, Pause, Play } from "lucide-react";
import "./scenes.css";
const phase = (t) =>
  t.status !== "ready"
    ? t.status
    : t.start > today()
      ? "Upcoming"
      : t.end < today()
        ? "Completed"
        : "Active";
const short = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
const vibes = [
  ["Culture", "Jaipur"],
  ["Nature", "Manali"],
  ["Relaxation", "Goa"],
  ["Food", "Kochi"],
  ["History", "Kyoto"],
  ["Shopping", "Paris"],
  ["Nightlife", "Bangkok"],
];
import { Connection, useConnection } from "./AIStatus";
import VoicePlan from "./VoicePlan";
function QuickPlan({ ai }) {
  const [busy, wait] = useState(false);
  const [prompt, change] = useState(""),
    [listening, setListening] = useState(false);
  const nav = useNavigate();
  async function parse(e) {
    e.preventDefault();
    if (listening || busy) return;
    wait(true);
    const form = e.target.elements;
    try {
      const r = await api.post("/quick-plan", {
        text: form.prompt.value,
        ai: !!form.ai?.checked,
      });
      nav("/new", { state: { ...r.data, quick: true } });
    } catch {
    } finally {
      wait(false);
    }
  }
  return (
    <form className="quick" onSubmit={parse}>
      <label htmlFor="prompt">
        <Sparkles size={18} />
        Plan in one sentence
      </label>
      <div className="row">
        <input
          required
          id="prompt"
          value={prompt}
          onChange={(e) => change(e.target.value)}
          readOnly={listening || busy}
          name="prompt"
          maxLength={500}
          placeholder="Chennai to Jaipur for 4 days, 2 people, ₹30k, train, history"
        />
        <button disabled={busy || listening}>
          {busy ? "Reading…" : "Fill my trip"}
          <ArrowUpRight size={17} />
        </button>
      </div>
      <VoicePlan
        value={prompt}
        {...{ change, listening, setListening, busy }}
      />
      {ai && (
        <label>
          <input type="checkbox" name="ai" /> Send this prompt to Gemini
        </label>
      )}
      <small>
        Local parsing by default · Include YYYY-MM-DD or we suggest next week
        for trips with a duration. Review before creating.
      </small>
    </form>
  );
}
export default function Dashboard({ user }) {
  const status = useConnection();
  const [trips, set] = useState([]),
    [loading, load] = useState(true),
    [error, fail] = useState(false),
    [index, move] = useState(0),
    [query, search] = useState(""),
    [filter, pick] = useState("All"),
    [sort, order] = useState("Recent"),
    nav = useNavigate(),
    systemReduce = React.useSyncExternalStore(
      listenMotion,
      () => reducedMotion.matches,
    ),
    [paused, pause] = useState(localStorage.milesPause === "true"),
    [scene, changeScene] = useState(Number(localStorage.milesScene) || 0),
    reduce = systemReduce || paused;
  function parallax(e) {
    if (reduce || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty(
      "--tilt",
      ((e.clientX - box.left) / box.width - 0.5) * 18 + "px",
    );
  }
  useEffect(() => {
    let timer,
      stop = false;
    async function refresh() {
      try {
        const r = await api.get("/trips");
        if (stop) return;
        set(r.data);
        if (r.data.some((t) => t.status === "running"))
          timer = setTimeout(refresh, 1800);
      } catch {
        fail(true);
      } finally {
        load(false);
      }
    }
    refresh();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);
  const ready = trips
    .filter((t) => t.status === "ready")
    .sort(
      (a, b) =>
        (a.end < today()) - (b.end < today()) ||
        (a.end < today()
          ? b.start.localeCompare(a.start)
          : a.start.localeCompare(b.start)),
    );
  const t = ready[index % ready.length],
    url = t ? "/trips/" + t.id : "/new",
    count = t ? (Date.parse(t.start) - Date.parse(today())) / 86400000 : 0;
  const visible = trips.filter(
    (x) =>
      (filter === "All" || phase(x) === filter) &&
      [x.destination, x.origin, phase(x)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  if (sort === "Departure")
    visible.sort((a, b) => a.start.localeCompare(b.start));
  if (sort === "Destination")
    visible.sort((a, b) => a.destination.localeCompare(b.destination));
  function surprise() {
    const [interests, destination] =
      vibes[Math.floor(Math.random() * vibes.length)];
    nav("/new", { state: { destination, interests } });
  }
  if (loading)
    return (
      <div className="shimmer" role="status">
        Loading journeys…
      </div>
    );
  if (error)
    return <button onClick={() => location.reload()}>Reload journeys</button>;
  return (
    <div className={"dash" + (reduce ? " motionOff" : "")}>
      <section
        className="vista"
        onPointerMove={parallax}
        onPointerLeave={(e) =>
          e.currentTarget.style.setProperty("--tilt", "0px")
        }
      >
        <div className="panorama" key={"scene-" + scene}>
          {scene === 1 ? <Sky /> : <Coast night={scene === 2} />}
        </div>
        <div className="scenes" role="group" aria-label="Dashboard scenery">
          {[
            [Waves, "Coast"],
            [Mountain, "Mountains"],
            [MoonStar, "Moonlight"],
          ].map(([Icon, title], i) => (
            <button
              key={title}
              title={title}
              aria-label={title}
              aria-pressed={scene === i}
              onClick={() => {
                changeScene(i);
                localStorage.milesScene = i;
              }}
            >
              <Icon size={17} />
            </button>
          ))}
          {!systemReduce && (
            <button
              title={paused ? "Play animations" : "Pause animations"}
              aria-label={paused ? "Play animations" : "Pause animations"}
              onClick={() => {
                pause(!paused);
                localStorage.milesPause = !paused;
              }}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
        </div>
        <motion.div
          className="vistaContent"
          key={t?.id}
          initial={reduce ? false : { opacity: 0, x: -32 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: reduce ? 0 : 0.48,
            ease: [0.2, 0.75, 0.15, 1],
          }}
        >
          <small>
            <Plane size={16} />
            {t
              ? phase(t) === "Completed"
                ? "TRAVEL MEMORIES"
                : count > 0
                  ? count + " DAYS TO GO"
                  : "ON YOUR JOURNEY"
              : "WELCOME" +
                (user.name ? ", " + user.name.toUpperCase() : "") +
                " · TRAVEL STUDIO"}
          </small>
          <h1>
            {t ? (
              t.destination
            ) : (
              <>
                Where to <i>next?</i>
              </>
            )}
          </h1>
          {t ? (
            <p>
              <CalendarDays size={18} />
              {short(t.start)} – {short(t.end)} {t.end.slice(0, 4)} · From{" "}
              {t.origin} · {t.travelers}{" "}
              {t.travelers === 1 ? "traveler" : "travelers"}
            </p>
          ) : (
            <p>Pick a mood, discover a place and build your own adventure.</p>
          )}
          <div className="row">
            <Link className="button" to={url}>
              {t ? "Open journey" : "Create a trip"}
              <ArrowUpRight size={19} />
            </Link>
            <button className="glass" onClick={surprise}>
              <Shuffle size={17} /> Surprise me
            </button>
          </div>
        </motion.div>
        {ready.length > 1 && (
          <div className="slide">
            <button
              aria-label="Previous trip"
              onClick={() => move((index + ready.length - 1) % ready.length)}
            >
              <ChevronLeft />
            </button>
            {(index % ready.length) + 1} / {ready.length}
            <button
              aria-label="Next trip"
              onClick={() => move((index + 1) % ready.length)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
      <div className={t ? "flightDeck" : ""}>
        <QuickPlan ai={status?.gemini} />
        {t && <Pulse key={t.id} path={url} />}
      </div>
      {t ? (
        <nav className="dock">
          {[
            ["Itinerary", Footprints],
            ["Budget", Wallet],
            ["Packing", Backpack],
            ["Weather", CloudSun],
            ["Map", Map],
            ["Journal", BookOpen],
          ].map(([name, Icon]) => (
            <Link key={name} to={url + "#" + name}>
              <Icon size={19} />
              {name}
            </Link>
          ))}
        </nav>
      ) : (
        <div className="vibes">
          {vibes.map(([mood, destination]) => (
            <Link key={mood} to="/new" state={{ destination, interests: mood }}>
              {mood} · {destination}
            </Link>
          ))}
        </div>
      )}
      <div className="sectionHead">
        <h2>
          <Sparkles />
          AI Studio
        </h2>
        {t ? (
          <Link to={url + "#AI%20Studio"}>All tools ↗</Link>
        ) : (
          <span>Create a trip to unlock your personalized tools</span>
        )}
      </div>
      <Connection status={status} />
      <div className="tools">
        {tools.map(([id, name, Icon, detail], i) => (
          <motion.div
            key={id}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}

            transition={{
              delay: reduce ? 0 : i * 0.055,
              duration: reduce ? 0 : 0.38,
            }}
            whileHover={reduce ? undefined : { scale: 1.035 }}
            whileTap={reduce ? undefined : { scale: 0.97 }}
          >
            <Link
              to={t ? url + "#" + id : "/new"}
              state={t ? null : { studio: id }}
            >
              <Icon />
              <span>
                {name}
                <small>{detail}</small>
              </span>
              <ArrowUpRight size={15} />
            </Link>
          </motion.div>
        ))}
      </div>
      <div className="sectionHead">
        <h2>
          My journeys <sup>{trips.length}</sup>
        </h2>
        <Link to="/new">
          <Plus size={18} /> New trip
        </Link>
      </div>
      <div className="filters">
        <div className="pills">
          {["All", "Upcoming", "Active", "Completed"].map((k) => (
            <button key={k} aria-pressed={filter === k} onClick={() => pick(k)}>
              {k}
            </button>
          ))}
        </div>
        <label>
          <Search size={17} />
          <input
            type="search"
            placeholder="Search trips"
            aria-label="Search trips"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Sort trips"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["Recent", "Departure", "Destination"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="grid">
        {visible.map((x) => (
          <motion.article layout={!reduce} className="ticket" key={x.id}>
            <small>
              <MapPin size={15} />
              {phase(x)}
            </small>
            <h3>
              <Link to={"/trips/" + x.id}>{x.destination} ↗</Link>
            </h3>
            <p>
              {short(x.start)} – {short(x.end)} · {x.currency}{" "}
              {x.budget.toLocaleString()}
            </p>
            <div className="row">
              <Link to="/new" state={x}>
                <Copy size={16} />
                Duplicate
              </Link>
              <button
                className="plain"
                aria-label={"Delete " + x.destination}
                onClick={async () => {
                  if (confirm("Delete " + x.destination + " permanently?")) {
                    await api.delete("/trips/" + x.id);
                    set((v) => v.filter((y) => y.id !== x.id));
                    move(0);
                  }
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </motion.article>
        ))}
      </div>
      {!visible.length && (
        <p>
          {trips.length
            ? "No matching trips. Try another search."
            : "Your saved journeys will appear here."}
        </p>
      )}
      {user.favorites?.length > 0 && (
        <>
          <h3>Saved places</h3>
          <div className="vibes">
            {user.favorites.map((city) => (
              <Link to={"/discover/" + city} key={city}>
                <Heart size={16} />
                {city}
              </Link>
            ))}
          </div>
        </>
      )}
      <Link className="button" to="/discover">
        <Compass />
        Explore destinations
      </Link>
    </div>
  );
}
