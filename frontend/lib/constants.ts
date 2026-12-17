export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const COUNTRIES: Record<string, string[]> = {
  "Nigeria": ["Lagos", "Abuja", "Rivers", "Kano", "Oyo", "Enugu", "Delta", "Anambra", "Kaduna", "Imo", "Osun", "Ogun", "Kwara", "Edo", "Cross River", "Akwa Ibom", "Bauchi", "Borno", "Plateau", "Sokoto"],
  "Ghana": ["Greater Accra", "Ashanti", "Western", "Eastern", "Central", "Northern", "Upper East", "Upper West", "Volta", "Brong-Ahafo"],
  "Kenya": ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Thika", "Malindi", "Kitale", "Garissa", "Kakamega"],
  "South Africa": ["Gauteng", "Western Cape", "KwaZulu-Natal", "Eastern Cape", "Limpopo", "Mpumalanga", "North West", "Free State", "Northern Cape"],
  "United States": ["New York", "California", "Texas", "Florida", "Illinois", "Pennsylvania", "Ohio", "Georgia", "North Carolina", "Michigan"],
  "United Kingdom": ["England", "Scotland", "Wales", "Northern Ireland", "London", "Manchester", "Birmingham", "Leeds", "Glasgow", "Liverpool"],
  "Canada": ["Ontario", "Quebec", "British Columbia", "Alberta", "Manitoba", "Saskatchewan", "Nova Scotia", "New Brunswick", "Newfoundland", "Prince Edward Island"],
  "Australia": ["New South Wales", "Victoria", "Queensland", "Western Australia", "South Australia", "Tasmania", "ACT", "Northern Territory"],
  "India": ["Maharashtra", "Delhi", "Karnataka", "Tamil Nadu", "Uttar Pradesh", "West Bengal", "Rajasthan", "Gujarat", "Andhra Pradesh", "Telangana"],
  "UAE": ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain"],
};

// [dialCode, usesTrunkZero, nationalNumberLength]
export const DIAL_CODES: Record<string, [string, boolean, number]> = {
  "Nigeria": ["234", true, 10],
  "Ghana": ["233", true, 9],
  "Kenya": ["254", true, 9],
  "South Africa": ["27", true, 9],
  "United States": ["1", false, 10],
  "United Kingdom": ["44", true, 10],
  "Canada": ["1", false, 10],
  "Australia": ["61", true, 9],
  "India": ["91", true, 10],
  "UAE": ["971", true, 9],
};

export const NICHE_SUGGESTIONS = [
  "fashion boutique", "restaurant", "hair salon", "makeup artist",
  "hotel", "clothing brand", "real estate", "electronics",
  "gym", "event planner", "law firm", "dental clinic",
];

export const STATUS_CONFIG: Record<string, { label: string; color: string; emoji: string }> = {
  NO_WEBSITE: { label: "No Website", color: "text-red-400 bg-red-500/10 border-red-500/25", emoji: "🔥" },
  BROKEN: { label: "Broken Site", color: "text-orange-400 bg-orange-500/10 border-orange-500/25", emoji: "⚠️" },
  OUTDATED: { label: "Outdated", color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/25", emoji: "🕰️" },
  HEALTHY: { label: "Has Website", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/25", emoji: "✓" },
};
