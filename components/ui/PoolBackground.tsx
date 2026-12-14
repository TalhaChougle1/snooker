"use client";

import { useEffect, useState } from "react";

type Props = {
  dimmed?: boolean;
};

export default function PoolBackground({ dimmed = true }: Props) {
  const [intensity, setIntensity] = useState<"off" | "subtle" | "full">("subtle");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const moreContrast = window.matchMedia("(prefers-contrast: more)").matches;
      const saved = window.localStorage.getItem("ace-background-intensity");
      setIntensity(moreContrast ? "off" : saved === "off" || saved === "full" ? saved : "subtle");
    });

    const media = window.matchMedia("(prefers-contrast: more)");
    const handleChange = () => {
      if (media.matches) setIntensity("off");
    };
    media.addEventListener("change", handleChange);
    return () => {
      window.cancelAnimationFrame(frame);
      media.removeEventListener("change", handleChange);
    };
  }, []);

  return (
    <div
      className={`pool-background pool-background--${intensity}`}
      data-dimmed={dimmed}
      aria-hidden="true"
    >
      <div
        className="pool-background__image"
        data-background-src="/pool-table-background.png"
      />
      {dimmed && <div className="pool-background__scrim" />}
    </div>
  );
}
