/**
 * Full Sarvam AI supported language catalog (English + all 22 official Indian languages).
 * - STT (saaras:v4): all 23
 * - Translate (sarvam-translate:v1): all 23
 * - Translate (mayura:v1): 11 core languages (supports auto-detection + colloquial modes)
 * - TTS (bulbul:v4-flash / bulbul:v3): 11 core languages (Odia uses "or-IN" on TTS)
 */
export const SARVAM_LANGUAGES = [
  { code: "en-IN", ttsCode: "en-IN", name: "English (India)", native: "English", core11: true },
  { code: "hi-IN", ttsCode: "hi-IN", name: "Hindi", native: "हिन्दी", core11: true },
  { code: "bn-IN", ttsCode: "bn-IN", name: "Bengali", native: "বাংলা", core11: true },
  { code: "ta-IN", ttsCode: "ta-IN", name: "Tamil", native: "தமிழ்", core11: true },
  { code: "te-IN", ttsCode: "te-IN", name: "Telugu", native: "తెలుగు", core11: true },
  { code: "kn-IN", ttsCode: "kn-IN", name: "Kannada", native: "ಕನ್ನಡ", core11: true },
  { code: "ml-IN", ttsCode: "ml-IN", name: "Malayalam", native: "മലയാളം", core11: true },
  { code: "mr-IN", ttsCode: "mr-IN", name: "Marathi", native: "मराठी", core11: true },
  { code: "gu-IN", ttsCode: "gu-IN", name: "Gujarati", native: "ગુજરાતી", core11: true },
  { code: "pa-IN", ttsCode: "pa-IN", name: "Punjabi", native: "ਪੰਜਾਬੀ", core11: true },
  { code: "od-IN", ttsCode: "or-IN", name: "Odia", native: "ଓଡ଼ିଆ", core11: true },
  { code: "as-IN", ttsCode: null, name: "Assamese", native: "অসমীয়া", core11: false },
  { code: "brx-IN", ttsCode: null, name: "Bodo", native: "बड़ो", core11: false },
  { code: "doi-IN", ttsCode: null, name: "Dogri", native: "डोगरी", core11: false },
  { code: "ks-IN", ttsCode: null, name: "Kashmiri", native: "कॉशुर", core11: false },
  { code: "kok-IN", ttsCode: null, name: "Konkani", native: "कोंकणी", core11: false },
  { code: "mai-IN", ttsCode: null, name: "Maithili", native: "मैथिली", core11: false },
  { code: "mni-IN", ttsCode: null, name: "Manipuri", native: "মৈতৈলোন্", core11: false },
  { code: "ne-IN", ttsCode: null, name: "Nepali", native: "नेपाली", core11: false },
  { code: "sa-IN", ttsCode: null, name: "Sanskrit", native: "संस्कृतम्", core11: false },
  { code: "sat-IN", ttsCode: null, name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", core11: false },
  { code: "sd-IN", ttsCode: null, name: "Sindhi", native: "سنڌي", core11: false },
  { code: "ur-IN", ttsCode: null, name: "Urdu", native: "اردو", core11: false },
];

export const LANGUAGE_MAP = new Map(SARVAM_LANGUAGES.map((l) => [l.code, l]));

export const TTS_SPEAKERS_V4 = [
  { id: "shubh_enhi_ads", label: "Shubh (Warm Male · EN/HI)" },
  { id: "simran_en_customer", label: "Simran (Clear Female · Friendly)" },
  { id: "ishita_hi_devotional", label: "Ishita (Calm Female · Serene)" },
];

export const TTS_SPEAKERS_V3 = [
  { id: "shubh", label: "Shubh (Classic Male)" },
  { id: "ritu", label: "Ritu (Warm Female)" },
  { id: "simran", label: "Simran (Clear Female)" },
  { id: "aditya", label: "Aditya (Steady Male)" },
  { id: "riya", label: "Riya (Bright Female)" },
];

export const STT_MODES = ["transcribe", "translate", "verbatim", "translit", "codemix"];

export function normalizeLangCode(raw, fallback = "en-IN") {
  if (!raw || typeof raw !== "string") return fallback;
  if (raw === "or-IN") return "od-IN";
  return LANGUAGE_MAP.has(raw) ? raw : fallback;
}
