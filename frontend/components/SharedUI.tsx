"use client";

import { useState } from "react";

export function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70 ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
    : score >= 40 ? "text-[#D4AF37] bg-[#D4AF37]/10 border-[#D4AF37]/20"
    : "text-white/40 bg-white/5 border-white/10";
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono border ${color}`}>
      {score}pts
    </span>
  );
}

export function CopyButton({ pitch }: { pitch: string }) {
  const [state, setState] = useState<"idle" | "copied">("idle");
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(pitch);
    } catch {
      const t = document.createElement("textarea");
      t.value = pitch;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      document.body.removeChild(t);
    }
    setState("copied");
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      className={`relative px-3 py-1.5 text-xs font-mono font-medium rounded border transition-all duration-200 whitespace-nowrap overflow-hidden ${
        state === "copied"
          ? "border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/10"
          : "border-white/15 text-white/60 hover:border-[#D4AF37]/60 hover:text-[#D4AF37]"
      }`}
    >
      <span className={`flex items-center gap-1.5 transition-all duration-200 ${state === "copied" ? "opacity-0 translate-y-2" : "opacity-100"}`}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        Copy Pitch
      </span>
      <span className={`absolute inset-0 flex items-center justify-center gap-1.5 transition-all duration-200 ${state === "copied" ? "opacity-100" : "opacity-0 -translate-y-2"}`}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <polyline points="20 6 9 17 4 12" />
        </svg>
        Copied!
      </span>
    </button>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <div className="h-3 w-28 bg-white/[0.06] rounded animate-pulse" />
        <div className="h-4 w-16 bg-white/[0.04] rounded-full animate-pulse" />
      </div>
      <div className="h-3 w-40 bg-white/[0.05] rounded animate-pulse" />
      <div className="space-y-1.5">
        <div className="h-2.5 w-full bg-white/[0.04] rounded animate-pulse" />
        <div className="h-2.5 w-4/5 bg-white/[0.03] rounded animate-pulse" />
      </div>
      <div className="flex gap-2">
        <div className="h-7 w-24 bg-white/[0.05] rounded animate-pulse" />
        <div className="h-7 w-20 bg-white/[0.04] rounded animate-pulse" />
      </div>
    </div>
  );
}
