import { useState, useEffect, useRef } from "react";
import { SARVAM_LANGUAGES } from "../data/languages.js";
import { VoiceControlButton } from "./VoiceControlButton.jsx";

const MORE_ITEMS = [
  {
    id: "notes",
    label: "Notes & Voice Studio",
    desc: "Dictate, edit, translate (23 langs)",
    gif: "/gifs/strategies/ugly_first_draft.gif",
  },
  {
    id: "chat",
    label: "Peace Coach Chat",
    desc: "Calm adaptive companion",
    gif: "/gifs/strategies/self_compassion.gif",
  },
  {
    id: "pomodoro",
    label: "Pomodoro Studio",
    desc: "Focus sprints & breaks",
    gif: "/gifs/strategies/pomodoro.gif",
  },
  {
    id: "dashboard",
    label: "Progress & Dashboard",
    desc: "Wins, streaks & parked worries",
    gif: "/gifs/strategies/non_zero_day.gif",
  },
];

export function Navbar({
  view,
  hasSession,
  activeFrameworkName,
  peaceScore,
  globalLanguage,
  onChangeLanguage,
  onNavigate,
  voiceAssistant,
  onOpenGuide,
  onOpenNudge,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [menuOpen]);

  const isMoreActive = MORE_ITEMS.some((m) => m.id === view);

  const go = (id) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="topbar serene-topbar">
      <div className="brand" onClick={() => go("checkin")} role="button" tabIndex={0}>
        <div className="brand-title-row">
          <h1>Think Less. Start Now.</h1>
          {typeof peaceScore === "number" && (
            <span className="badge rec-badge" title="Peace & Focus Strength">
              ☮ {peaceScore}
            </span>
          )}
        </div>
      </div>

      <div className="nav-wrap">
        <nav className="nav" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-btn ${view === "checkin" || view === "insight" ? "active" : ""}`}
            onClick={() => go("checkin")}
          >
            Start
          </button>
          <button
            type="button"
            className={`nav-btn ${view === "paths" ? "active" : ""}`}
            onClick={() => go("paths")}
          >
            Paths
          </button>
          {hasSession && (
            <button
              type="button"
              className={`nav-btn ${view === "journey" ? "active" : ""}`}
              onClick={() => go("journey")}
            >
              {activeFrameworkName ? activeFrameworkName : "Journey"}
            </button>
          )}
        </nav>

        <div className="menu-anchor" ref={menuRef}>
          <button
            type="button"
            className={`nav-btn ${isMoreActive || menuOpen ? "active" : ""}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            Tools {menuOpen ? "▴" : "▾"}
          </button>

          {menuOpen && (
            <div className="tools-popover" role="menu">
              {MORE_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className={`popover-item ${view === item.id ? "active" : ""}`}
                  onClick={() => go(item.id)}
                >
                  <img
                    src={item.gif}
                    alt=""
                    aria-hidden="true"
                    className="popover-icon-gif"
                  />
                  <span className="popover-copy">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </span>
                </button>
              ))}

              {onOpenNudge && (
                <button
                  type="button"
                  role="menuitem"
                  className="popover-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNudge();
                  }}
                >
                  <img
                    src="/gifs/fighter-ring.gif"
                    alt=""
                    aria-hidden="true"
                    className="popover-icon-gif"
                  />
                  <span className="popover-copy">
                    <strong>Stay Sharp</strong>
                    <span>Quick focus reset when you pause</span>
                  </span>
                </button>
              )}

              {onOpenGuide && (
                <div className="popover-divider">
                  <button
                    type="button"
                    role="menuitem"
                    className="popover-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenGuide();
                    }}
                  >
                    <img
                      src="/gifs/strategies/values_compass.gif"
                      alt=""
                      aria-hidden="true"
                      className="popover-icon-gif"
                    />
                    <span className="popover-copy">
                      <strong>1-Min Quick Guide</strong>
                      <span>Simple walkthrough of the app</span>
                    </span>
                  </button>
                </div>
              )}

              {onChangeLanguage && (
                <div className="popover-divider">
                  <label className="popover-lang">
                    <span>Language</span>
                    <select
                      value={globalLanguage}
                      onChange={(e) => onChangeLanguage(e.target.value)}
                      aria-label="Global app language"
                    >
                      {SARVAM_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.native} ({l.code})
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}
        </div>

        <VoiceControlButton voice={voiceAssistant} />
      </div>
    </header>
  );
}
