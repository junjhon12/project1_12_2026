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
      className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-950"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <p>
          <strong>Free-tier API notice:</strong> The Render backend may take up to
          ~1 minute to wake from sleep on first request.
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="shrink-0 rounded border border-amber-400 px-2.5 py-1 text-xs font-medium hover:bg-amber-100"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}