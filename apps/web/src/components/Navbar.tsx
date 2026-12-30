"use client";

import type { Role } from "@provisions/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "./SessionProvider";

export function Navbar() {
  const pathname = usePathname();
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

  const navItems = [
    { href: "/", label: "Catalog" },
    { href: "/cart", label: `Cart (${cartCount})` },
    { href: "/orders", label: "Orders" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#182026] bg-[#2b3440] text-[#fffdf7] shadow-[0_3px_0_#182026]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="group flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-[#182026] bg-gradient-to-b from-[#d93829] from-48% to-[#fffdf7] to-52%"
            >
              <span className="h-2 w-2 rounded-full border-2 border-[#182026] bg-[#fffdf7]" />
            </span>
            <span className="font-ds-pixel text-[11px] leading-tight tracking-wide text-[#f6d88a] sm:text-xs">
              PALDEA &amp; KANTO MART
            </span>
          </Link>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-[4px] border px-3 py-1.5 transition-colors ${
                    active
                      ? "border-[#f6d88a] bg-[#f6d88a] text-[#182026]"
                      : "border-transparent text-[#e6dfd0] hover:border-[#6e7d91] hover:bg-[#3a4656]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {(user?.role === "ADMIN" || user?.role === "MEMBER") && (
              <Link
                href="/dashboard"
                className={`whitespace-nowrap rounded-[4px] border px-3 py-1.5 ${
                  pathname === "/dashboard"
                    ? "border-[#86efac] bg-[#2f6f4e] text-white"
                    : "border-[#5ca37d] bg-[#1e3f2f] text-[#d1fae5] hover:bg-[#2f6f4e]"
                }`}
              >
                Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {isLoadingAuth ? (
            <span className="font-ds-mono text-[#cbd5e1]">Checking session…</span>
          ) : user ? (
            <>
              <span className="rounded-[4px] border border-[#94a3b8] bg-[#182026] px-2.5 py-1 font-medium text-[#fffdf7]">
                {user.name} ·{" "}
                <strong className="font-ds-mono text-[#f6d88a]">{user.role}</strong>
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="ds-btn bg-[#fffdf7] px-2.5 py-1 font-bold text-[#182026]"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <span className="font-ds-mono text-[11px] uppercase tracking-wider text-[#cbd5e1]">
                Guest Demo:
              </span>
              {(["CUSTOMER", "MEMBER", "ADMIN"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  disabled={busyRole !== null}
                  onClick={() => void handleDemo(role)}
                  className="ds-btn bg-[#2f6f4e] px-2.5 py-1 font-ds-mono text-[11px] font-bold text-white disabled:opacity-50"
                >
                  {busyRole === role ? "Signing in…" : role}
                </button>
              ))}
            </>
          )}
        </div>
      </div>
      {authError && (
        <p
          role="alert"
          className="border-t-2 border-[#182026] bg-[#991b1b] px-4 py-1.5 text-center text-xs font-semibold text-white"
        >
          {authError}
        </p>
      )}
    </header>
  );
}