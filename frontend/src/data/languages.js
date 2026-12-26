export const SARVAM_LANGUAGES = [
  { code: "en-IN", name: "English (India)", native: "English", core11: true },
  { code: "hi-IN", name: "Hindi", native: "हिन्दी", core11: true },
  { code: "bn-IN", name: "Bengali", native: "বাংলা", core11: true },
  { code: "ta-IN", name: "Tamil", native: "தமிழ்", core11: true },
  { code: "te-IN", name: "Telugu", native: "తెలుగు", core11: true },
  { code: "kn-IN", name: "Kannada", native: "ಕನ್ನಡ", core11: true },
  { code: "ml-IN", name: "Malayalam", native: "മലയാളം", core11: true },
  { code: "mr-IN", name: "Marathi", native: "मराठी", core11: true },
  { code: "gu-IN", name: "Gujarati", native: "ગુજરાતી", core11: true },
  { code: "pa-IN", name: "Punjabi", native: "ਪੰਜਾਬੀ", core11: true },
  { code: "od-IN", name: "Odia", native: "ଓଡ଼ିଆ", core11: true },
  { code: "as-IN", name: "Assamese", native: "অসমীয়া", core11: false },
  { code: "brx-IN", name: "Bodo", native: "बड़ो", core11: false },
  { code: "doi-IN", name: "Dogri", native: "डोगरी", core11: false },
  { code: "ks-IN", name: "Kashmiri", native: "कॉशुर", core11: false },
  { code: "kok-IN", name: "Konkani", native: "कोंकणी", core11: false },
  { code: "mai-IN", name: "Maithili", native: "मैथिली", core11: false },
  { code: "mni-IN", name: "Manipuri", native: "মৈতৈলোন্", core11: false },
  { code: "ne-IN", name: "Nepali", native: "नेपाली", core11: false },
  { code: "sa-IN", name: "Sanskrit", native: "संस्कृतम्", core11: false },
  { code: "sat-IN", name: "Santali", native: "ᱥᱟᱱᱛᱟᱲᱤ", core11: false },
  { code: "sd-IN", name: "Sindhi", native: "سنڌي", core11: false },
  { code: "ur-IN", name: "Urdu", native: "اردو", core11: false },
];

export const LANGUAGE_MAP = new Map(SARVAM_LANGUAGES.map((l) => [l.code, l]));

export const STT_MODES = [
  { id: "transcribe", label: "Transcribe (Original)" },
  { id: "translate", label: "Translate to English" },
  { id: "verbatim", label: "Verbatim (Exact)" },
  { id: "translit", label: "Transliterate (Latin)" },
  { id: "codemix", label: "Code-Mix (Hinglish etc.)" },
];

export const TTS_MODELS = [
  { id: "bulbul:v4-flash", label: "bulbul:v4-flash (Latest · Expressive)" },
  { id: "bulbul:v3", label: "bulbul:v3 (Classic)" },
];

export const TTS_SPEAKERS = {
  "bulbul:v4-flash": [
    { id: "shubh_enhi_ads", label: "Shubh (Warm Male · EN/HI)" },
    { id: "simran_en_customer", label: "Simran (Clear Female · Friendly)" },
    { id: "ishita_hi_devotional", label: "Ishita (Calm Female · Serene)" },
  ],
  "bulbul:v3": [
    { id: "shubh", label: "Shubh (Classic Male)" },
    { id: "ritu", label: "Ritu (Warm Female)" },
    { id: "simran", label: "Simran (Clear Female)" },
    { id: "aditya", label: "Aditya (Steady Male)" },
    { id: "riya", label: "Riya (Bright Female)" },
  ],
};

export const TRANSFORM_TASKS = [
  { id: "polish", label: "Polish Grammar" },
  { id: "summarize", label: "Summarize" },
  { id: "action_items", label: "Extract Tiny Action Steps" },
  { id: "calm_rewrite", label: "Calm & Peaceful Rewrite" },
  { id: "study_notes", label: "Structured Study Notes" },
];

export function formatLanguageLabel(code) {
  const l = LANGUAGE_MAP.get(code);
  return l ? `${l.native} (${l.name})` : code;
}
