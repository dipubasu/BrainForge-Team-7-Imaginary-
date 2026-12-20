function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function detectDuplicate(newIssue, existingIssues = [], options = {}) {
  const radiusMeters = options.radiusMeters ?? 50;
  const windowHours = options.windowHours ?? 72;
  const nowMs = new Date(newIssue.createdAt || Date.now()).getTime();

  let bestMatch = null;
  let minDistance = Infinity;

  for (const issue of existingIssues) {
    if (issue.category !== newIssue.category) continue;
    if (issue.status === "resolved") continue;

    const issueMs = new Date(issue.createdAt || Date.now()).getTime();
    const ageHours = (nowMs - issueMs) / (1000 * 60 * 60);
    if (ageHours > windowHours) continue;

    const dist = haversineMeters(
      Number(newIssue.lat),
      Number(newIssue.lng),
      Number(issue.lat),
      Number(issue.lng)
    );

    if (dist <= radiusMeters && dist < minDistance) {
      minDistance = dist;
      bestMatch = issue;
    }
  }

  if (!bestMatch) {
    return {
      isDuplicate: false,
      parentIssueId: null,
      distanceMeters: null,
      supportsCount: 1,
    };
  }

  return {
    isDuplicate: true,
    parentIssueId: bestMatch.id,
    distanceMeters: Math.round(minDistance),
    supportsCount: (bestMatch.supportsCount || 1) + 1,
  };
}

module.exports = { haversineMeters, detectDuplicate };