import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const ORDER_STATUS_STYLE: Record<string, string> = {
  PLACED: "bg-champagne text-primary",
  CONFIRMED: "bg-success/15 text-success",
  PACKED: "bg-primary/10 text-primary",
  SHIPPED: "bg-primary/10 text-primary",
  DELIVERED: "bg-success/15 text-success",
  CANCELLED: "bg-critical/10 text-critical",
};

const REQUEST_STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-warning/15 text-warning",
  APPROVED: "bg-success/15 text-success",
  REJECTED: "bg-critical/10 text-critical",
};

export function StatusBadge({
  status,
  kind = "order",
  className,
}: {
  status: string;
  kind?: "order" | "request";
  className?: string;
}) {
  const style =
    (kind === "order" ? ORDER_STATUS_STYLE : REQUEST_STATUS_STYLE)[status] ??
    "bg-surface-container text-taupe";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
        style,
        className
      )}
    >
      {status}
    </span>
  );
}

const ACTOR_LABEL: Record<string, string> = {
  CUSTOMER: "You",
  ADMIN: "B&A team",
  SYSTEM: "System",
  WHATSAPP: "WhatsApp",
};

export function OrderTimeline({
  events,
  audience = "customer",
}: {
  events: { id: string; actor: string; message: string; createdAt: Date }[];
  audience?: "customer" | "admin";
}) {
  if (events.length === 0) {
    return <p className="text-sm text-taupe">No changes recorded yet.</p>;
  }
  return (
    <ol className="relative space-y-4 border-l border-outline/60 pl-5">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
          <p className="text-sm text-espresso">{e.message}</p>
          <p className="mt-0.5 text-xs text-taupe">
            {audience === "admin" ? e.actor : (ACTOR_LABEL[e.actor] ?? e.actor)} ·{" "}
            {e.createdAt.toLocaleString("en-PK", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function WhatsAppBadge({
  status,
  channel,
  response,
}: {
  status: string | null;
  channel: string | null;
  response: string | null;
}) {
  if (channel && response) {
    const confirmed = response === "CONFIRMED";
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${
          confirmed ? "bg-success/15 text-success" : "bg-critical/10 text-critical"
        }`}
      >
        <MessageCircle className="h-3 w-3" />
        Customer {confirmed ? "confirmed" : "cancelled"}
        {channel === "WHATSAPP" ? " · WhatsApp" : " · web"}
      </span>
    );
  }
  const label =
    status === "SENT"
      ? "WhatsApp sent · awaiting reply"
      : status === "FAILED"
        ? "WhatsApp failed"
        : status === "SANDBOX"
          ? "WhatsApp sandbox · awaiting reply"
        : status === "SKIPPED"
          ? "WhatsApp not configured"
          : "WhatsApp pending";
  const tone =
    status === "FAILED" ? "bg-critical/10 text-critical" : "bg-surface-container text-taupe";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${tone}`}>
      <MessageCircle className="h-3 w-3" />
      {label}
    </span>
  );
}

