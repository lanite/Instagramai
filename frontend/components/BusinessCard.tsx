"use client";

import { useState } from "react";
import type { Business } from "../lib/types";
import { STATUS_CONFIG } from "../lib/constants";
import { ScoreBadge, CopyButton } from "./SharedUI";

interface BusinessCardProps {
  biz: Business;
  pitchLoading: boolean;
  onGeneratePitch: () => Promise<void>;
}

export function BusinessCard({ biz, pitchLoading, onGeneratePitch }: BusinessCardProps) {
  const [pitchOpen, setPitchOpen] = useState(false);
  const statusCfg = STATUS_CONFIG[biz.website_status] || STATUS_CONFIG.HEALTHY;
  const phoneUrl = biz.phone ? `tel:${biz.phone.replace(/[^0-9+]/g, "")}` : null;

  const handleGenerateClick = async () => {
    await onGeneratePitch();
    setPitchOpen(true);
  };

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl overflow-hidden hover:border-white/10 transition-all duration-200">
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <p className="text-sm font-mono text-white/80 truncate">{biz.name}</p>
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border flex-shrink-0 ${statusCfg.color}`}>
              {statusCfg.emoji} {statusCfg.label}
            </span>
            <ScoreBadge score={biz.score} />
          </div>
          <p className="text-white/50 text-xs font-mono truncate">{biz.category}</p>
        </div>
        {biz.rating && (
          <div className="flex-shrink-0 text-right">
            <p className="text-sm font-mono text-[#D4AF37]">★ {biz.rating}</p>
            {biz.reviews && <p className="text-[10px] font-mono text-white/25">{biz.reviews} reviews</p>}
          </div>
        )}
      </div>

      <div className="px-4 pb-3 space-y-1.5">
        {biz.address && (
          <p className="text-xs text-white/40 leading-relaxed flex items-start gap-1.5">
            <span className="flex-shrink-0">📍</span>
            <span>{biz.address}</span>
          </p>
        )}
        {biz.website && (
          <p className="text-xs leading-relaxed flex items-start gap-1.5">
            <span className="flex-shrink-0">🔗</span>
            <a
              href={biz.website.startsWith("http") ? biz.website : `https://${biz.website}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400/70 hover:text-blue-400 truncate transition-colors"
            >
              {biz.website}
            </a>
          </p>
        )}
      </div>

      {biz.phone && (
        <div className="px-4 pb-3">
          <span className="text-[10px] font-mono text-emerald-400/70 bg-emerald-500/5 border border-emerald-500/15 rounded px-2 py-1">
            📞 {biz.phone}
          </span>
        </div>
      )}

      <div className="px-4 pb-4 flex items-center gap-2 flex-wrap">
        {!biz.pitch ? (
          <button
            onClick={handleGenerateClick}
            disabled={pitchLoading}
            className="px-3 py-1.5 text-xs font-mono font-medium rounded border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-50 transition-all duration-200 flex items-center gap-1.5"
          >
            {pitchLoading ? "Writing..." : "✨ Write Pitch"}
          </button>
        ) : (
          <>
            <CopyButton pitch={biz.pitch} />
            <button
              onClick={() => setPitchOpen(!pitchOpen)}
              className="px-3 py-1.5 text-xs font-mono text-white/40 hover:text-white/70 border border-white/10 hover:border-white/20 rounded transition-all duration-200 flex items-center gap-1.5"
            >
              {pitchOpen ? "Hide Pitch" : "View Pitch"}
              <svg
                width="10"
                height="10"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={`transition-transform duration-200 ${pitchOpen ? "rotate-180" : ""}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </>
        )}

        {phoneUrl && (
          <a
            href={phoneUrl}
            className="px-3 py-1.5 text-xs font-mono font-medium rounded border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-all duration-200"
          >
            📞 Call
          </a>
        )}
      </div>

      {pitchOpen && biz.pitch && (
        <div className="px-4 py-4 bg-[#D4AF37]/[0.03] border-t border-[#D4AF37]/10">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-mono text-[#D4AF37]/60 uppercase tracking-widest">Generated Outreach Pitch</p>
            <button
              onClick={handleGenerateClick}
              disabled={pitchLoading}
              className="text-[10px] font-mono text-white/35 hover:text-[#D4AF37] transition-colors disabled:opacity-40"
            >
              {pitchLoading ? "Regenerating..." : "↻ Regenerate"}
            </button>
          </div>
          <p className="text-white/65 leading-relaxed" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "15px" }}>
            {biz.pitch}
          </p>
        </div>
      )}
    </div>
  );
}
