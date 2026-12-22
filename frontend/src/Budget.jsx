import React, { useState, useEffect, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  Legend,
} from "recharts";

import { api, notify, today } from "./service";
export default function Budget({ a, p, d, path, save }) {
  const [record, set] = useState({}),
    [fx, rate] = useState(null);
  const data = Object.entries(a.Budget.categories).map(([name, Planned]) => ({
    name,
    Planned,
    Actual:
      d.expenses
        .filter((x) => x.category === name)
        .reduce((v, x) => v + Math.round(x.amount * 100), 0) / 100,
  }));
  return (
    <article className="card">
      <h3>
        {p.currency} {(p.budget - d.spent).toFixed(2)} remaining · {d.spent}{" "}
        spent
      </h3>
      <p>
        {a.Budget.basis} {a.Budget.perPerson} per person.{" "}
        {a.Budget.balance < 0 || d.spent > p.budget ? "Over budget" : ""}
      </p>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data}>
          <XAxis dataKey="name" fontSize={11} />
          <Tooltip />
          <Legend />
          <Bar dataKey="Planned" fill="#097e81" />
          <Bar dataKey="Actual" fill="#f88351" />
        </BarChart>
      </ResponsiveContainer>
      <form
        className="row"
        key={record.id || 0}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.target;
          await save(
            "expenses?rid=" + (record.id || 0),
            Object.fromEntries(new FormData(form)),
          );
          form.reset();
          set({});
        }}
      >
        <label>
          Category
          <select name="category" defaultValue={record.category}>
            {data.slice(0, -1).map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            name="date"
            required
            defaultValue={record.date || today()}
          />
        </label>
        <label>
          Amount
          <input
            type="number"
            step=".01"
            min=".01"
            name="amount"
            required
            defaultValue={record.amount}
          />
        </label>
        <label>
          Note
          <input name="note" defaultValue={record.note} />
        </label>
        <button>Save expense</button>
      </form>
      {d.expenses.map((x) => (
        <p key={x.id}>
          {x.date} · {x.category} {x.amount} · {x.note}{" "}
          <button className="plain" onClick={() => set(x)}>
            Edit
          </button>
          <button
            className="plain"
            onClick={() => save("expenses/" + x.id, null, "delete")}
          >
            Delete
          </button>
        </p>
      ))}
      <button
        className="plain"
        onClick={async () => rate((await api.get(path + "/live/fx")).data)}
      >
        Convert spending with Frankfurter
      </button>
      {fx && (
        <p>
          {fx.date} ·{" "}
          {Object.entries(fx.rates)
            .map(([c, r]) => c + " " + (r * d.spent).toFixed(2))
            .join(" · ")}
        </p>
      )}
    </article>
  );
}
