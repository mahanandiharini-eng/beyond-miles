import React, { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api, notify, today } from "./service";
export default function MapView({ city, path, stops, center }) {
  const ref = useRef(),
    map = useRef(),
    [label, set] = useState(""),
    [candidate, pick] = useState(null),
    [points, add] = useState([]),
    [route, show] = useState(null),
    line = useRef();
  async function calculate() {
    const r = (
      await api.post(path + "/route", { points: points.map((x) => x.point) })
    ).data;
    line.current?.remove();
    line.current = L.geoJSON(r.geometry).addTo(map.current);
    map.current.fitBounds(line.current.getBounds());
    show(r);
  }
  useEffect(() => {
    map.current = L.map(ref.current).setView(center || [0, 0], center ? 12 : 1);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map.current);
    return () => map.current.remove();
  }, []);
  async function find(q) {
    let r = (await api.get(path + "/live/map", { params: { q } })).data;
    pick(r.point ? r : null);
    if (!r.point)
      return set(
        "No result. Check CONTACT_EMAIL configuration or search on OpenStreetMap.",
      );
    map.current.setView(r.point, 14);
    L.circleMarker(r.point)
      .addTo(map.current)
      .on("click", () => set(r.label));
    set(r.label);
  }
  return (
    <article className="card">
      <button onClick={() => find(city)}>Locate {city}</button>
      {stops.map((r, i) => (
        <button
          key={i}
          className="plain"
          onClick={() => find(r.title + ", " + city)}
        >
          {r.title}
        </button>
      ))}
      <p>
        {label ||
          "Select a stop to search OpenStreetMap. Confirm the returned location."}
      </p>
      {candidate && (
        <button
          onClick={() => {
            add([...points, candidate]);
            pick(null);
            show(null);
            line.current?.remove();
          }}
          disabled={points.length >= 10}
        >
          Confirm stop
        </button>
      )}
      <ol>
        {points.map((x, i) => (
          <li key={i}>
            {i + 1}. {x.label}
          </li>
        ))}
      </ol>
      {points.length > 0 && (
        <button
          className="plain"
          onClick={() => {
            add([]);
            show(null);
            line.current?.remove();
          }}
        >
          Reset route
        </button>
      )}
      {points.length > 1 && (
        <button onClick={calculate}>
          Optimize drive · keep first and last
        </button>
      )}
      {route && (
        <p>
          OSRM driving estimate · {route.km} km · {route.minutes} min · Stop
          order {route.order.map((i) => i + 1).join(" → ")}
        </p>
      )}
      <div style={{ height: 400 }} ref={ref} />
      <a
        href={
          "https://www.openstreetmap.org/search?query=" +
          encodeURIComponent(city)
        }
      >
        Search on OpenStreetMap ↗
      </a>
    </article>
  );
}
