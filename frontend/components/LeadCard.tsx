"use client";

import { useState } from "react";
import type { Lead } from "../lib/types";
import { formatWhatsAppUrl } from "../lib/utils";
import { ScoreBadge, CopyButton } from "./SharedUI";

interface LeadCardProps {
  lead: Lead;
  country: string;
  pitchLoading: boolean;
  onGeneratePitch: () => Promise<void>;
}

export function LeadCard({ lead, country, pitchLoading, onGeneratePitch }: LeadCardProps) {
  const [pitchOpen, setPitchOpen] = useState(false);
  const instagramUrl = `https://instagram.com/${lead.username}`;
  const whatsappUrl = lead.whatsapp_number
    ? formatWhatsAppUrl(lead.whatsapp_number, country, lead.pitch || undefined)
    : null;

  const handleGenerateClick = async () => {
    await onGeneratePitch();
    setPitchOpen(true);
  };

  return (
    <div className="bg-[#121214] border border-white/[0.06] rounded-xl overflow-hidden hover:border-white/10 transition-all duration-200">
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-mono text-white/80 hover:text-[#D4AF37] transition-colors truncate"
            >
              @{lead.username}
            </a>
            {lead.whatsapp_found ? (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                WhatsApp
              </span>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono text-white/25 border border-white/10 flex-shrink-0">
                DM only
              </span>
            )}
            {lead.score !== undefined && <ScoreBadge score={lead.score} />}
          </div>
          <p className="text-white/70 truncate" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "15px" }}>
            {lead.business_name}
          </p>
        </div>
        {lead.followers && (
          <div className="flex-shrink-0 text-right">
            <p className="text-[10px] font-mono text-white/25">followers</p>
            <p className="text-sm font-mono text-[#D4AF37]">{lead.followers}</p>
          </div>
        )}
      </div>

      <div className="px-4 pb-3">
        <p className="text-xs text-white/40 leading-relaxed">{lead.bio || "No bio available"}</p>
      </div>

      {(lead.whatsapp_number || lead.email) && (
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          {lead.whatsapp_number && (
            <span className="text-[10px] font-mono text-emerald-400/70 bg-emerald-500/5 border border-emerald-500/15 rounded px-2 py-1">
              📱 +{lead.whatsapp_number}
            </span>
          )}
          {lead.email && (
            <span className="text-[10px] font-mono text-blue-400/70 bg-blue-500/5 border border-blue-500/15 rounded px-2 py-1">
              ✉️ {lead.email}
            </span>
          )}
        </div>
      )}

      <div className="px-4 pb-4 flex items-center gap-2 flex-wrap">
        {!lead.pitch ? (
          <button
            onClick={handleGenerateClick}
            disabled={pitchLoading}
            className="px-3 py-1.5 text-xs font-mono font-medium rounded border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-50 transition-all duration-200 flex items-center gap-1.5"
          >
            {pitchLoading ? "Writing..." : "✨ Write Pitch"}
          </button>
        ) : (
          <>
            <CopyButton pitch={lead.pitch} />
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

        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={lead.pitch ? "Opens WhatsApp with pitch pre-filled" : "Open WhatsApp chat"}
            className="px-3 py-1.5 text-xs font-mono font-medium rounded border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10 transition-all duration-200"
          >
            {lead.pitch ? "Send on WhatsApp" : "WhatsApp"}
          </a>
        )}
      </div>

      {pitchOpen && lead.pitch && (
        <div className="px-4 py-4 bg-[#D4AF37]/[0.03] border-t border-[#D4AF37]/10">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-mono text-[#D4AF37]/60 uppercase tracking-widest">Generated DM Pitch</p>
            <button
              onClick={handleGenerateClick}
              disabled={pitchLoading}
              className="text-[10px] font-mono text-white/35 hover:text-[#D4AF37] transition-colors disabled:opacity-40"
            >
              {pitchLoading ? "Regenerating..." : "↻ Regenerate"}
            </button>
          </div>
          <p className="text-white/65 leading-relaxed" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "15px" }}>
            {lead.pitch}
          </p>
        </div>
      )}
    </div>
  );
}
