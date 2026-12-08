"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/optimizer", label: "Optimizer" },
  { href: "/stocks", label: "Stocks" },
  { href: "/risk", label: "Risk" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/quantum", label: "Quantum" },
];

export default function Header() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-ink/95 backdrop-blur">
        <div className="mx-auto flex max-w-[960px] items-center justify-between px-4 py-3">
          <Link href="/" className="text-[19px] font-extrabold tracking-tight">
            Quantum <span className="text-accentdim">Finance</span> Analytics
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-lg px-2.5 py-1.5 text-sm font-semibold ${
                  pathname === n.href
                    ? "bg-card2 text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                {n.label}
              </Link>
            ))}
            <span className="mx-1 h-5 w-px bg-line" />
            {loading ? null : user ? (
              <Link
                href="/profile"
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white"
              >
                Profile
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-white"
              >
                Sign in
              </Link>
            )}
          </nav>
          <button
            className="rounded-lg border border-line bg-card2 px-3 py-1.5 text-sm font-bold md:hidden"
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
                className={`block rounded-lg px-2 py-2.5 text-[15px] font-semibold ${
                  pathname === n.href ? "bg-card2 text-white" : "text-muted"
                }`}
              >
                {n.label}
              </Link>
            ))}
            <Link
              href={user ? "/profile" : "/login"}
              onClick={() => setOpen(false)}
              className="mt-1 block rounded-lg bg-accent px-2 py-2.5 text-[15px] font-bold text-white"
            >
              {user ? "Profile" : "Sign in / Sign up"}
            </Link>
          </nav>
        )}
      </header>

      {/* Bottom nav — phone-first */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink/97 backdrop-blur md:hidden"
        aria-label="Quick"
      >
        <div className="grid grid-cols-6">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex flex-col items-center py-2 text-[10.5px] font-semibold ${
                pathname === n.href ? "text-accentdim" : "text-muted"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
