"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pencil, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const iconBase =
  "inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2";

export function EditIconLink({ href, label = "Edit" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      title={label}
      aria-label={label}
      className={cn(iconBase, "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 focus:ring-sky-200")}
    >
      <Pencil className="h-4 w-4" />
    </Link>
  );
}

/** Trash icon that asks for confirmation, then submits a server action. */
export function DeleteIconButton({
  action,
  id,
  label = "Delete",
  confirmText = "Delete this item? This cannot be undone.",
  disabled,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  label?: string;
  confirmText?: string;
  disabled?: boolean;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        title={label}
        aria-label={label}
        disabled={disabled}
        className={cn(iconBase, "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 focus:ring-rose-200 disabled:pointer-events-none disabled:opacity-40")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </form>
  );
}

/**
 * A button (pencil by default) that opens a dialog. Any form inside closes
 * the dialog after it submits.
 */
export function ModalButton({
  title,
  children,
  trigger,
  icon: Icon = Pencil,
  wide,
  triggerClassName,
}: {
  title: string;
  children: React.ReactNode;
  trigger?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  wide?: boolean;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={title}
        aria-label={title}
        className={
          triggerClassName ??
          cn(iconBase, "border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 focus:ring-sky-200")
        }
      >
        {trigger ?? <Icon className="h-4 w-4" />}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === ref.current) setOpen(false);
        }}
        className={cn(
          "m-auto w-[calc(100vw-2rem)] rounded-3xl border border-outline/40 bg-white p-0 shadow-2xl backdrop:bg-espresso/40 backdrop:backdrop-blur-sm",
          wide ? "max-w-3xl" : "max-w-lg"
        )}
      >
        {open ? (
          <div className="chat-pop">
            <div className="flex items-center justify-between border-b border-outline/40 px-6 py-4">
              <h3 className="font-display text-xl text-espresso">{title}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-full p-1.5 text-taupe hover:bg-surface-low"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div
              className="max-h-[75vh] overflow-y-auto px-6 py-5"
              onSubmitCapture={(e) => {
                if ((e.target as HTMLElement).dataset.keepOpen === undefined) {
                  setTimeout(() => setOpen(false), 150);
                }
              }}
            >
              {children}
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
