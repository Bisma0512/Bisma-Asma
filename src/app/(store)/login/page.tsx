import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { isGoogleAuthEnabled } from "@/lib/auth";

type Props = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { next, error } = await searchParams;
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <h1 className="font-display text-4xl text-espresso">Sign in</h1>
      <p className="mt-2 text-sm text-taupe">
        New here?{" "}
        <Link href="/register" className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
      <div className="mt-8">
        {error === "google" ? (
          <p className="mb-4 rounded-lg bg-critical/10 px-3 py-2 text-sm text-critical">
            Google sign-in didn&apos;t complete. Please try again.
          </p>
        ) : null}
        <GoogleButton enabled={isGoogleAuthEnabled} callbackURL={next || "/account"} />
        <LoginForm nextPath={next || "/account"} />
      </div>
    </div>
  );
}
