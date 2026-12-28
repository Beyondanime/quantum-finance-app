"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/optimizer", label: "Optimizer" },
  { href: "/stocks", label: "Stocks" },
  { href: "/risk", label: "Risk" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/quantum", label: "Quantum" },
];

// Floating bottom dock — Robinhood-style: 5 quick-access icons.
// Risk and Quantum stay one tap away in the top menu and on the Home cards.
const DOCK = [
  {
    href: "/",
    label: "Home",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="3 17 9 11 13 15 21 7" />
        <polyline points="15 7 21 7 21 13" />
      </svg>
    ),
  },
  {
    href: "/optimizer",
    label: "Optimizer",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4.5" />
        <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    href: "/stocks",
    label: "Stocks",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <line x1="16.5" y1="16.5" x2="21" y2="21" />
      </svg>
    ),
  },
  {
    href: "/scenarios",
    label: "Scenarios",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="4" y1="7" x2="20" y2="7" />
        <circle cx="9" cy="7" r="2.2" />
        <line x1="4" y1="17" x2="20" y2="17" />
        <circle cx="15" cy="17" r="2.2" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "Profile",
    icon: (
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
      </svg>
    ),
  },
];

export default function Header() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-black/95 backdrop-blur">
        <div className="mx-auto flex max-w-[960px] items-center justify-between px-4 py-3">
          <Link href="/" className="text-[19px] font-extrabold tracking-tight">
            Quantum <span className="text-good">Finance</span> Analytics
          </Link>
          <nav className="hidden items-center gap-5 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`text-sm font-bold ${
                  pathname === n.href
                    ? "text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                {n.label}
              </Link>
            ))}
            <span className="h-5 w-px bg-line" />
            {loading ? null : user ? (
              <Link
                href="/profile"
                className="rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-black"
              >
                Profile
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-black"
              >
                Sign in
              </Link>
            )}
          </nav>
          <button
            className="rounded-full border border-line bg-card2 px-3.5 py-1.5 text-sm font-bold md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label="Menu"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        {open && (
          <nav
            className="border-t border-line px-4 py-2 md:hidden"
            aria-label="Mobile"
          >
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={`block rounded-xl px-2 py-2.5 text-[15px] font-semibold ${
                  pathname === n.href ? "bg-card2 text-white" : "text-muted"
                }`}
              >
                {n.label}
              </Link>
            ))}
            <Link
              href={user ? "/profile" : "/login"}
              onClick={() => setOpen(false)}
              className="mt-1 block rounded-full bg-accent px-2 py-2.5 text-center text-[15px] font-bold text-black"
            >
              {user ? "Profile" : "Sign in / Sign up"}
            </Link>
          </nav>
        )}
      </header>

      {/* Floating bottom dock — phone-first */}
      <nav
        className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center md:hidden"
        aria-label="Quick"
      >
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-line bg-card/95 px-2 py-2 shadow-2xl shadow-black/60 backdrop-blur">
          {DOCK.map((d) => {
            const active =
              pathname === d.href ||
              (d.href === "/profile" &&
                (pathname === "/login" || pathname === "/signup"));
            return (
              <Link
                key={d.href}
                href={d.href}
                aria-label={d.label}
                className={`flex h-11 w-11 items-center justify-center rounded-full ${
                  active ? "bg-card2 text-white" : "text-muted"
                }`}
              >
                {d.icon}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
