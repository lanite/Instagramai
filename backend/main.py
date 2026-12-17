import os
import time
import asyncio
from collections import defaultdict
import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from models import HuntRequest, PitchRequest, PitchResponse, LeadResult, BusinessResult
from services import (
    COUNTRY_CODES,
    run_serper_query,
    run_serper_places,
    extract_instagram_username,
    derive_business_name,
    clean_bio,
    extract_whatsapp_number,
    extract_email,
    detect_whatsapp,
    score_lead,
    fetch_instagram_profile,
    check_website_status,
    score_business,
    generate_pitch_sync,
)

load_dotenv()

if not os.getenv("SERPER_API_KEY"):
    raise RuntimeError("SERPER_API_KEY is not set.")

app = FastAPI(title="InstaLead AI", version="9.0.0")

allowed_origins = ["http://localhost:3000"]
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    allowed_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class MemorySafeRateLimiter:
    """In-memory sliding-window rate limiter with automatic stale-IP eviction."""

    def __init__(self, max_requests: int, window_seconds: int = 60, max_tracked_ips: int = 2000):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_tracked_ips = max_tracked_ips
        self._store: dict[str, list[float]] = defaultdict(list)

    def _prune(self, now: float) -> None:
        stale_keys = [
            ip for ip, timestamps in self._store.items()
            if not timestamps or now - timestamps[-1] >= self.window_seconds
        ]
        for ip in stale_keys:
            del self._store[ip]

    def check(self, request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for")
        client_ip = (
            forwarded.split(",")[0].strip()
            if forwarded
            else (request.client.host if request.client else "unknown")
        )
        now = time.time()

        if len(self._store) > self.max_tracked_ips:
            self._prune(now)

        recent = [t for t in self._store[client_ip] if now - t < self.window_seconds]
        if len(recent) >= self.max_requests:
            raise HTTPException(
                status_code=429,
                detail="Rate limit reached. Please wait a minute before trying again.",
            )
        recent.append(now)
        self._store[client_ip] = recent


hunt_limiter = MemorySafeRateLimiter(
    max_requests=int(os.getenv("HUNT_RATE_LIMIT", "12")),
    window_seconds=int(os.getenv("RATE_LIMIT_WINDOW", "60")),
)
pitch_limiter = MemorySafeRateLimiter(
    max_requests=int(os.getenv("PITCH_RATE_LIMIT", "60")),
    window_seconds=int(os.getenv("RATE_LIMIT_WINDOW", "60")),
)


@app.get("/")
async def health_check():
    return {
        "status": "InstaLead AI is running",
        "version": "9.0.0",
        "providers": {
            "gemini": bool(os.getenv("GEMINI_API_KEY")),
            "groq": bool(os.getenv("GROQ_API_KEY")),
            "scraper_api": bool(os.getenv("SCRAPER_API_KEY")),
        },
    }


@app.post("/api/hunt", response_model=list[LeadResult])
async def hunt_leads(req: HuntRequest, request: Request):
    hunt_limiter.check(request)
    if not req.niche.strip():
        raise HTTPException(status_code=422, detail="Niche cannot be empty.")

    niche = req.niche.strip()
    city = req.city.strip()
    country = req.country.strip()
    state = req.state.strip()
    gl = COUNTRY_CODES.get(country, "us")
    location = city or state or country

    queries = [
        f'site:instagram.com "DM to order" "{location}" {niche}',
        f'site:instagram.com "WhatsApp to order" "{location}" {niche}',
        f'site:instagram.com "send a DM" "{location}" {niche}',
        f'site:instagram.com "DM us" "{location}" {niche}',
        f'site:instagram.com "order via WhatsApp" "{location}" {niche}',
        f'site:instagram.com "call or WhatsApp" "{location}" {niche}',
    ]

    async with httpx.AsyncClient(timeout=20.0) as client:
        serper_results = await asyncio.gather(*[run_serper_query(q, gl, client) for q in queries])

        seen = set()
        unique_results = []
        for batch in serper_results:
            for result in batch:
                url = result.get("link", "")
                if "instagram.com" not in url:
                    continue
                username = extract_instagram_username(url)
                if username == "unknown" or username in seen:
                    continue
                seen.add(username)
                unique_results.append(result)

        if not unique_results:
            return []

        unique_results = unique_results[:20]
        profile_data = await asyncio.gather(*[
            fetch_instagram_profile(extract_instagram_username(r.get("link", "")), country, client)
            for r in unique_results
        ])

        leads = []
        for result, profile in zip(unique_results, profile_data):
            url = result.get("link", "")
            title = result.get("title", "")
            snippet = result.get("snippet", "")
            username = extract_instagram_username(url)
            business_name = derive_business_name(username, title)
            bio = (profile.get("bio") or clean_bio(snippet))[:200]
            whatsapp_number = profile.get("whatsapp_number") or extract_whatsapp_number(snippet, country)
            email = profile.get("email") or extract_email(snippet)
            followers = profile.get("followers", "")
            whatsapp_found = bool(whatsapp_number) or detect_whatsapp(snippet + " " + title)
            lead_score = score_lead(whatsapp_number, email, followers, bio, username, whatsapp_found)

            leads.append(LeadResult(
                username=username,
                business_name=business_name,
                bio=bio,
                whatsapp_found=whatsapp_found,
                whatsapp_number=whatsapp_number,
                email=email,
                followers=followers,
                pitch="",
                score=lead_score,
            ))

        leads.sort(key=lambda x: x.score, reverse=True)
        return leads


@app.post("/api/business-hunt", response_model=list[BusinessResult])
async def hunt_businesses(req: HuntRequest, request: Request):
    hunt_limiter.check(request)
    if not req.niche.strip():
        raise HTTPException(status_code=422, detail="Niche cannot be empty.")

    niche = req.niche.strip()
    city = req.city.strip()
    country = req.country.strip()
    state = req.state.strip()
    gl = COUNTRY_CODES.get(country, "us")
    location = city or state or country

    queries = [
        f"{niche} in {location}",
        f"{niche} near {location}",
        f"best {niche} {location}",
    ]

    async with httpx.AsyncClient(timeout=20.0) as client:
        places_results = await asyncio.gather(*[run_serper_places(q, gl, client) for q in queries])

        seen = set()
        unique_places = []
        for batch in places_results:
            for place in batch:
                name = place.get("title", "")
                if not name or name in seen:
                    continue
                seen.add(name)
                unique_places.append(place)

        if not unique_places:
            return []

        unique_places = unique_places[:20]

        website_statuses = await asyncio.gather(*[
            check_website_status(place.get("website", ""), client)
            for place in unique_places
        ])

        businesses = []
        for place, website_status in zip(unique_places, website_statuses):
            name = place.get("title", "")
            phone = place.get("phoneNumber", "") or place.get("phone", "")
            address = place.get("address", "")
            rating = str(place.get("rating", "")) if place.get("rating") else ""
            reviews = str(place.get("ratingCount", "")) if place.get("ratingCount") else ""
            category = place.get("category", "") or place.get("type", "")
            website = place.get("website", "")
            biz_score = score_business(website_status, phone, reviews)

            businesses.append(BusinessResult(
                name=name,
                phone=phone,
                address=address,
                rating=rating,
                reviews=reviews,
                category=category,
                website=website,
                website_status=website_status,
                pitch="",
                score=biz_score,
            ))

        businesses.sort(key=lambda x: x.score, reverse=True)
        return businesses


@app.post("/api/pitch", response_model=PitchResponse)
async def create_pitch(req: PitchRequest, request: Request):
    pitch_limiter.check(request)
    pitch_text, provider = await asyncio.to_thread(
        generate_pitch_sync,
        req.mode,
        req.niche,
        req.location,
        req.country,
        req.username,
        req.business_name,
        req.name,
        req.category,
        req.address,
        req.website_status,
        req.sender_name,
        req.portfolio_url,
    )
    return PitchResponse(pitch=pitch_text, provider=provider)
