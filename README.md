# InstaLead AI (v9.0)

Lead generation tool for web designers with two hunters in one app:

1. **Instagram Hunter**: finds Instagram businesses taking orders via DM or WhatsApp, scrapes profile details, normalizes international WhatsApp numbers, and scores leads.
2. **Google Business Hunter**: finds local businesses via Serper Places, audits their website health (`NO_WEBSITE`, `BROKEN`, `OUTDATED`, `HEALTHY`), and scores outreach priority.

## What's New in v9.0

- **On-Demand AI Pitches (`POST /api/pitch`)**: Leads return in seconds without waiting for 20 LLM calls. Generate pitches per card (or in batch with **Write All Pitches**), with WhatsApp links pre-filled with the pitch text.
- **Modern Gemini SDK**: Migrated from deprecated `google-generativeai` to `google-genai` (with Groq and static template fallbacks).
- **Multi-Country Phone Normalization**: Valid `wa.me/` links across all 10 supported countries.
- **Memory-Safe Rate Limiting**: Separate sliding-window buckets for `/api/hunt` and `/api/pitch` with automatic stale-IP pruning.
- **Modular Codebase**: Split into `backend/{main,models,services}.py` and `frontend/{app,components,lib}/`.

## Structure

```text
backend/
  main.py            FastAPI routes, CORS regex, memory-safe rate limiter
  models.py          Pydantic schemas
  services.py        Serper, ScraperAPI, website health, scoring, Gemini/Groq pitches
  requirements.txt   Updated with google-genai
frontend/
  app/page.tsx       Main UI orchestrator
  components/
    LeadCard.tsx     Instagram card with on-demand pitch + pre-filled WhatsApp link
    BusinessCard.tsx Google Business card with on-demand pitch + call link
    SharedUI.tsx     ScoreBadge, CopyButton, SkeletonCard
  lib/
    constants.ts     Countries, dial codes, niches, status configs
    types.ts         Shared TypeScript interfaces
    utils.ts         RFC-4180 CSV export + multi-country WhatsApp formatter
```

## Deploy

1. Copy the files from this upgrade package into your existing `instalead-ai` repo (preserving your existing `package.json`, `tsconfig.json`, `tailwind.config.ts`, `layout.tsx`, and `.env` files).
2. Push to GitHub — Render will install `google-genai` from `backend/requirements.txt` and Vercel will rebuild the Next.js frontend.
3. Verify `GET /` on Render returns `{"status": "InstaLead AI is running", "version": "9.0.0", ...}`.

---

# Deployment Guide

## Prerequisites
- A GitHub account
- A Render account (render.com) — free
- A Vercel account (vercel.com) — free
- A Serper.dev API key (2,500 free searches)
- A Google AI Studio Gemini API key (free tier)

## Step 1 — Deploy Backend to Render
1. Go to render.com — New → Web Service
2. Connect this GitHub repo
3. Set Root Directory: backend
4. Build Command: pip install -r requirements.txt
5. Start Command: uvicorn main:app --host 0.0.0.0 --port $PORT
6. Add environment variables:
   - SERPER_API_KEY = your key
   - GEMINI_API_KEY = your key
   - FRONTEND_URL = your Vercel URL (add after Step 2)
7. Click Create Web Service
8. Copy your Render URL when done

## Step 2 — Deploy Frontend to Vercel
1. Go to vercel.com — Add New → Project
2. Import this GitHub repo
3. Set Root Directory: frontend
4. Add environment variable:
   - NEXT_PUBLIC_API_URL = your Render URL from Step 1
5. Click Deploy
6. Copy your Vercel URL when done

## Step 3 — Update CORS
1. Go back to Render → Environment
2. Set FRONTEND_URL = your Vercel URL
3. Render will auto-redeploy

## Free Tier Limits
- Render: sleeps after 15 min inactivity, first request takes 30s to wake
- Vercel: 100GB bandwidth, unlimited deploys
- Serper: 2,500 searches/month
- Gemini: 15 requests/minute, 1M tokens/day
