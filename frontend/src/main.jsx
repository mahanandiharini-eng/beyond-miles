import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
} from "react-router-dom";
import { Compass, Moon, ArrowRight, Heart, MapPin, Sun } from "lucide-react";
import { motion } from "framer-motion";
const Trip = React.lazy(() => import("./Trip"));
import { api, notify, today } from "./service";
import { validate } from "./rules";
import "./style.css";
import Dashboard from "./Dashboard";
import "./travel.css";
const link = (to, label) => (
  <Link className="button" to={to}>
    {label} <ArrowRight size={17} />
  </Link>
);
function App() {
  const [user, set] = useState(null),
    [message, msg] = useState(""),
    [dark, theme] = useState(localStorage.dark === "true");
  const nav = useNavigate();
  useEffect(() => {
    let timer;
    window.onmessageapp = (m) => {
      msg(m);
      clearTimeout(timer);
      timer = setTimeout(() => msg(""), 5000);
    };
    if (sessionStorage.token) api.get("/me").then((r) => set(r.data));
    window.signout = () => {
      sessionStorage.removeItem("token");
      set(null);
      nav("/login");
    };
  }, []);
  function mode() {
    localStorage.dark = !dark;
    theme(!dark);
  }
  const protect = (page) =>
    user ? (
      page
    ) : sessionStorage.token ? (
      <p>Loading…</p>
    ) : (
      <Navigate to="/login" />
    );
  return (
    <div className={dark ? "dark shell" : "shell"}>
      <header>
        <Link className="brand" to="/">
          <Compass />
          Beyond <em>Miles</em>
        </Link>
        <nav>
          <Link to="/discover">Explore</Link>
          {user ? (
            <>
              <Link to="/trips">Dashboard</Link>
              <Link to="/profile">Profile</Link>
              <Link className="button" to="/new">
                Plan a trip
              </Link>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
          <button className="plain" aria-label="Toggle theme" onClick={mode}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </nav>
      </header>
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
      <main>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <motion.section
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hero"
                >
                  <small>BEYOND MILES &nbsp; / &nbsp; TRAVEL STUDIO</small>
                  <h1>
                    One trip.
                    <br />
                    Every detail.
                  </h1>
                  <p>From your first thought to your final destination.</p>
                  {link(
                    user ? "/trips" : "/register",
                    user ? "Open dashboard" : "Start planning",
                  )}
                  <Link to="/discover">Explore destinations</Link>
                </motion.section>
                <Explore user={user} set={set} home />
              </>
            }
          />
          {["login", "register"].map((k) => (
            <Route
              key={k}
              path={"/" + k}
              element={<Auth key={k} mode={k} set={set} />}
            />
          ))}
          <Route
            path="/discover/:city?"
            element={<Explore user={user} set={set} />}
          />
          <Route
            path="/profile"
            element={protect(<Profile user={user} set={set} />)}
          />
          <Route path="/trips" element={protect(<Dashboard user={user} />)} />
          <Route path="/new" element={protect(<Wizard user={user} />)} />
          <Route
            path="/trips/:id"
            element={protect(
              <React.Suspense fallback={<p>Opening journey…</p>}>
                <Trip />
              </React.Suspense>,
            )}
          />
          <Route
            path="*"
            element={
              <>
                <h2>Page not found</h2>
                {link("/", "Home")}
              </>
            }
          />
        </Routes>
      </main>
      <footer>
        Beyond Miles &nbsp; • &nbsp; Demo estimates and suggested times only.
        Verify before booking.
      </footer>
    </div>
  );
}
function Auth({ mode, set }) {
  const nav = useNavigate(),
    register = mode === "register";
  async function submit(e) {
    e.preventDefault();
    const r = await api.post(
      "/auth/" + mode,
      Object.fromEntries(new FormData(e.target)),
    );
    sessionStorage.token = r.data.token;
    set((await api.get("/me")).data);
    nav("/trips");
  }
  return (
    <form className="card narrow" onSubmit={submit}>
      <small>BEYOND MILES</small>
      <h2>{register ? "Create account" : "Welcome back"}</h2>
      <label>
        Email
        <input type="email" name="email" required />
      </label>
      <label>
        Password · 10+ characters
        <input name="password" type="password" minLength={10} required />
      </label>
      <button>{register ? "Register" : "Sign in"}</button>
      <Link to={register ? "/login" : "/register"}>
        {register ? "Already registered? Sign in" : "Create account"}
      </Link>
    </form>
  );
}
function Profile({ user, set }) {
  return (
    <form
      className="card narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        set(
          (
            await api.put("/me", {
              ...user,
              ...Object.fromEntries(new FormData(e.target)),
            })
          ).data,
        );
        notify("Saved");
      }}
    >
      <h2>{user.email}</h2>
      <label>
        Display name
        <input defaultValue={user.name} name="name" />
      </label>
      <label>
        Default travel interests
        <input defaultValue={user.preferences} name="preferences" />
      </label>
      <button>Save profile</button>
      <button
        type="button"
        onClick={async () => {
          await api.post("/logout");
          window.signout();
        }}
      >
        Sign out
      </button>
      <button
        className="plain"
        type="button"
        onClick={async () => {
          if (confirm("Delete account and all trips permanently?")) {
            await api.delete("/me");
            window.signout();
          }
        }}
      >
        Delete account
      </button>
    </form>
  );
}
function DestinationPhoto({ name }) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/destinations/" + encodeURIComponent(name) + "/photo", {
        signal: controller.signal,
      })
      .then((r) => setPhoto(r.data))
      .catch(() => {});
    return () => controller.abort();
  }, [name]);
  if (!photo)
    return (
      <div className={"poster poster-" + name} aria-hidden="true">
        <span>{name.slice(0, 3).toUpperCase()}</span>
      </div>
    );
  return (
    <figure className="poster catalogPhoto">
      <img
        loading="lazy"
        src={photo.image}
        alt={photo.alt}
        onError={() => setPhoto(null)}
      />
      <figcaption>
        Photo by{" "}
        <a href={photo.profile} target="_blank" rel="noreferrer">
          {photo.author}
        </a>{" "}
        on{" "}
        <a href={photo.provider} target="_blank" rel="noreferrer">
          Unsplash
        </a>
      </figcaption>
    </figure>
  );
}
function Explore({ home, user, set }) {
  const [cities, load] = useState({}),
    [query, q] = useState(""),
    [budget, b] = useState(""),
    [days, d] = useState(3),
    [only, f] = useState(false),
    { city } = useParams();
  useEffect(() => {
    api.get("/destinations").then((r) => load(r.data));
  }, []);
  let favorites = user?.favorites || [];
  const entries = Object.entries(cities)
    .filter(([name, v]) =>
      city
        ? city === name
        : (!only || favorites.includes(name)) &&
          [name, ...v].join(" ").toLowerCase().includes(query.toLowerCase()) &&
          (!budget || v[3] * days <= budget),
    )
    .slice(0, home ? 3 : 10);
  return (
    <section>
      <h2>{city || "Find your next escape"}</h2>
      {!home && !city && (
        <div className="row">
          <label>
            Destination, season or interest
            <input value={query} onChange={(e) => q(e.target.value)} />
          </label>
          <label>
            Days
            <input
              type="number"
              min="2"
              value={days}
              onChange={(e) => d(+e.target.value)}
            />
          </label>
          <label>
            Demo budget · INR
            <input type="number" onChange={(e) => b(+e.target.value)} />
          </label>
          {user && (
            <button onClick={() => f(!only)}>
              {only ? "All places" : "Favorites"}
            </button>
          )}
        </div>
      )}
      <div className="grid">
        {entries.map(([name, v]) => (
          <article className="card destination" key={name}>
            <DestinationPhoto name={name} />
            <small>
              {v[0]} / {v[2]}
            </small>
            <h3>
              <Link to={"/discover/" + name}>{name}</Link>
            </h3>
            <p>
              {v[1]} · ₹{v[3]} / day sample
            </p>
            {city && (
              <p>
                {v.slice(4, 7).join(" · ")}
                <br />
                Local dish to research — {v[7]}
              </p>
            )}
            <div className="row">
              {link(
                city
                  ? user
                    ? "/new?city=" + name
                    : "/login"
                  : "/discover/" + name,
                city ? "Plan this trip" : "See highlights",
              )}
              {user && (
                <button
                  aria-label={"Favorite " + name}
                  className="plain"
                  onClick={async () =>
                    set(
                      (
                        await api.put("/me", {
                          ...user,
                          favorites: favorites.includes(name)
                            ? favorites.filter((x) => x !== name)
                            : [...favorites, name],
                        })
                      ).data,
                    )
                  }
                >
                  <Heart
                    fill={favorites.includes(name) ? "currentColor" : "none"}
                  />
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!entries.length && <p>No matching destinations</p>}
    </section>
  );
}
const steps = [
  ["origin", "destination", "start", "end"],
  ["group", "travelers", "currency", "budget", "reserve"],
  ["transport", "stay", "pace", "interests", "diet", "access", "special"],
];
const choices = {
  group: ["Solo", "Couple", "Family", "Friends", "Group"],
  transport: ["Train", "Flight", "Bus", "Car"],
  stay: ["Hotel", "Guesthouse", "Hostel", "Resort", "Homestay"],
  currency: ["INR", "USD", "EUR", "GBP"],
  pace: ["Balanced", "Relaxed", "Full"],
};
function Wizard({ user }) {
  const location = useLocation(),
    nav = useNavigate();
  const [step, next] = useState(0),
    [busy, wait] = useState(false),
    [p, set] = useState(() =>
      Object.fromEntries(
        steps.flat().map((k) => [
          k,
          location.state?.[k] ??
            choices[k]?.[0] ??
            ({
              destination: new URLSearchParams(location.search).get("city"),
              travelers: 1,
              budget: 25000,
              reserve: 10,
              interests: user.preferences || "Culture",
            }[k] ||
              ""),
        ]),
      ),
    );
  async function submit(e) {
    e.preventDefault();
    if (validate(p)) return notify(validate(p));
    if (step < 2) return next(step + 1);
    wait(true);
    try {
      nav(
        "/trips/" +
          (await api.post("/trips", p)).data.id +
          (location.state?.studio ? "#" + location.state.studio : ""),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <form className="card narrow" onSubmit={submit}>
      {location.state?.quick && step === 0 && (
        <p>
          Review your suggested trip. Missing details use the wizard defaults.
        </p>
      )}
      <small>PLAN A TRIP / {step + 1} OF 3</small>
      <h2>{["Where to?", "Travel party & budget", "Make it yours"][step]}</h2>
      {steps[step].map((k) => {
        let type = ["start", "end"].includes(k)
          ? "date"
          : ["budget", "reserve", "travelers"].includes(k)
            ? "number"
            : "text";
        const props = {
          value: p[k],
          onChange: (e) =>
            set({
              ...p,
              [k]: type === "number" ? Number(e.target.value) : e.target.value,
            }),
        };
        return (
          <label key={k}>
            {{
              access: "Accessibility needs",
              diet: "Diet and allergies",
              special: "Other requirements",
              reserve: "Emergency reserve (%)",
            }[k] || k}
            {choices[k] ? (
              <select {...props}>
                {choices[k].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : (
              <input
                {...props}
                required={step < 2}
                type={type}
                min={type === "number" ? (k === "reserve" ? 0 : 1) : undefined}
                max={["reserve", "travelers"].includes(k) ? 50 : undefined}
                maxLength={300}
              />
            )}
          </label>
        );
      })}
      <div className="row">
        {step > 0 && (
          <button
            type="button"
            className="plain"
            onClick={() => next(step - 1)}
          >
            Back
          </button>
        )}
        <button disabled={busy}>
          {step === 2 ? "Generate plan" : "Continue"} <ArrowRight />
        </button>
      </div>
    </form>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
