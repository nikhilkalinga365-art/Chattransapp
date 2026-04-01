const MYMEMORY_API = 'https://api.mymemory.translated.net/get';
const LIBRETRANSLATE_API = 'https://libretranslate.com/translate';
const LIBRETRANSLATE_KEY = process.env.EXPO_PUBLIC_LIBRETRANSLATE_API_KEY ?? '';

export const SUPPORTED_LANGUAGES = [
  'en', 'es', 'hi', 'fr', 'de', 'ar', 'zh', 'pt', 'ja', 'ko', 'ru', 'it', 'tr', 'bn', 'ur',
];

// MyMemory uses slightly different codes for some languages
const MYMEMORY_CODE_MAP: Record<string, string> = {
  zh: 'zh-CN',
  bn: 'bn-BD',
};

function toMyMemoryCode(lang: string): string {
  return MYMEMORY_CODE_MAP[lang] ?? lang;
}

/**
 * Detect language using MyMemory API.
 * MyMemory doesn't have a dedicated detection endpoint, so we translate to English
 * and read the detected language from the response.
 */
export async function detectLanguage(text: string): Promise<string> {
  if (!text.trim()) return 'en';
  try {
    const url = `${MYMEMORY_API}?q=${encodeURIComponent(text.slice(0, 200))}&langpair=autodetect|en`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return 'en';
    const data = await res.json();
    // MyMemory returns detected language in responseData.detectedLanguage sometimes
    const detected: string =
      data?.responseData?.detectedLanguage ??
      data?.matches?.[0]?.['de'] ??
      '';
    if (detected) {
      // e.g. "ES" or "zh-CN"
      const code = detected.toLowerCase().split('-')[0];
      if (SUPPORTED_LANGUAGES.includes(code)) return code;
    }
    return 'en';
  } catch {
    return 'en';
  }
}

/**
 * Translate text using MyMemory API (primary) with LibreTranslate as fallback.
 */
export async function translateText(
  text: string,
  fromLang: string,
  toLang: string,
): Promise<string> {
  if (!text.trim()) return text;
  if (fromLang === toLang) return text;

  // Try MyMemory first
  try {
    const result = await translateWithMyMemory(text, fromLang, toLang);
    if (result) return result;
  } catch {
    // fall through to LibreTranslate
  }

  // Try LibreTranslate as fallback
  try {
    const result = await translateWithLibreTranslate(text, fromLang, toLang);
    if (result) return result;
  } catch {
    // fall through
  }

  // Return original text if all translation attempts fail
  return text;
}

async function translateWithMyMemory(
  text: string,
  fromLang: string,
  toLang: string,
): Promise<string> {
  const from = toMyMemoryCode(fromLang);
  const to = toMyMemoryCode(toLang);
  const url = `${MYMEMORY_API}?q=${encodeURIComponent(text)}&langpair=${from}|${to}`;

  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);

  const data = await res.json();
  const translated: string = data?.responseData?.translatedText ?? '';

  // MyMemory returns "MYMEMORY WARNING" or error strings on failure
  if (
    !translated ||
    translated.toUpperCase().startsWith('MYMEMORY WARNING') ||
    translated.toUpperCase().startsWith('PLEASE SELECT')
  ) {
    throw new Error('MyMemory returned an error response');
  }

  return translated;
}

async function translateWithLibreTranslate(
  text: string,
  fromLang: string,
  toLang: string,
): Promise<string> {
  const body: Record<string, string> = {
    q: text,
    source: fromLang,
    target: toLang,
    format: 'text',
  };
  if (LIBRETRANSLATE_KEY) {
    body.api_key = LIBRETRANSLATE_KEY;
  }

  const res = await fetch(LIBRETRANSLATE_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) throw new Error(`LibreTranslate HTTP ${res.status}`);
  const data = await res.json();
  return data?.translatedText ?? '';
}

/**
 * Get or compute translation from a cached translations map.
 * Updates the cache in-place and returns the translated string.
 */
export async function getTranslation(
  originalText: string,
  originalLanguage: string,
  targetLanguage: string,
  cachedTranslations: Record<string, string>,
): Promise<{ text: string; updatedCache: Record<string, string> | null }> {
  // Already cached
  if (cachedTranslations[targetLanguage]) {
    return { text: cachedTranslations[targetLanguage], updatedCache: null };
  }

  // Same language as original
  if (originalLanguage === targetLanguage) {
    return { text: originalText, updatedCache: null };
  }

  try {
    const translated = await translateText(originalText, originalLanguage, targetLanguage);
    const updatedCache = { ...cachedTranslations, [targetLanguage]: translated };
    return { text: translated, updatedCache };
  } catch {
    return { text: originalText, updatedCache: null };
  }
}
