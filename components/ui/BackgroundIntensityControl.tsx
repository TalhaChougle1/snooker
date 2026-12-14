"use client";

import { useEffect, useState } from "react";

type Intensity = "off" | "subtle" | "full";

export default function BackgroundIntensityControl() {
  const [value, setValue] = useState<Intensity>("subtle");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const moreContrast = window.matchMedia("(prefers-contrast: more)").matches;
      const saved = window.localStorage.getItem("ace-background-intensity");
      setValue(moreContrast ? "off" : saved === "off" || saved === "full" ? saved : "subtle");
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function update(next: Intensity) {
    window.localStorage.setItem("ace-background-intensity", next);
    setValue(next);
    window.location.reload();
  }

  return (
    <label className="block px-2 mt-2">
      <span className="block text-xs text-text-muted mb-1.5">Background intensity</span>
      <select
        aria-label="Background intensity"
        value={value}
        onChange={event => update(event.target.value as Intensity)}
        className="w-full felt-input px-3 py-2 text-sm"
      >
        <option value="off">Off</option>
        <option value="subtle">Subtle</option>
        <option value="full">Full (login/display)</option>
      </select>
    </label>
  );
}
