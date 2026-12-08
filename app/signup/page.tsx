"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { getSupabase, referralCodeFor } from "@/lib/supabase";
import { NotConfiguredNotice, btnCls, inputCls } from "@/components/auth-ui";

function SignupForm() {
  const { configured, user, loading, refresh } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const ref = searchParams.get("ref") || "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    // Keep the invite code for the email-confirmation flow: if signup
    // has no session yet, /profile records it on first login.
    if (ref && typeof window !== "undefined") {
      sessionStorage.setItem("qfa_ref", ref);
    }
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) {
      setBusy(false);
      setMsg(error.message);
      return;
    }
    // Record the profile + referral, best effort. If email confirmation
    // is on, there is no session yet — the profile row is created on
    // first login from /profile instead (see ProfilePage).
    if (data.user) {
      const code = referralCodeFor(data.user.id);
      let referrerId: string | null = null;
      if (ref) {
        const { data: resolved } = await sb.rpc("resolve_referral", {
          p_code: ref,
        });
        referrerId = (resolved as string | null) ?? null;
      }
      await sb.from("profiles").upsert({
        id: data.user.id,
        email,
        referral_code: code,
        referred_by: ref || null,
      });
      if (referrerId) {
        await sb.from("referrals").insert({
          referrer_id: referrerId,
          referred_email: email,
        });
      }
    }
    setBusy(false);
    setDone(true);
    await refresh();
    if (data.session) router.push("/profile");
  }

  if (!configured) {
    return (
      <div>
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Sign up</h1>
        <div className="mt-6">
          <NotConfiguredNotice />
        </div>
      </div>
    );
  }

  if (!loading && user) {
    router.push("/profile");
    return null;
  }

  if (done) {
    return (
      <div className="mx-auto max-w-[440px]">
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">
          Check your email
        </h1>
        <p className="mt-2 leading-relaxed text-muted">
          We sent a confirmation link to <b className="text-white">{email}</b>.
          Click it to finish creating your account
          {ref ? " — your invite from a friend is recorded" : ""}. Then sign in
          and your invite link will be waiting on your profile.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-lg bg-accent px-4 py-2.5 text-[15px] font-bold text-white"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[440px]">
      <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">
        Create a free account
      </h1>
      <p className="mt-2 text-muted">
        No paywall, no subscription. An account saves your settings and gives
        you an invite link to share.
      </p>
      {ref && (
        <p className="mt-3 rounded-lg border border-[#2b2154] bg-[#141126] px-3.5 py-2.5 text-sm text-muted">
          You arrived with an invite code:{" "}
          <b className="font-mono text-white">{ref}</b> — it will be recorded
          on your account.
        </p>
      )}
      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-[14px] border border-line bg-card p-5">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            placeholder="At least 6 characters"
          />
        </div>
        {msg && <p className="text-sm text-bad">{msg}</p>}
        <button type="submit" disabled={busy} className={btnCls}>
          {busy ? "Creating your account…" : "Sign up free"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-accentdim">
          Sign in
        </Link>
      </p>
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
