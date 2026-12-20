/**
 * Honest rule-based category suggestion from description / Bangla voice text.
 * Citizen always confirms; we never claim AI accuracy.
 */
const KEYWORDS = {
  waste: ['garbage', 'trash', 'waste', 'dustbin', 'ময়লা', 'আবর্জনা', 'ময়লার', 'ডাস্টবিন', 'বর্জ্য'],
  road: ['road', 'pothole', 'footpath', 'sidewalk', 'রাস্তা', 'গর্ত', 'খানাখন্দ', 'ফুটপাত'],
  waterlogging: ['waterlog', 'flood', 'drain', 'sewer', 'জলাবদ্ধতা', 'পানি', 'বন্যা', 'ড্রেন', 'নর্দমা'],
  streetlight: ['streetlight', 'street light', 'lamp', 'dark', 'বাতি', 'আলো', 'অন্ধকার', 'ল্যাম্প'],
  public_space: ['park', 'playground', 'public space', 'bench', 'পার্ক', 'মাঠ', 'বেঞ্চ', 'খেলার মাঠ'],
};

export function suggestCategory(text = '') {
  const lower = String(text).toLowerCase();
  let best = null;
  for (const [slug, words] of Object.entries(KEYWORDS)) {
    const matched = words.filter((w) => lower.includes(w));
    const hits = matched.length;
    const weight = matched.reduce((s, w) => s + w.length, 0); // specific phrases beat generic words on ties
    if (hits && (!best || hits > best.hits || (hits === best.hits && weight > best.weight))) {
      best = { slug, hits, weight };
    }
  }
  return best;
}
