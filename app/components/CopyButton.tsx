"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  ariaLabel?: string;
  className?: string;
}

function legacyCopy(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const field = Object.assign(document.createElement("textarea"), {
    value: text,
  });
  field.setAttribute("readonly", "");
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(field);
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

export function CopyButton({
  text,
  label = "Copy",
  ariaLabel,
  className = "",
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [announcement, setAnnouncement] = useState("");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnnouncementRef = useRef("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    if (!text) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = legacyCopy(text);
    }

    const baseMsg = ok ? "Copied" : "Copy failed";
    const nextMsg =
      lastAnnouncementRef.current === baseMsg ? `${baseMsg}\u00A0` : baseMsg;
    lastAnnouncementRef.current = nextMsg;

    setStatus(ok ? "copied" : "failed");
    setAnnouncement("");
    requestAnimationFrame(() => {
      setAnnouncement(nextMsg);
    });

    timerRef.current = setTimeout(() => {
      setStatus("idle");
      setAnnouncement("");
    }, 2000);
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        data-copied={status === "copied" ? "" : undefined}
        data-failed={status === "failed" ? "" : undefined}
        className={`inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
          status === "copied"
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : status === "failed"
              ? "border-rose-300 bg-rose-50 text-rose-700"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        } ${className}`}
      >
        {status === "copied" ? (
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : status === "failed" ? (
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
        <span>
          {status === "copied"
            ? "Copied"
            : status === "failed"
              ? "Copy failed"
              : label}
        </span>
      </button>
      <output
        className="visually-hidden"
      >
        {announcement}
      </output>
    </span>
  );
}
