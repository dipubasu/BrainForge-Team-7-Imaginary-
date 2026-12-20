const CATEGORY_COLORS = {
  waterlogging: "#0284c7",
  roads: "#dc2626",
  waste: "#16a34a",
  streetlights: "#d97706",
  public_spaces: "#7c3aed",
};

const SAMPLE_ISSUES = [
  { id: 1, title: "Drain blockage near main road", category: "waterlogging", lat: 23.8103, lng: 90.4125, priorityScore: 88, supportsCount: 5 },
  { id: 2, title: "Deep pothole on bus lane", category: "roads", lat: 23.7925, lng: 90.4078, priorityScore: 76, supportsCount: 3 },
  { id: 3, title: "Overflowing garbage bin", category: "waste", lat: 23.7516, lng: 90.3777, priorityScore: 62, supportsCount: 2 },
  { id: 4, title: "Streetlights off at junction", category: "streetlights", lat: 23.7808, lng: 90.4192, priorityScore: 54, supportsCount: 1 },
];

const map = L.map("map").setView([23.7806, 90.407], 12);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "&copy; OpenStreetMap contributors",
}).addTo(map);

const markersLayer = L.layerGroup().addTo(map);
const hotspotsLayer = L.layerGroup();
let issuesData = [...SAMPLE_ISSUES];
let heatVisible = false;

function renderMap(category = "all") {
  markersLayer.clearLayers();
  hotspotsLayer.clearLayers();

  const filtered =
    category === "all"
      ? issuesData
      : issuesData.filter((item) => item.category === category);

  filtered.forEach((issue) => {
    const color = CATEGORY_COLORS[issue.category] || "#334155";

    const marker = L.circleMarker([issue.lat, issue.lng], {
      radius: 9,
      fillColor: color,
      color: "#ffffff",
      weight: 2,
      opacity: 1,
      fillOpacity: 0.9,
    }).bindPopup(`
      <strong>${issue.title}</strong><br/>
      Category: ${issue.category}<br/>
      Priority Score: ${issue.priorityScore}<br/>
      Supports: ${issue.supportsCount}
    `);
    marker.addTo(markersLayer);

    const hotspot = L.circle([issue.lat, issue.lng], {
      radius: Math.max(250, (issue.priorityScore || 50) * 12),
      color: "transparent",
      fillColor: color,
      fillOpacity: 0.22,
    });
    hotspot.addTo(hotspotsLayer);
  });
}

async function loadIssues() {
  try {
    const res = await fetch("/api/issues/map");
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        issuesData = data;
      }
    }
  } catch (_) {
    // Keep SAMPLE_ISSUES for standalone demo
  }
  renderMap(document.getElementById("categoryFilter").value);
}

document.getElementById("categoryFilter").addEventListener("change", (e) => {
  renderMap(e.target.value);
});

document.getElementById("toggleHeatBtn").addEventListener("click", () => {
  heatVisible = !heatVisible;
  if (heatVisible) hotspotsLayer.addTo(map);
  else map.removeLayer(hotspotsLayer);
});

loadIssues();