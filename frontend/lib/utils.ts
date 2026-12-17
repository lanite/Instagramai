import { DIAL_CODES } from "./constants";
import type { Lead, Business } from "./types";

function escapeCSVCell(value: string | number | undefined): string {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

function downloadCSV(data: (string | number | undefined)[][], filename: string) {
  const csv = data.map((row) => row.map(escapeCSVCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportLeadsCSV(leads: Lead[], niche: string, location: string) {
  const headers = ["Username", "Instagram URL", "Business Name", "Bio", "WhatsApp", "WhatsApp Number", "Email", "Followers", "Score", "Pitch"];
  const rows = leads.map((l) => [
    `@${l.username}`, `https://instagram.com/${l.username}`, l.business_name,
    l.bio, l.whatsapp_found ? "Yes" : "No", l.whatsapp_number || "",
    l.email || "", l.followers || "", l.score || 0, l.pitch || "",
  ]);
  downloadCSV([headers, ...rows], `instalead-ig-${niche}-${location}`);
}

export function exportBusinessCSV(businesses: Business[], niche: string, location: string) {
  const headers = ["Name", "Phone", "Address", "Rating", "Reviews", "Category", "Website", "Website Status", "Score", "Pitch"];
  const rows = businesses.map((b) => [
    b.name, b.phone || "", b.address, b.rating || "", b.reviews || "",
    b.category || "", b.website || "", b.website_status, b.score, b.pitch || "",
  ]);
  downloadCSV([headers, ...rows], `instalead-gmb-${niche}-${location}`);
}

export function formatWhatsAppUrl(raw: string, country: string, prefillPitch?: string): string | null {
  let digits = raw.replace(/[^0-9]/g, "");
  if (!digits) return null;

  if (digits.startsWith("00") && digits.length > 10) {
    digits = digits.slice(2);
  }

  const [dialCode, usesTrunkZero, nationalLen] = DIAL_CODES[country] || ["234", true, 10];
  if (digits.startsWith(dialCode) && digits.length >= dialCode.length + nationalLen - 1) {
    // Already international
  } else if (usesTrunkZero && digits.startsWith("0") && digits.length === nationalLen + 1) {
    digits = `${dialCode}${digits.slice(1)}`;
  } else if (digits.length === nationalLen) {
    digits = `${dialCode}${digits}`;
  }

  const base = `https://wa.me/${digits}`;
  if (prefillPitch && prefillPitch.trim()) {
    return `${base}?text=${encodeURIComponent(prefillPitch.trim())}`;
  }
  return base;
}
