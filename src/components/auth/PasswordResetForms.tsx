"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

const input =
  "mt-1 w-full rounded-xl border border-outline bg-surface px-3 py-2.5 outline-none focus:border-primary";

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const email = String(new FormData(e.currentTarget).get("email") || "").trim();
    const { error: err } = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    if (err) {
      setError(err.message || "Could not send the reset email. Please try again.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-outline/40 bg-white p-6 text-sm">
        <p className="font-semibold text-espresso">Check your inbox</p>
        <p className="mt-2 text-taupe">
          If an account exists for that email, we&apos;ve sent a link to reset your
          password. The link expires in 1 hour.
        </p>
        <Link href="/login" className="mt-4 inline-block font-semibold text-primary">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-outline/40 bg-white p-6">
      {error ? (
        <p className="rounded-lg bg-critical/10 px-3 py-2 text-sm text-critical">{error}</p>
      ) : null}
      <div>
        <label htmlFor="email" className="text-sm font-semibold">
          Registered email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className={input} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-espresso py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}

const STRONG = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export function ResetPasswordForm({ token, invalid }: { token?: string; invalid?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (invalid || !token) {
    return (
      <div className="rounded-2xl border border-outline/40 bg-white p-6 text-sm">
        <p className="font-semibold text-critical">This reset link is invalid or has expired.</p>
        <Link href="/forgot-password" className="mt-4 inline-block font-semibold text-primary">
          Request a new link
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const newPassword = String(fd.get("password") || "");
    const confirm = String(fd.get("confirmPassword") || "");
    if (!STRONG.test(newPassword)) {
      setError("Use at least 8 characters with a letter, a number and a special character.");
      return;
    }
    if (newPassword !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setPending(true);
    setError("");
    const { error: err } = await authClient.resetPassword({ newPassword, token });
    setPending(false);
    if (err) {
      setError(err.message || "Could not reset password. The link may have expired.");
      return;
    }
    setDone(true);
    setTimeout(() => router.push("/login"), 1500);
  }

  if (done) {
    return (
      <p className="rounded-2xl bg-success/10 p-6 text-sm font-semibold text-success">
        Password updated. Redirecting you to sign in…
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-outline/40 bg-white p-6">
      {error ? (
        <p className="rounded-lg bg-critical/10 px-3 py-2 text-sm text-critical">{error}</p>
      ) : null}
      <div>
        <label htmlFor="password" className="text-sm font-semibold">
          New password
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" required className={input} />
        <p className="mt-1 text-xs text-taupe">Min 8 chars · letter · number · special character</p>
      </div>
      <div>
        <label htmlFor="confirmPassword" className="text-sm font-semibold">
          Confirm new password
        </label>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required className={input} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-espresso py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Saving…" : "Set new password"}
      </button>
    </form>
  );
}
