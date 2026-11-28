import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

type Props = { searchParams: Promise<{ token?: string; error?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, error } = await searchParams;
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <h1 className="font-display text-4xl text-espresso">Choose a new password</h1>
      <div className="mt-8">
        <ResetPasswordForm token={token} invalid={Boolean(error)} />
      </div>
    </div>
  );
}
