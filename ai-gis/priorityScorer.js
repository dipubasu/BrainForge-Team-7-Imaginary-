const BASE_SEVERITY = {
  waterlogging: 55,
  roads: 50,
  waste: 40,
  streetlights: 35,
  public_spaces: 30,
};

const ZONE_WEIGHT = {
  hospital: 20,
  school: 18,
  highway: 15,
  market: 12,
  residential: 6,
};

function calculatePriority(issue = {}) {
  const base = BASE_SEVERITY[issue.category] ?? 35;
  const supports = Math.max(0, (issue.supportsCount || 1) - 1);
  const supportBoost = Math.min(25, supports * 5);
  const zoneBoost = ZONE_WEIGHT[issue.zoneType] ?? 5;

  const score = Math.min(100, Math.max(0, base + supportBoost + zoneBoost));

  let priorityLabel = "Low";
  if (score >= 75) priorityLabel = "High";
  else if (score >= 45) priorityLabel = "Medium";

  return {
    priorityScore: score,
    priorityLabel,
  };
}

module.exports = { calculatePriority };