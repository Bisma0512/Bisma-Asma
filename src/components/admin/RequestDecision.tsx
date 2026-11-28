"use client";

import { useActionState } from "react";
import {
  approveRequest,
  rejectRequest,
  type AdminActionState,
} from "@/app/actions/admin-orders";

export function RequestDecision({ id }: { id: string }) {
  const [approveState, approve, approving] = useActionState<AdminActionState, FormData>(
    approveRequest,
    {}
  );
  const [rejectState, reject, rejecting] = useActionState<AdminActionState, FormData>(
    rejectRequest,
    {}
  );
  const error = approveState.error ?? rejectState.error;

  return (
    <form className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <input
        name="adminNote"
        placeholder="Note to customer (optional)"
        className="w-full rounded-xl border border-outline px-3 py-2 text-sm"
      />
      {error ? <p className="text-xs text-critical">{error}</p> : null}
      <div className="flex gap-2">
        <button
          formAction={approve}
          disabled={approving || rejecting}
          className="rounded-full bg-success px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {approving ? "Applying…" : "Approve & apply"}
        </button>
        <button
          formAction={reject}
          disabled={approving || rejecting}
          className="rounded-full border border-critical px-4 py-1.5 text-xs font-semibold text-critical disabled:opacity-60"
        >
          {rejecting ? "Rejecting…" : "Reject"}
        </button>
      </div>
    </form>
  );
}
