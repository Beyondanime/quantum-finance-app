"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { getSupabase, inviteLinkFor, referralCodeFor } from "@/lib/supabase";
import { NotConfiguredNotice } from "@/components/auth-ui";

export default function ProfilePage() {
  const { configured, user, loading, signOut, refresh } = useAuth();
  const [copied, setCopied] = useState(false);
  const [refCount, setRefCount] = useState<number | null>(null);
  const [refError, setRefError] = useState<string | null>(null);

  const code = user ? referralCodeFor(user.id) : "";
  const inviteLink = code ? inviteLinkFor(code) : "";

  // Make sure a profile row exists (covers the email-confirmation flow,
  // where signup had no session yet), then count referrals via this code.
  useEffect(() => {
    if (!user) return;
    const sb = getSupabase();
    if (!sb) return;
    (async () => {
      const { data: existing } = await sb
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();
      if (!existing) {
        const ref =
          typeof window !== "undefined"
            ? sessionStorage.getItem("qfa_ref") || null
            : null;
        await sb.from("profiles").upsert({
          id: user.id,
          email: user.email ?? "",
          referral_code: referralCodeFor(user.id),
          referred_by: ref,
        });
        if (ref) {
          const { data: resolved } = await sb.rpc("resolve_referral", {
            p_code: ref,
          });
          if (resolved) {
            await sb.from("referrals").insert({
              referrer_id: resolved as string,
              referred_email: user.email ?? "",
            });
          }
        }
      }
      const { count, error } = await sb
        .from("referrals")
        .select("id", { count: "exact", head: true })
        .eq("referrer_id", user.id);
      if (error) setRefError(error.message);
      else setRefCount(count ?? 0);
    })();
  }, [user]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!configured) {
    return (
      <div>
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Profile</h1>
        <div className="mt-6">
          <NotConfiguredNotice />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div>
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Profile</h1>
        <p className="mt-6 text-muted">Loading…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-[440px]">
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Profile</h1>
        <p className="mt-2 text-muted">
          You&apos;re not signed in. Sign in to see your invite link, or
          create a free account.
        </p>
        <div className="mt-5 flex gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-accent px-4 py-2.5 text-[15px] font-bold text-white"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-lg border border-line bg-card2 px-4 py-2.5 text-[15px] font-bold text-white"
          >
            Sign up free
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[560px]">
      <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Profile</h1>
      <div className="mt-6 space-y-4">
        <div className="rounded-[14px] border border-line bg-card p-5">
          <div className="text-sm text-muted">Signed in as</div>
          <div className="mt-1 text-[17px] font-bold">{user.email}</div>
          <div className="mt-1 text-[13px] text-faint">
            Joined {new Date(user.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#2b2154] bg-[#141126] p-5">
          <h2 className="text-[17px] font-bold">Invite friends</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">
            Share your invite link — anyone who signs up through it is counted
            on your profile. No rewards, no points: just a simple count of
            people you brought in.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <input
              readOnly
              value={inviteLink}
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-lg border border-line bg-card2 px-3 py-2.5 font-mono text-[13px] text-white"
              aria-label="Your invite link"
            />
            <button
              onClick={copyLink}
              className="shrink-0 rounded-lg bg-accent px-3.5 py-2.5 text-sm font-bold text-white"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>
          <p className="mt-2 text-[13px] text-faint">
            Your code: <span className="font-mono text-white">{code}</span>
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-[10px] border border-line bg-card2 p-3">
              <div className="text-[12.5px] text-muted">Signups via your link</div>
              <div className="mt-1 font-mono text-[22px] font-extrabold">
                {refError ? "—" : refCount === null ? "…" : refCount}
              </div>
            </div>
            <div className="rounded-[10px] border border-line bg-card2 p-3">
              <div className="text-[12.5px] text-muted">Account</div>
              <div className="mt-1 font-mono text-[22px] font-extrabold text-good">
                Free
              </div>
            </div>
          </div>
          {refError && (
            <p className="mt-2 text-[13px] text-bad">
              Couldn&apos;t load your invite count: {refError}
            </p>
          )}
        </div>

        <button
          onClick={async () => {
            await signOut();
            await refresh();
          }}
          className="w-full rounded-lg border border-line bg-card2 px-4 py-2.5 text-[15px] font-bold text-white"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
