"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { NotConfiguredNotice, btnCls, inputCls } from "@/components/auth-ui";

export default function LoginPage() {
  const { configured, user, loading } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setMsg(error.message);
      return;
    }
    router.push("/profile");
  }

  if (!configured) {
    return (
      <div>
        <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Sign in</h1>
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

  return (
    <div className="mx-auto max-w-[440px]">
      <h1 className="pt-4 text-[28px] font-extrabold tracking-tight">Sign in</h1>
      <p className="mt-2 text-muted">
        Welcome back. The tools work without an account — signing in just saves
        your place and your invite link.
      </p>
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
            placeholder="Your password"
          />
        </div>
        {msg && <p className="text-sm text-bad">{msg}</p>}
        <button type="submit" disabled={busy} className={btnCls}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        No account yet?{" "}
        <Link href="/signup" className="font-bold text-accentdim">
          Sign up free
        </Link>
      </p>
    </div>
  );
}
