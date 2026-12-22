import React, { useEffect, useRef, useState } from "react";
import { Mic, Square, Undo2 } from "lucide-react";

const errors = {
  "not-allowed":
    "Microphone access is blocked. Check site permissions or type instead.",
  "service-not-allowed":
    "Speech recognition is unavailable in this browser. You can still type.",
  "no-speech": "No speech detected. Try again closer to the microphone.",
  "audio-capture": "No microphone available. Check your audio input.",
  network: "Speech service unavailable. Check your connection or type instead.",
};

export default function VoicePlan({
  value,
  change,
  listening,
  setListening,
  busy,
}) {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  const current = useRef(null);
  const [hint, tell] = useState(""),
    [previous, remember] = useState(null);
  useEffect(
    () => () => {
      const active = current.current;
      current.current = null;
      active?.abort();
    },
    [],
  );
  function start() {
    if (current.current) return;
    try {
      const mic = new Speech();
      current.current = mic;
      mic.lang = "en-IN";
      mic.continuous = false;
      mic.interimResults = true;
      mic.onresult = (e) => {
        if (current.current !== mic) return;
        const text = Array.from(e.results, (r) => r[0].transcript)
          .join(" ")
          .trim();
        if (!e.results[e.results.length - 1].isFinal) {
          tell(text);
          return;
        }
        current.current = null;
        setListening(false);
        mic.stop();
        if (!text || text.length > 500) {
          tell(
            "Try a shorter, clear sentence. Your earlier text is unchanged.",
          );
          return;
        }
        remember(value);
        change(text);
        tell("Review your words, then select Fill my trip.");
      };
      mic.onerror = (e) => {
        if (current.current !== mic) return;
        current.current = null;
        setListening(false);
        tell(
          errors[e.error] ||
            "Voice input stopped. Try again or type your request.",
        );
      };
      mic.onend = () => {
        if (current.current !== mic) return;
        current.current = null;
        setListening(false);
        tell("No complete sentence captured. Try again or type your trip.");
      };
      tell("Listening…");
      setListening(true);
      mic.start();
    } catch {
      current.current = null;
      setListening(false);
      tell("Could not start voice input. Please type your request.");
    }
  }
  function cancel() {
    const mic = current.current;
    current.current = null;
    setListening(false);
    tell("Voice input cancelled.");
    mic?.abort();
  }
  if (!Speech)
    return (
      <small>
        Voice input unavailable in this browser. Type your trip above.
      </small>
    );
  return (
    <div className="voicePlan">
      <button
        disabled={busy}
        type="button"
        aria-pressed={listening}
        onClick={listening ? cancel : start}
      >
        {listening ? (
          <>
            <Square size={14} />
            Cancel listening
          </>
        ) : (
          <>
            <Mic size={16} />
            Speak your trip
          </>
        )}
      </button>
      {previous !== null && !listening && (
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={() => {
            change(previous);
            remember(null);
            tell("Previous text restored.");
          }}
        >
          <Undo2 size={15} />
          Undo
        </button>
      )}
      <small role="status">
        {hint || "English · Your browser may send audio to its speech service."}
      </small>
    </div>
  );
}
