"use client";

import Link from "next/link";

export function NotConfiguredNotice() {
  return (
    <div className="rounded-[14px] border border-line bg-card p-5">
      <h2 className="text-[17px] font-bold">Sign-in isn&apos;t set up yet</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        Accounts need a dedicated Supabase project, which hasn&apos;t been
        created yet. The tools on this site work without an account — sign-in,
        sign-up and invites will switch on once the project keys are added.
        Nothing you do here is lost: no account is needed to use the optimizer,
        stocks, risk, scenarios or quantum pages.
      </p>
      <Link
        href="/optimizer"
        className="mt-4 inline-block text-sm font-bold text-accentdim"
      >
        Use the optimizer without an account →
      </Link>
    </div>
  );
}

export const inputCls =
  "w-full rounded-lg border border-line bg-card2 px-3.5 py-2.5 text-[16px] text-white placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent";

export const btnCls =
  "w-full rounded-lg bg-accent px-4 py-2.5 text-[15px] font-bold text-white disabled:opacity-50";
