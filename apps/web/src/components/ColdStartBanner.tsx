"use client";

import { useEffect, useState } from "react";
import { getHealthUrl } from "@/lib/api-client";

export function ColdStartBanner() {
  const [wakingUp, setWakingUp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) {
        setWakingUp(true);
      }
    }, 2500);

    void fetch(getHealthUrl(), { cache: "no-store" })
      .then((res) => {
        if (active && res.ok) {
          setWakingUp(false);
        }
      })
      .catch(() => {
        if (active) {
          setWakingUp(true);
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (!wakingUp || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b-2 border-[#182026] bg-[#f6d88a] px-4 py-2 text-xs text-[#182026]"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <p className="leading-snug">
          <span className="font-ds-pixel mr-2 inline-block rounded-[3px] bg-[#2b3440] px-1.5 py-0.5 text-[9px] text-[#fffdf7]">
            SYS
          </span>
          <strong>Render free-tier wake:</strong> API may take ~60s on first request.
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="ds-btn shrink-0 bg-[#fffdf7] px-2.5 py-1 text-xs font-bold text-[#182026]"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}