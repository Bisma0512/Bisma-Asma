"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

/** Floating ↑ / ↓ buttons to jump to the top or bottom of the page. */
export function ScrollButtons() {
  const [atTop, setAtTop] = useState(true);
  const [atBottom, setAtBottom] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setAtTop(y < 200);
      setAtBottom(max - y < 200);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const base =
    "flex h-11 w-11 items-center justify-center rounded-full border border-outline/60 bg-white/90 text-espresso shadow-lg backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:bg-espresso hover:text-white";

  return (
    <div className="fixed bottom-5 left-5 z-40 flex flex-col gap-2">
      <button
        type="button"
        aria-label="Scroll to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`${base} ${atTop ? "pointer-events-none translate-y-2 opacity-0" : "opacity-100"}`}
      >
        <ArrowUp className="h-5 w-5" />
      </button>
      <button
        type="button"
        aria-label="Scroll to bottom"
        onClick={() =>
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" })
        }
        className={`${base} ${atBottom ? "pointer-events-none -translate-y-2 opacity-0" : "opacity-100"}`}
      >
        <ArrowDown className="h-5 w-5" />
      </button>
    </div>
  );
}
