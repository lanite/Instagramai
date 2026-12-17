export type HuntMode = "instagram" | "business";
export type IgFilter = "all" | "whatsapp" | "email" | "high_score";
export type BizFilter = "all" | "NO_WEBSITE" | "BROKEN" | "OUTDATED" | "phone";

export interface Lead {
  username: string;
  business_name: string;
  bio: string;
  whatsapp_found: boolean;
  whatsapp_number: string;
  email: string;
  followers: string;
  pitch: string;
  score?: number;
}

export interface Business {
  name: string;
  phone: string;
  address: string;
  rating: string;
  reviews: string;
  category: string;
  website: string;
  website_status: string;
  pitch: string;
  score: number;
}
