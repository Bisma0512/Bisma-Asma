"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useChat } from "@ai-sdk/react";
import { Loader2, Send, Sparkles, X } from "lucide-react";

const SUGGESTIONS = [
  "Suggest a serum for glowing skin",
  "Best lipstick under Rs 2,000?",
  "Which fragrance is long-lasting?",
  "Track my order",
];

/** Renders [label](/path) links and **bold** from the assistant's markdown. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (link) {
          const href = link[2];
          return href.startsWith("/") ? (
            <Link key={i} href={href} className="font-semibold text-primary underline underline-offset-2">
              {link[1]}
            </Link>
          ) : (
            <span key={i} className="font-semibold">{link[1]}</span>
          );
        }
        const bold = part.match(/^\*\*([^*]+)\*\*$/);
        if (bold) return <strong key={i}>{bold[1]}</strong>;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export function AiAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error } = useChat();
  const listRef = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    sendMessage({ text: t });
    setInput("");
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close beauty assistant" : "Open beauty assistant"}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-espresso text-white shadow-xl transition hover:scale-105 hover:bg-primary"
      >
        {open ? <X className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
        {!open ? (
          <span className="absolute -top-1 -right-1 h-3.5 w-3.5 animate-ping rounded-full bg-primary-container" />
        ) : null}
      </button>

      {open ? (
        <section
          aria-label="Beauty assistant"
          className="chat-pop fixed bottom-24 right-4 z-50 flex h-[min(560px,calc(100vh-8rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-outline/50 bg-white shadow-2xl"
        >
          <header className="flex items-center gap-3 bg-espresso px-5 py-4 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-container text-espresso">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-lg leading-tight">Aura · AI Beauty Assistant</p>
              <p className="text-xs text-white/70">Products, shades, orders — ask anything</p>
            </div>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-low px-4 py-4 text-sm">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-espresso shadow-sm">
                  Hi! I&apos;m Aura 🌸 I can help you find the right skincare,
                  makeup, hair care or fragrance, and check on your order.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-outline bg-white px-3 py-1.5 text-xs text-espresso transition hover:border-primary hover:text-primary"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((m) => {
              const text = m.parts
                .map((p) => (p.type === "text" ? p.text : ""))
                .join("");
              const searching = m.parts.some(
                (p) => p.type.startsWith("tool-") && "state" in p && p.state !== "output-available"
              );
              if (!text && !searching) return null;
              return (
                <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex"}>
                  <p
                    className={`max-w-[85%] whitespace-pre-wrap px-4 py-2.5 shadow-sm ${
                      m.role === "user"
                        ? "rounded-2xl rounded-tr-sm bg-espresso text-white"
                        : "rounded-2xl rounded-tl-sm bg-white text-espresso"
                    }`}
                  >
                    {text ? <RichText text={text} /> : <span className="text-taupe">Looking that up…</span>}
                  </p>
                </div>
              );
            })}

            {status === "submitted" ? (
              <div className="flex items-center gap-2 text-xs text-taupe">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Aura is typing…
              </div>
            ) : null}
            {error ? (
              <p className="rounded-xl bg-critical/10 px-3 py-2 text-xs text-critical">
                Sorry, the assistant is unavailable right now. Please try again shortly.
              </p>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-outline/40 bg-white p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder="Ask about products or your order…"
              className="flex-1 rounded-full border border-outline bg-surface px-4 py-2.5 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-espresso text-white transition hover:bg-primary disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      ) : null}
    </>
  );
}
