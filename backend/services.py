import os
import re
import httpx
from bs4 import BeautifulSoup

try:
    from google import genai
    from google.genai import types as genai_types
except ImportError:
    genai = None
    genai_types = None

try:
    from groq import Groq
except ImportError:
    Groq = None

COUNTRY_CODES = {
    "Nigeria": "ng",
    "Ghana": "gh",
    "Kenya": "ke",
    "South Africa": "za",
    "United States": "us",
    "United Kingdom": "gb",
    "Canada": "ca",
    "Australia": "au",
    "India": "in",
    "UAE": "ae",
}

DIAL_CODES = {
    "Nigeria": ("234", True, 10),
    "Ghana": ("233", True, 9),
    "Kenya": ("254", True, 9),
    "South Africa": ("27", True, 9),
    "United States": ("1", False, 10),
    "United Kingdom": ("44", True, 10),
    "Canada": ("1", False, 10),
    "Australia": ("61", True, 9),
    "India": ("91", True, 10),
    "UAE": ("971", True, 9),
}

INSTAGRAM_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Connection": "keep-alive",
    "Upgrade-Insecure-Requests": "1",
}


def get_gemini_client():
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key and genai is not None:
        return genai.Client(api_key=api_key)
    return None


def get_groq_client():
    api_key = os.getenv("GROQ_API_KEY")
    if api_key and Groq is not None:
        return Groq(api_key=api_key)
    return None


# ==================== EXTRACTION & NORMALIZATION ====================

def extract_email(text: str) -> str:
    match = re.search(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}", text)
    return match.group(0) if match else ""


def normalize_whatsapp_number(raw: str, country: str = "Nigeria") -> str:
    """Normalize local or international phone strings into E.164 digits (without '+') for wa.me links."""
    digits = re.sub(r"[^0-9]", "", raw or "")
    if not digits:
        return ""

    # Strip international 00 prefix if present
    if digits.startswith("00") and len(digits) > 10:
        digits = digits[2:]

    dial_code, uses_trunk_zero, national_len = DIAL_CODES.get(country, ("234", True, 10))

    # Already prefixed with country dial code
    if digits.startswith(dial_code) and len(digits) >= len(dial_code) + national_len - 1:
        return digits

    # Trunk zero format (e.g. 08012345678 in NG, 07700900123 in UK, 0241234567 in GH)
    if uses_trunk_zero and digits.startswith("0") and len(digits) == national_len + 1:
        return dial_code + digits[1:]

    # Local number without trunk zero (e.g. 10-digit US/CA/IN numbers)
    if len(digits) == national_len:
        return dial_code + digits

    # Return as-is if it looks like a valid international number from another country
    if 10 <= len(digits) <= 15:
        return digits
    return ""


def extract_whatsapp_number(text: str, country: str = "Nigeria") -> str:
    patterns = [
        r"wa\.me/(\+?\d{10,15})",
        r"whatsapp[:\s\-]*(\+?[\d\s\-()]{10,18})",
        r"(\+\d{1,3}[\s\-]?\d{2,4}[\s\-]?\d{3,4}[\s\-]?\d{3,4})",
        r"\b(0[789][01]\d{8})\b",
        r"\b(234[789][01]\d{8})\b",
    ]
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            normalized = normalize_whatsapp_number(match.group(1), country)
            if len(normalized) >= 10:
                return normalized
    return ""


def detect_whatsapp(text: str) -> bool:
    text_lower = text.lower()
    keywords = ["whatsapp", "whats app", "whatsap", "wa.me", "chat us", "chat me", "+234"]
    if any(k in text_lower for k in keywords):
        return True
    # Strict Nigerian mobile pattern (avoids matching timestamps like 09:00 or years like 2008)
    return bool(re.search(r"\b0[789][01]\d{8}\b", text))


def parse_followers_count(followers: str) -> int:
    if not followers:
        return 0
    match = re.search(r"([\d,\.]+)\s*([KM])?", followers.upper())
    if not match:
        return 0
    try:
        num = float(match.group(1).replace(",", ""))
        suffix = match.group(2)
        if suffix == "M":
            return int(num * 1_000_000)
        if suffix == "K":
            return int(num * 1_000)
        return int(num)
    except ValueError:
        return 0


# ==================== INSTAGRAM HELPERS ====================

def score_lead(whatsapp_number: str, email: str, followers: str, bio: str, username: str, whatsapp_found: bool) -> int:
    score = 0
    if whatsapp_number:
        score += 30
    elif whatsapp_found:
        score += 15
    if email:
        score += 20
    if followers:
        count = parse_followers_count(followers)
        if count >= 10_000:
            score += 20
        elif count >= 1_000:
            score += 12
        elif count > 0:
            score += 5
    if len(bio) > 60:
        score += 15
    elif len(bio) > 20:
        score += 8
    if len(username) >= 4 and not re.search(r"\d{4,}", username):
        score += 15
    return min(score, 100)


def extract_instagram_username(url: str) -> str:
    url = url.rstrip("/")
    skip_paths = ["/p/", "/reel/", "/reels/", "/stories/", "/explore/", "/tv/"]
    if any(path in url for path in skip_paths):
        return "unknown"
    try:
        path = url.split("instagram.com/")[-1]
        username = path.split("/")[0].split("?")[0]
        username = re.sub(r"[^a-zA-Z0-9._]", "", username)
        if len(username) > 2:
            return username
    except Exception:
        pass
    return "unknown"


def derive_business_name(username: str, title: str) -> str:
    if title:
        cleaned = re.sub(r"\(.*?\)", "", title)
        cleaned = re.sub(r"\|.*", "", cleaned)
        cleaned = re.sub(r"•.*", "", cleaned)
        cleaned = cleaned.strip()
        if len(cleaned) > 3:
            return cleaned[:60]
    return username.replace("_", " ").replace(".", " ").title()


def clean_bio(snippet: str) -> str:
    snippet = re.sub(r"\d+ (Followers|Following|Posts).*?-", "", snippet)
    snippet = re.sub(r"http\S+", "", snippet)
    return snippet.strip()[:120]


def parse_profile_html(html: str, snippet_bio: str, country: str) -> dict:
    result = {"bio": snippet_bio, "whatsapp_number": "", "email": "", "followers": ""}
    try:
        soup = BeautifulSoup(html, "html.parser")
        full_text = soup.get_text(separator=" ", strip=True)
        meta_desc = soup.find("meta", {"name": "description"})
        if meta_desc and meta_desc.get("content"):
            result["bio"] = meta_desc["content"][:200]
        followers_match = re.search(r"([\d,\.]+[KMk]?)\s*Followers", full_text, re.IGNORECASE)
        if followers_match:
            result["followers"] = followers_match.group(1)
        wn = extract_whatsapp_number(full_text, country)
        if wn:
            result["whatsapp_number"] = wn
        em = extract_email(full_text)
        if em:
            result["email"] = em
    except Exception:
        pass
    return result


async def fetch_instagram_profile(username: str, country: str, client: httpx.AsyncClient) -> dict:
    empty = {"bio": "", "whatsapp_number": "", "email": "", "followers": ""}
    url = f"https://www.instagram.com/{username}/"
    html = ""
    scraper_key = os.getenv("SCRAPER_API_KEY")

    if scraper_key:
        scraper_url = f"https://api.scraperapi.com/?api_key={scraper_key}&url={url}&render=false"
        try:
            response = await client.get(scraper_url, timeout=15.0)
            if response.status_code == 200:
                html = response.text
        except Exception:
            pass

    if not html:
        try:
            response = await client.get(url, headers=INSTAGRAM_HEADERS, timeout=10.0)
            if response.status_code == 200:
                html = response.text
        except Exception:
            pass

    if not html:
        return empty
    return parse_profile_html(html, "", country)


# ==================== GOOGLE BUSINESS HELPERS ====================

def classify_website_status(website: str, html: str, status_code: int, reachable: bool) -> str:
    if not website:
        return "NO_WEBSITE"
    if not reachable or status_code >= 400:
        return "BROKEN"
    outdated_signals = 0
    if website.startswith("http://"):
        outdated_signals += 1
    if html:
        html_lower = html.lower()
        if 'name="viewport"' not in html_lower and "name='viewport'" not in html_lower:
            outdated_signals += 1
        if len(html) < 2000:
            outdated_signals += 1
        if "wix.com" in html_lower or "weebly" in html_lower or "flash" in html_lower:
            outdated_signals += 1
        if "<table" in html_lower and "display:grid" not in html_lower and "display: grid" not in html_lower and "flex" not in html_lower:
            outdated_signals += 1
    if outdated_signals >= 2:
        return "OUTDATED"
    return "HEALTHY"


async def check_website_status(website: str, client: httpx.AsyncClient) -> str:
    if not website:
        return "NO_WEBSITE"
    url = website if website.startswith("http") else f"https://{website}"
    try:
        response = await client.get(
            url,
            headers={"User-Agent": "Mozilla/5.0 (compatible; LeadBot/1.0)"},
            timeout=8.0,
            follow_redirects=True,
        )
        return classify_website_status(website, response.text, response.status_code, True)
    except Exception:
        return classify_website_status(website, "", 0, False)


def score_business(website_status: str, phone: str, reviews: str) -> int:
    score = 0
    if website_status == "NO_WEBSITE":
        score += 40
    elif website_status == "BROKEN":
        score += 35
    elif website_status == "OUTDATED":
        score += 25
    elif website_status == "HEALTHY":
        score += 10
    if phone:
        score += 20
    if reviews:
        try:
            count = int(re.sub(r"[^0-9]", "", reviews))
            if count >= 50:
                score += 15
            elif count >= 10:
                score += 10
            else:
                score += 5
        except Exception:
            score += 5
    return min(score, 100)


# ==================== SERPER API ====================

async def run_serper_places(query: str, gl: str, client: httpx.AsyncClient) -> list:
    api_key = os.getenv("SERPER_API_KEY")
    try:
        response = await client.post(
            "https://google.serper.dev/places",
            json={"q": query, "gl": gl},
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            timeout=15.0,
        )
        response.raise_for_status()
        return response.json().get("places", [])
    except Exception:
        return []


async def run_serper_query(query: str, gl: str, client: httpx.AsyncClient) -> list:
    api_key = os.getenv("SERPER_API_KEY")
    try:
        response = await client.post(
            "https://google.serper.dev/search",
            json={"q": query, "num": 10, "gl": gl},
            headers={"X-API-KEY": api_key, "Content-Type": "application/json"},
            timeout=15.0,
        )
        response.raise_for_status()
        return response.json().get("organic", [])
    except Exception:
        return []


# ==================== ON-DEMAND PITCH GENERATION ====================

def _build_sender_clause(sender_name: str, portfolio_url: str) -> str:
    parts = []
    if sender_name.strip():
        parts.append(f"Sign off naturally as {sender_name.strip()}.")
    if portfolio_url.strip():
        parts.append(f"Briefly mention my portfolio ({portfolio_url.strip()}) if it fits naturally.")
    return " ".join(parts)


def _call_llm_with_fallback(prompt: str, fallback_text: str) -> tuple[str, str]:
    gemini_client = get_gemini_client()
    if gemini_client is not None and genai_types is not None:
        try:
            resp = gemini_client.models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt,
                config=genai_types.GenerateContentConfig(
                    temperature=0.8,
                    max_output_tokens=200,
                ),
            )
            if resp.text:
                return resp.text.strip(), "gemini"
        except Exception:
            pass

    groq_client = get_groq_client()
    if groq_client is not None:
        try:
            resp = groq_client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.8,
                max_tokens=200,
            )
            text = resp.choices[0].message.content
            if text:
                return text.strip(), "groq"
        except Exception:
            pass

    return fallback_text, "template"


def generate_pitch_sync(
    mode: str,
    niche: str,
    location: str,
    country: str,
    username: str,
    business_name: str,
    name: str,
    category: str,
    address: str,
    website_status: str,
    sender_name: str,
    portfolio_url: str,
) -> tuple[str, str]:
    sender_clause = _build_sender_clause(sender_name, portfolio_url)
    signoff = f" — {sender_name.strip()}" if sender_name.strip() else ""
    portfolio = f" You can see some of my work at {portfolio_url.strip()}." if portfolio_url.strip() else ""

    if mode == "instagram":
        target = business_name or username
        prompt = (
            f"Write a short Instagram DM pitch for a web designer reaching out to a small business owner named "
            f"{target} (@{username}) in the {niche} niche in {location}, {country}. "
            f"They take orders manually via WhatsApp/DMs. Explain how a clean website will save them hours weekly "
            f"and capture orders 24/7. Warm, conversational, 60-90 words, end by offering a free mockup. "
            f"{sender_clause} Return ONLY the pitch text."
        )
        fallback = (
            f"Hi {target}! Love what you're doing on Instagram. I noticed you take orders manually via DMs/WhatsApp — "
            f"a clean website can automate that and save you hours every week.{portfolio} "
            f"Want me to show you a free mockup?{signoff}"
        )
        return _call_llm_with_fallback(prompt, fallback)

    status_context = {
        "NO_WEBSITE": "This business has NO website at all. Pitch building them a professional website from scratch.",
        "BROKEN": "This business has a broken or unreachable website. Pitch fixing/rebuilding their website.",
        "OUTDATED": "This business has an outdated, non-mobile-friendly website. Pitch a modern redesign.",
        "HEALTHY": "This business has a working website but could benefit from a redesign to boost conversions.",
    }
    context = status_context.get(website_status, status_context["NO_WEBSITE"])
    prompt = (
        f"Write a short, warm outreach pitch for a web designer reaching out to a local business.\n\n"
        f"Business details:\n"
        f"- Name: {name}\n"
        f"- Category: {category}\n"
        f"- Location: {address}, {country}\n"
        f"- Situation: {context}\n\n"
        f"Requirements:\n"
        f"- Friendly, competent local web designer voice\n"
        f"- Reference their specific situation\n"
        f"- Explain the benefit: more customers finding them online, looking credible, taking inquiries 24/7\n"
        f"- Warm and conversational, 60-90 words\n"
        f"- End with a soft CTA offering a free mockup or quick chat\n"
        f"- {sender_clause}\n"
        f"- Return ONLY the pitch text."
    )
    fallback_map = {
        "NO_WEBSITE": f"Hi {name}! I noticed you don't have a website yet. Customers search online before visiting — a clean website helps them find you and reach out 24/7.{portfolio} Want me to show you a free mockup?{signoff}",
        "BROKEN": f"Hi {name}! I tried visiting your website and it seems to be down or broken, meaning potential customers hit a dead end.{portfolio} I can rebuild it into a fast, professional site — want a free mockup?{signoff}",
        "OUTDATED": f"Hi {name}! I came across your website — it works, but it looks dated on mobile. A modern redesign could bring in a lot more customers.{portfolio} Want me to show you a free mockup?{signoff}",
        "HEALTHY": f"Hi {name}! Your website looks good, and a modern refresh could help convert even more visitors into paying customers.{portfolio} Want me to show you a free mockup of an upgrade?{signoff}",
    }
    return _call_llm_with_fallback(prompt, fallback_map.get(website_status, fallback_map["NO_WEBSITE"]))
