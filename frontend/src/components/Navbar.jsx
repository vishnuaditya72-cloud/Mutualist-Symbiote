import { useState, useEffect, useRef } from "react";
import { SARVAM_LANGUAGES } from "../data/languages.js";

const MORE_ITEMS = [
  { id: "notes", label: "Notes & Voice Studio", desc: "Dictate, edit, translate (23 langs)" },
  { id: "chat", label: "Peace Coach Chat", desc: "Calm adaptive companion" },
  { id: "pomodoro", label: "Pomodoro Studio", desc: "Focus sprints & breaks" },
  { id: "dashboard", label: "Progress & Dashboard", desc: "Wins, streaks & parked worries" },
];

export function Navbar({
  view,
  hasSession,
  activeFrameworkName,
  peaceScore,
  globalLanguage,
  onChangeLanguage,
  onNavigate,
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
                  <strong>{item.label}</strong>
                  <span>{item.desc}</span>
                </button>
              ))}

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
      </div>
    </header>
  );
}
