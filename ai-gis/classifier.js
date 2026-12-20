const KEYWORDS = {
  waterlogging: ["flood", "water", "drain", "waterlogging", "জলাবদ্ধতা", "পানি", "ড্রেন"],
  roads: ["road", "pothole", "broken", "crack", "asphalt", "রাস্তা", "ভাঙা", "গর্ত"],
  waste: ["garbage", "trash", "waste", "dump", "smell", "ময়লা", "আবর্জনা", "বর্জ্য"],
  streetlights: ["light", "lamp", "dark", "streetlight", "আলো", "বাতি", "অন্ধকার"],
  public_spaces: ["park", "bench", "encroach", "footpath", "ফুটপাত", "পার্ক", "দখল"],
};

function classifyIssue(text = "", explicitCategory = "") {
  if (explicitCategory && KEYWORDS[explicitCategory]) {
    return {
      category: explicitCategory,
      confidence: 0.99,
      source: "user_selected",
    };
  }

  const normalized = String(text).toLowerCase();
  let bestCategory = "public_spaces";
  let bestHits = 0;

  for (const [category, words] of Object.entries(KEYWORDS)) {
    const hits = words.reduce((acc, w) => (normalized.includes(w) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      bestCategory = category;
    }
  }

  return {
    category: bestCategory,
    confidence: bestHits > 0 ? Math.min(0.95, 0.6 + bestHits * 0.12) : 0.45,
    source: "keyword_fallback",
  };
}

module.exports = { classifyIssue };