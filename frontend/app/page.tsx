"use client";

import { useState, useRef, useEffect } from "react";
import { API_URL, COUNTRIES, NICHE_SUGGESTIONS } from "../lib/constants";
import type { HuntMode, IgFilter, BizFilter, Lead, Business } from "../lib/types";
import { exportLeadsCSV, exportBusinessCSV } from "../lib/utils";
import { LeadCard } from "../components/LeadCard";
import { BusinessCard } from "../components/BusinessCard";
import { SkeletonCard } from "../components/SharedUI";

export default function Home() {
  const [mode, setMode] = useState<HuntMode>("instagram");
  const [niche, setNiche] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [stateRegion, setStateRegion] = useState("");
  const [city, setCity] = useState("");
  const [senderName, setSenderName] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [igFilter, setIgFilter] = useState<IgFilter>("all");
  const [bizFilter, setBizFilter] = useState<BizFilter>("all");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(false);
  const [pitchLoadingIds, setPitchLoadingIds] = useState<Record<string, boolean>>({});
  const [batchPitching, setBatchPitching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedName = localStorage.getItem("instalead_sender_name");
    const savedPortfolio = localStorage.getItem("instalead_portfolio_url");
    if (savedName) setSenderName(savedName);
    if (savedPortfolio) setPortfolioUrl(savedPortfolio);
  }, []);

  const handleSenderNameChange = (val: string) => {
    setSenderName(val);
    localStorage.setItem("instalead_sender_name", val);
  };

  const handlePortfolioChange = (val: string) => {
    setPortfolioUrl(val);
    localStorage.setItem("instalead_portfolio_url", val);
  };

  const activeLocation = city.trim() || stateRegion || country;

  const handleHunt = async () => {
    if (!niche.trim()) return;
    setLoading(true);
    setError(null);
    setLeads([]);
    setBusinesses([]);
    setIgFilter("all");
    setBizFilter("all");
    setHasSearched(true);
    setSidebarOpen(false);

    const endpoint = mode === "instagram" ? "/api/hunt" : "/api/business-hunt";

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          niche: niche.trim(),
          city: activeLocation,
          country,
          state: stateRegion || "",
        }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: "Unknown server error" }));
        throw new Error(errorData.detail || `Server error: ${response.status}`);
      }
      const data = await response.json();
      if (mode === "instagram") {
        setLeads(data as Lead[]);
      } else {
        setBusinesses(data as Business[]);
      }
      setTimeout(() => { resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); }, 100);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const generateLeadPitch = async (lead: Lead) => {
    const key = `ig:${lead.username}`;
    setPitchLoadingIds((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch(`${API_URL}/api/pitch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "instagram",
          niche: niche.trim(),
          location: activeLocation,
          country,
          username: lead.username,
          business_name: lead.business_name,
          sender_name: senderName.trim(),
          portfolio_url: portfolioUrl.trim(),
        }),
      });
      if (!res.ok) throw new Error("Pitch generation failed");
      const data = await res.json();
      setLeads((prev) => prev.map((l) => (l.username === lead.username ? { ...l, pitch: data.pitch } : l)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not generate pitch.");
    } finally {
      setPitchLoadingIds((prev) => ({ ...prev, [key]: false }));
    }
  };

  const generateBusinessPitch = async (biz: Business) => {
    const key = `biz:${biz.name}`;
    setPitchLoadingIds((prev) => ({ ...prev, [key]: true }));
    try {
      const res = await fetch(`${API_URL}/api/pitch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "business",
          niche: niche.trim(),
          location: activeLocation,
          country,
          name: biz.name,
          category: biz.category,
          address: biz.address,
          website_status: biz.website_status,
          sender_name: senderName.trim(),
          portfolio_url: portfolioUrl.trim(),
        }),
      });
      if (!res.ok) throw new Error("Pitch generation failed");
      const data = await res.json();
      setBusinesses((prev) => prev.map((b) => (b.name === biz.name ? { ...b, pitch: data.pitch } : b)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not generate pitch.");
    } finally {
      setPitchLoadingIds((prev) => ({ ...prev, [key]: false }));
    }
  };

  const filteredLeads = leads.filter((l) => {
    if (igFilter === "whatsapp") return l.whatsapp_found || Boolean(l.whatsapp_number);
    if (igFilter === "email") return Boolean(l.email);
    if (igFilter === "high_score") return (l.score ?? 0) >= 70;
    return true;
  });

  const filteredBusinesses = businesses.filter((b) => {
    if (bizFilter === "NO_WEBSITE") return b.website_status === "NO_WEBSITE";
    if (bizFilter === "BROKEN") return b.website_status === "BROKEN";
    if (bizFilter === "OUTDATED") return b.website_status === "OUTDATED";
    if (bizFilter === "phone") return Boolean(b.phone);
    return true;
  });

  const handleBatchPitchVisible = async () => {
    setBatchPitching(true);
    try {
      if (mode === "instagram") {
        const missing = filteredLeads.filter((l) => !l.pitch);
        for (let i = 0; i < missing.length; i += 4) {
          await Promise.all(missing.slice(i, i + 4).map((l) => generateLeadPitch(l)));
        }
      } else {
        const missing = filteredBusinesses.filter((b) => !b.pitch);
        for (let i = 0; i < missing.length; i += 4) {
          await Promise.all(missing.slice(i, i + 4).map((b) => generateBusinessPitch(b)));
        }
      }
    } finally {
      setBatchPitching(false);
    }
  };

  const resultCount = mode === "instagram" ? leads.length : businesses.length;
  const visibleCount = mode === "instagram" ? filteredLeads.length : filteredBusinesses.length;
  const unpitchedVisibleCount =
    mode === "instagram"
      ? filteredLeads.filter((l) => !l.pitch).length
      : filteredBusinesses.filter((b) => !b.pitch).length;
  const hotLeadCount =
    mode === "business"
      ? businesses.filter((b) => b.website_status === "NO_WEBSITE" || b.website_status === "BROKEN").length
      : 0;

  return (
    <div className="min-h-screen bg-[#0B0B0C] flex flex-col">
      {/* Mobile top bar */}
      <div className="lg:hidden h-14 border-b border-white/[0.06] flex items-center justify-between px-4 flex-shrink-0 bg-[#0E0E10]">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
            </svg>
          </div>
          <p className="text-white font-medium" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "16px" }}>InstaLead AI</p>
        </div>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-white/60 hover:text-white transition-colors p-2">
          {sidebarOpen ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          )}
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <aside className={`fixed lg:relative inset-y-0 left-0 z-50 w-[300px] flex-shrink-0 border-r border-white/[0.06] bg-[#0E0E10] flex flex-col transition-transform duration-300 ease-in-out ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"} top-14 lg:top-0`}>
          <div className="hidden lg:block px-7 pt-8 pb-6 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center flex-shrink-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="2">
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
              </div>
              <div>
                <p className="text-white font-medium leading-none" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "18px" }}>InstaLead AI</p>
                <p className="text-white/30 text-[10px] font-mono mt-0.5">LEAD HUNTER v9.0</p>
              </div>
            </div>
          </div>

          {/* MODE TABS */}
          <div className="px-6 pt-5 pb-2">
            <div className="flex bg-[#0B0B0C] rounded-lg p-1 border border-white/[0.06]">
              <button
                onClick={() => { setMode("instagram"); setHasSearched(false); setLeads([]); setBusinesses([]); setError(null); setIgFilter("all"); }}
                className={`flex-1 py-2 text-[11px] font-mono rounded-md transition-all duration-200 ${
                  mode === "instagram" ? "bg-[#D4AF37] text-[#0B0B0C] font-medium" : "text-white/40 hover:text-white/60"
                }`}
              >
                📸 Instagram
              </button>
              <button
                onClick={() => { setMode("business"); setHasSearched(false); setLeads([]); setBusinesses([]); setError(null); setBizFilter("all"); }}
                className={`flex-1 py-2 text-[11px] font-mono rounded-md transition-all duration-200 ${
                  mode === "business" ? "bg-[#D4AF37] text-[#0B0B0C] font-medium" : "text-white/40 hover:text-white/60"
                }`}
              >
                🏢 Google Biz
              </button>
            </div>
            <p className="text-[10px] font-mono text-white/20 mt-2 leading-relaxed">
              {mode === "instagram"
                ? "Find Instagram businesses taking orders via DM/WhatsApp"
                : "Find local businesses with no website, broken sites, or redesign potential"}
            </p>
          </div>

          <div className="flex-1 px-6 py-4 space-y-5 overflow-y-auto">
            <div>
              <label className="block text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">Business Niche</label>
              <input
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleHunt()}
                placeholder="e.g. restaurant"
                className="w-full bg-[#121214] border border-white/10 rounded px-3.5 py-2.5 text-sm text-white/80 placeholder-white/20 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {NICHE_SUGGESTIONS.slice(0, 6).map((s) => (
                  <button
                    key={s}
                    onClick={() => setNiche(s)}
                    className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-all duration-150 ${
                      niche === s ? "border-[#D4AF37]/50 text-[#D4AF37]" : "border-white/10 text-white/35 hover:border-white/25"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">Country</label>
              <select
                value={country}
                onChange={(e) => { setCountry(e.target.value); setStateRegion(""); setCity(""); }}
                className="w-full bg-[#121214] border border-white/10 rounded px-3.5 py-2.5 text-sm text-white/80 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200 appearance-none"
              >
                {Object.keys(COUNTRIES).map((c) => <option key={c} value={c} className="bg-[#121214]">{c}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">State / Region</label>
              <select
                value={stateRegion}
                onChange={(e) => { setStateRegion(e.target.value); setCity(""); }}
                className="w-full bg-[#121214] border border-white/10 rounded px-3.5 py-2.5 text-sm text-white/80 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200 appearance-none"
              >
                <option value="">All states...</option>
                {(COUNTRIES[country] || []).map((s) => <option key={s} value={s} className="bg-[#121214]">{s}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-white/40 uppercase tracking-widest mb-2">City (optional)</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleHunt()}
                placeholder="e.g. Lekki, Ikeja..."
                className="w-full bg-[#121214] border border-white/10 rounded px-3.5 py-2.5 text-sm text-white/80 placeholder-white/20 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200"
              />
            </div>

            {/* Pitch Signature */}
            <div className="pt-2 border-t border-white/[0.06] space-y-3">
              <p className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Pitch Signature (optional)</p>
              <input
                type="text"
                value={senderName}
                onChange={(e) => handleSenderNameChange(e.target.value)}
                placeholder="Your name"
                className="w-full bg-[#121214] border border-white/10 rounded px-3 py-2 text-xs text-white/80 placeholder-white/20 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200"
              />
              <input
                type="text"
                value={portfolioUrl}
                onChange={(e) => handlePortfolioChange(e.target.value)}
                placeholder="Portfolio URL (e.g. yoursite.com)"
                className="w-full bg-[#121214] border border-white/10 rounded px-3 py-2 text-xs text-white/80 placeholder-white/20 font-mono focus:outline-none focus:border-[#D4AF37]/50 transition-all duration-200"
              />
            </div>

            <div className="pt-1 space-y-2">
              <button
                onClick={handleHunt}
                disabled={loading || !niche.trim()}
                className={`w-full py-3 px-4 rounded text-sm font-mono font-medium tracking-wider uppercase transition-all duration-200 ${
                  loading || !niche.trim()
                    ? "bg-white/5 text-white/25 border border-white/10 cursor-not-allowed"
                    : "bg-[#D4AF37] text-[#0B0B0C] hover:bg-[#e0bc3f] active:scale-[0.98] shadow-[0_0_30px_rgba(212,175,55,0.2)]"
                }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M21 12a9 9 0 11-6.219-8.56" />
                    </svg>
                    Hunting...
                  </span>
                ) : mode === "instagram" ? "⚡ Hunt Instagram" : "⚡ Hunt Businesses"}
              </button>

              {visibleCount > 0 && !loading && (
                <button
                  onClick={() =>
                    mode === "instagram"
                      ? exportLeadsCSV(filteredLeads, niche, activeLocation)
                      : exportBusinessCSV(filteredBusinesses, niche, activeLocation)
                  }
                  className="w-full py-2.5 px-4 rounded text-xs font-mono font-medium border border-[#D4AF37]/30 text-[#D4AF37]/70 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-all duration-200 flex items-center justify-center gap-2"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export CSV ({visibleCount})
                </button>
              )}

              {loading && (
                <p className="text-center text-[10px] font-mono text-white/25 leading-relaxed">
                  {mode === "instagram" ? "Searching + scraping profiles" : "Finding businesses + checking websites"}<br />3–8 seconds...
                </p>
              )}
            </div>
          </div>

          {/* Stats */}
          {hasSearched && !loading && resultCount > 0 && (
            <div className="px-6 py-4 border-t border-white/[0.06]">
              {mode === "instagram" ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">Leads</p>
                    <p className="text-base font-medium text-[#D4AF37]" style={{ fontFamily: "var(--font-cormorant), serif" }}>{leads.length}</p>
                  </div>
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">WhatsApp</p>
                    <p className="text-base font-medium text-emerald-400" style={{ fontFamily: "var(--font-cormorant), serif" }}>{leads.filter((l) => l.whatsapp_found).length}</p>
                  </div>
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">Emails</p>
                    <p className="text-base font-medium text-blue-400" style={{ fontFamily: "var(--font-cormorant), serif" }}>{leads.filter((l) => l.email).length}</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">Found</p>
                    <p className="text-base font-medium text-[#D4AF37]" style={{ fontFamily: "var(--font-cormorant), serif" }}>{businesses.length}</p>
                  </div>
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">Hot 🔥</p>
                    <p className="text-base font-medium text-red-400" style={{ fontFamily: "var(--font-cormorant), serif" }}>{hotLeadCount}</p>
                  </div>
                  <div className="bg-[#121214] rounded px-2 py-2">
                    <p className="text-[9px] font-mono text-white/30 mb-0.5">Phones</p>
                    <p className="text-base font-medium text-emerald-400" style={{ fontFamily: "var(--font-cormorant), serif" }}>{businesses.filter((b) => b.phone).length}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="px-6 pb-5">
            <p className="text-[10px] font-mono text-white/20 leading-relaxed">
              Pitches generate on-demand so results load fast and save API credits.
            </p>
          </div>
        </aside>

        {sidebarOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden top-14" onClick={() => setSidebarOpen(false)} />}

        <main className="flex-1 flex flex-col overflow-hidden">
          <div className="hidden lg:flex h-14 border-b border-white/[0.06] items-center justify-between px-8 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shadow-[0_0_6px_rgba(212,175,55,0.8)]" />
              <span className="text-[11px] font-mono text-white/35 uppercase tracking-widest">
                {mode === "instagram" ? "Instagram Leads" : "Business Leads"}
              </span>
              {hasSearched && !loading && (
                <span className="text-[11px] font-mono text-white/20">— {niche} · {activeLocation}</span>
              )}
            </div>
            {resultCount > 0 && (
              <span className="text-[10px] font-mono text-white/25">
                {visibleCount === resultCount ? `${resultCount} result${resultCount !== 1 ? "s" : ""}` : `${visibleCount} of ${resultCount} shown`}
              </span>
            )}
          </div>

          <div ref={resultsRef} className="flex-1 overflow-y-auto p-4 lg:p-6">
            {!hasSearched && !loading && (
              <div className="flex flex-col items-center justify-center min-h-[400px] text-center px-4">
                <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/8 border border-[#D4AF37]/15 flex items-center justify-center mb-5">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" strokeWidth="1.5" opacity="0.7">
                    <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
                <h2 className="text-white/70 mb-2" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "22px", fontWeight: 300 }}>
                  {mode === "instagram" ? "Instagram leads will appear here" : "Business leads will appear here"}
                </h2>
                <p className="text-white/25 text-xs font-mono max-w-xs leading-relaxed mb-8">
                  {mode === "instagram"
                    ? "Find Instagram businesses taking orders manually via DM or WhatsApp."
                    : "Find local businesses with no website, broken sites, or redesign potential."}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg w-full">
                  {(mode === "instagram" ? [
                    { icon: "📸", label: "Instagram", desc: "DM-based businesses" },
                    { icon: "⚡", label: "Instant Load", desc: "On-demand AI pitches" },
                    { icon: "⭐", label: "Lead Scoring", desc: "Ranked by quality" },
                  ] : [
                    { icon: "🔥", label: "No Website", desc: "Hottest leads first" },
                    { icon: "⚠️", label: "Broken Sites", desc: "Detected automatically" },
                    { icon: "📞", label: "Direct Phones", desc: "Call them instantly" },
                  ]).map((item) => (
                    <div key={item.label} className="bg-[#121214] border border-white/[0.06] rounded-lg p-4 text-left">
                      <div className="text-xl mb-2">{item.icon}</div>
                      <p className="text-[11px] font-mono text-white/50 mb-1">{item.label}</p>
                      <p className="text-[10px] text-white/25 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && !loading && (
              <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4 max-w-2xl mb-4">
                <p className="text-sm text-red-300/70 font-mono leading-relaxed">{error}</p>
              </div>
            )}

            {loading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 9 }).map((_, i) => <SkeletonCard key={i} />)}
                <div className="col-span-full flex items-center justify-center gap-2 py-2">
                  <div className="w-1 h-1 rounded-full bg-[#D4AF37]/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <div className="w-1 h-1 rounded-full bg-[#D4AF37]/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <div className="w-1 h-1 rounded-full bg-[#D4AF37]/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                  <span className="text-[10px] font-mono text-white/25 ml-1">
                    {mode === "instagram" ? "Searching + scraping profiles..." : "Finding businesses + checking websites..."}
                  </span>
                </div>
              </div>
            )}

            {/* Quick Filter Pills + Batch Pitch Action */}
            {!loading && resultCount > 0 && (
              <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                <div className="flex items-center gap-2 flex-wrap">
                  {mode === "instagram" ? (
                    ([
                      { id: "all", label: `All (${leads.length})` },
                      { id: "whatsapp", label: `WhatsApp (${leads.filter((l) => l.whatsapp_found || l.whatsapp_number).length})` },
                      { id: "email", label: `Has Email (${leads.filter((l) => l.email).length})` },
                      { id: "high_score", label: `70+ Score (${leads.filter((l) => (l.score ?? 0) >= 70).length})` },
                    ] as { id: IgFilter; label: string }[]).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setIgFilter(f.id)}
                        className={`px-3 py-1.5 text-[11px] font-mono rounded-full border transition-all duration-150 ${
                          igFilter === f.id
                            ? "bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]"
                            : "border-white/10 text-white/40 hover:border-white/25 hover:text-white/60"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))
                  ) : (
                    ([
                      { id: "all", label: `All (${businesses.length})` },
                      { id: "NO_WEBSITE", label: `🔥 No Website (${businesses.filter((b) => b.website_status === "NO_WEBSITE").length})` },
                      { id: "BROKEN", label: `⚠️ Broken (${businesses.filter((b) => b.website_status === "BROKEN").length})` },
                      { id: "OUTDATED", label: `🕰️ Outdated (${businesses.filter((b) => b.website_status === "OUTDATED").length})` },
                      { id: "phone", label: `📞 Has Phone (${businesses.filter((b) => b.phone).length})` },
                    ] as { id: BizFilter; label: string }[]).map((f) => (
                      <button
                        key={f.id}
                        onClick={() => setBizFilter(f.id)}
                        className={`px-3 py-1.5 text-[11px] font-mono rounded-full border transition-all duration-150 ${
                          bizFilter === f.id
                            ? "bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]"
                            : "border-white/10 text-white/40 hover:border-white/25 hover:text-white/60"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))
                  )}
                </div>

                {unpitchedVisibleCount > 0 && (
                  <button
                    onClick={handleBatchPitchVisible}
                    disabled={batchPitching}
                    className="px-3 py-1.5 text-[11px] font-mono rounded-full border border-[#D4AF37]/40 text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-50 transition-all duration-150"
                  >
                    {batchPitching ? "Writing pitches..." : `✨ Write All Pitches (${unpitchedVisibleCount})`}
                  </button>
                )}
              </div>
            )}

            {!loading && mode === "instagram" && filteredLeads.length > 0 && (
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredLeads.map((lead, i) => (
                    <LeadCard
                      key={`${lead.username}-${i}`}
                      lead={lead}
                      country={country}
                      pitchLoading={Boolean(pitchLoadingIds[`ig:${lead.username}`])}
                      onGeneratePitch={() => generateLeadPitch(lead)}
                    />
                  ))}
                </div>
                <p className="text-[10px] font-mono text-white/20 text-center mt-6">{filteredLeads.length} leads — {niche}</p>
              </div>
            )}

            {!loading && mode === "business" && filteredBusinesses.length > 0 && (
              <div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {filteredBusinesses.map((biz, i) => (
                    <BusinessCard
                      key={`${biz.name}-${i}`}
                      biz={biz}
                      pitchLoading={Boolean(pitchLoadingIds[`biz:${biz.name}`])}
                      onGeneratePitch={() => generateBusinessPitch(biz)}
                    />
                  ))}
                </div>
                <p className="text-[10px] font-mono text-white/20 text-center mt-6">{filteredBusinesses.length} businesses — {niche}</p>
              </div>
            )}

            {!loading && hasSearched && visibleCount === 0 && !error && (
              <div className="flex flex-col items-center justify-center min-h-[300px] text-center px-4">
                <p className="text-white/50 mb-2" style={{ fontFamily: "var(--font-cormorant), serif", fontSize: "20px" }}>No results match</p>
                <p className="text-white/25 text-xs font-mono max-w-xs leading-relaxed">
                  {resultCount > 0 ? "Try switching the filter above." : "Try a broader niche or different location."}
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
