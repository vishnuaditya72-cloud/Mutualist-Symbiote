import { useState } from "react";

/**
 * Calm, positive, title-matched animated GIF icon for every strategy.
 * Falls back gracefully to the text symbol if an asset fails to load.
 */
export function StrategyIcon({ fw, size = "md", className = "" }) {
  const [failed, setFailed] = useState(false);

  if (!fw) return null;

  if (failed || !fw.id) {
    return (
      <span className={`strategy-fallback strategy-size-${size} ${className}`} aria-hidden="true">
        {fw.icon}
      </span>
    );
  }

  return (
    <img
      src={`/gifs/strategies/${fw.id}.gif`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`strategy-gif strategy-size-${size} ${className}`}
    />
  );
}
