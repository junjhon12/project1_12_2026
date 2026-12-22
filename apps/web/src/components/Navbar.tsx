"use client";

import type { Role } from "@provisions/shared";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "./SessionProvider";

export function Navbar() {
  const { user, cartCount, loginDemo, logout, isLoadingAuth } = useSession();
  const [busyRole, setBusyRole] = useState<Role | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  async function handleDemo(role: Role) {
    setAuthError(null);
    setBusyRole(role);
    try {
      await loginDemo(role);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setBusyRole(null);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-emerald-900"
          >
            Paldea &amp; Kanto Provisions
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm font-medium">
            <Link href="/" className="text-stone-700 hover:text-emerald-800">
              Catalog
            </Link>
            <Link href="/cart" className="text-stone-700 hover:text-emerald-800">
              Cart ({cartCount})
            </Link>
            <Link href="/orders" className="text-stone-700 hover:text-emerald-800">
              Orders
            </Link>
            {(user?.role === "ADMIN" || user?.role === "MEMBER") && (
              <Link
                href="/dashboard"
                className="rounded bg-emerald-50 px-2.5 py-1 text-emerald-900 hover:bg-emerald-100"
              >
                Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isLoadingAuth ? (
            <span className="text-stone-500">Checking session…</span>
          ) : user ? (
            <>
              <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-800">
                {user.name} · <strong>{user.role}</strong>
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded border border-stone-300 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-100"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <span className="text-stone-500">Guest Demo:</span>
              {(["CUSTOMER", "MEMBER", "ADMIN"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleDemo(role)}
                  className="rounded border border-emerald-700 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-700 hover:text-white disabled:opacity-50"
                >
                  {busyRole === role ? "Signing in…" : role}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
      {authError && (
        <p role="alert" className="bg-red-50 px-4 py-1.5 text-center text-xs text-red-700">
          {authError}
        </p>
      )}
    </header>
  );
}