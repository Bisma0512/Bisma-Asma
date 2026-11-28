"use client";

import { useActionState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { respondToOrder, type RespondState } from "@/app/actions/orders";

export function OrderResponseButtons({
  token,
  status,
}: {
  token: string;
  status: string;
}) {
  const [state, action, pending] = useActionState<RespondState, FormData>(
    respondToOrder,
    {}
  );
  const current = state.status ?? status;

  if (state.message || state.error) {
    return (
      <p
        className={`mt-8 rounded-2xl px-5 py-4 text-sm font-semibold ${
          state.error
            ? "bg-critical/10 text-critical"
            : current === "CANCELLED"
              ? "bg-champagne text-espresso"
              : "bg-success/10 text-success"
        }`}
        role="status"
      >
        {state.error ?? state.message}
      </p>
    );
  }

  if (status !== "PLACED" && status !== "CONFIRMED") {
    return (
      <p className="mt-8 rounded-2xl bg-champagne px-5 py-4 text-sm font-semibold text-espresso">
        This order is {status.toLowerCase()}.
      </p>
    );
  }

  return (
    <form action={action} className="mt-8 grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="token" value={token} />
      {status === "CONFIRMED" ? (
        <p className="flex items-center justify-center rounded-full bg-success/10 py-3 text-sm font-semibold text-success">
          <CheckCircle2 className="mr-2 h-4 w-4" /> Order confirmed
        </p>
      ) : (
      <button
        name="action"
        value="confirm"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-espresso py-3 text-sm font-semibold text-white transition hover:bg-primary disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" /> Confirm Order
      </button>
      )}
      <button
        name="action"
        value="cancel"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-full border border-outline py-3 text-sm font-semibold text-espresso transition hover:border-critical hover:text-critical disabled:opacity-60"
      >
        <XCircle className="h-4 w-4" /> Cancel Order
      </button>
    </form>
  );
}
