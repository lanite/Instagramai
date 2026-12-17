from typing import Literal
from pydantic import BaseModel


class HuntRequest(BaseModel):
    niche: str
    city: str
    country: str = "Nigeria"
    state: str = ""


class PitchRequest(BaseModel):
    mode: Literal["instagram", "business"]
    niche: str = ""
    location: str = ""
    country: str = "Nigeria"
    # Instagram fields
    username: str = ""
    business_name: str = ""
    # Business fields
    name: str = ""
    category: str = ""
    address: str = ""
    website_status: str = "NO_WEBSITE"
    # Optional sender personalization
    sender_name: str = ""
    portfolio_url: str = ""


class PitchResponse(BaseModel):
    pitch: str
    provider: Literal["gemini", "groq", "template"]


class LeadResult(BaseModel):
    username: str
    business_name: str
    bio: str
    whatsapp_found: bool
    whatsapp_number: str
    email: str
    followers: str
    pitch: str = ""
    score: int


class BusinessResult(BaseModel):
    name: str
    phone: str
    address: str
    rating: str
    reviews: str
    category: str
    website: str
    website_status: str
    pitch: str = ""
    score: int
