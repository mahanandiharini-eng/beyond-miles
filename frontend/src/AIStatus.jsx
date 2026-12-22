import React, { useState, useEffect } from "react";
import { api } from "./service";
import { Cable, RefreshCw } from "lucide-react";
import "./studio.css";

export function useConnection() {
  const [status, set] = useState(null);
  useEffect(() => {
    let live = true;
    async function sync() {
      try {
        const { data } = await api.get("/studio");
        if (live) set(data);
      } catch {
        if (live) set({ offline: true });
      }
    }
    sync();
    const timer = setInterval(() => {
      if (!document.hidden) sync();
    }, 25000);
    window.addEventListener("focus", sync);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, []);
  return status;
}

export function Connection({ status }) {
  const [busy, wait] = useState(false),
    [feedback, show] = useState("");
  async function check() {
    wait(true);
    show("");
    try {
      const { data } = await api.post("/studio/check");
      show("Verified · " + data.model + " returned a structured response.");
    } catch (e) {
      show(e.response?.data?.detail || "Could not reach the backend.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => show(""), [status?.model]);
  return (
    <details className="connect">
      <summary>
        <Cable size={18} />
        {!status
          ? "Checking AI settings…"
          : status.offline
            ? "Connection unavailable"
            : status.gemini
              ? "Gemini configured · " + status.model
              : "Local planner · Connect Gemini"}
      </summary>
      {status?.gemini ? (
        <>
          <p>
            Test the connection with one short prompt. This uses your API quota.
          </p>
          <button type="button" disabled={busy} onClick={check}>
            <RefreshCw size={16} />
            {busy ? "Testing…" : "Test Gemini"}
          </button>
          {feedback && <p role="status">{feedback}</p>}
        </>
      ) : (
        <>
          <p>
            Local ideas are available now. To enable Gemini for Studio, quick
            planning and daily briefings, use the computer hosting Beyond Miles.
          </p>
          <ol>
            <li>
              Get a free-tier key from{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
              >
                Google AI Studio ↗
              </a>
              .
            </li>
            <li>
              Double-click <strong>Connect AI.cmd</strong> in the project
              folder. Enter the key in the Windows setup window and select{" "}
              <strong>Test and save privately</strong>.
            </li>
            <li>Return here. The app checks again when you switch windows.</li>
          </ol>
          <p>
            Keep keys out of chat and browser forms. A successful setup enables
            Gemini recommendations on new trips.
          </p>
        </>
      )}
    </details>
  );
}
