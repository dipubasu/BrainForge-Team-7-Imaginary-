import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Construction,
  Droplets,
  Flame,
  Layers,
  Lightbulb,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import { getDisplayTitle } from '../lib/localReports';

const DEFAULT_CENTER = [23.7185, 90.3905];

const CATEGORY_CONFIG = {
  Road: {
    icon: Construction,
    color: '#B24A38',
    bg: 'bg-[#F5E8E4]',
    fg: 'text-[#B24A38]',
    svg: '<path d="M2 16h20M4 12h16M7 12V6a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v6M9 9l2-4M13 9l2-4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  Waste: {
    icon: Trash2,
    color: '#3F703B',
    bg: 'bg-[#EAF1E8]',
    fg: 'text-[#3F703B]',
    svg: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14M10 11v6M14 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  Streetlight: {
    icon: Lightbulb,
    color: '#A06B22',
    bg: 'bg-[#F7EFE0]',
    fg: 'text-[#A06B22]',
    svg: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2.1h5c0-.9.3-1.6 1-2.1A6 6 0 0 0 12 3z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  'Water / Drain': {
    icon: Droplets,
    color: '#3A6278',
    bg: 'bg-[#E7EFF3]',
    fg: 'text-[#3A6278]',
    svg: '<path d="M12 3s-6 6.8-6 11a6 6 0 0 0 12 0c0-4.2-6-11-6-11z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
  'Public Space': {
    icon: Trees,
    color: '#665644',
    bg: 'bg-[#EEECE4]',
    fg: 'text-[#665644]',
    svg: '<path d="M12 22v-6M12 3l-5 7h3l-3 6h10l-3-6h3l-5-7z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  },
};

const CATEGORIES = ['All', 'Road', 'Waste', 'Streetlight', 'Water / Drain', 'Public Space'];

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'confirm', label: 'Needs check' },
  { id: 'closed', label: 'Closed' },
];

function escapeHtml(str = '') {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function defaultIsMyIssue(issue, user) {
  if (!issue) return false;
  if (issue.isMine === true || issue.mine === true || issue.simulated === true) {
    return true;
  }
  if (!user || user.isGuest) return false;

  const uid = user.id ?? user._id ?? user.uid;
  const uEmail = String(user.email || '').toLowerCase().trim();
  const uName = String(user.name || user.fullName || '').toLowerCase().trim();

  if (
    uid != null &&
    [issue.userId, issue.reporterId, issue.createdById, issue.authorId].some(
      (v) => v != null && String(v) === String(uid)
    )
  ) {
    return true;
  }
  if (
    uEmail &&
    [issue.userEmail, issue.reporterEmail, issue.email, issue.createdByEmail].some(
      (v) => typeof v === 'string' && v.toLowerCase().trim() === uEmail
    )
  ) {
    return true;
  }
  if (
    uName &&
    [issue.reporterName, issue.reporter, issue.author, issue.createdBy].some(
      (v) => typeof v === 'string' && v.toLowerCase().trim() === uName
    )
  ) {
    return true;
  }
  return false;
}

function getStatusMeta(status = '') {
  const s = status.toLowerCase();
  if (s.includes('closed') || s.includes('confirmed')) {
    return {
      group: 'closed',
      label: 'Closed',
      pill: 'bg-[#EAF2E9] text-[#2F6832]',
      dot: 'bg-[#3F8A3E]',
      ringColor: '#3F8A3E',
      urgent: false,
      muted: true,
    };
  }
  if (s.includes('awaiting') || s.includes('resolved')) {
    return {
      group: 'confirm',
      label: 'Needs check',
      pill: 'bg-[#FAF0E3] text-[#94531E]',
      dot: 'bg-[#C47A29]',
      ringColor: '#C47A29',
      urgent: true,
      muted: false,
    };
  }
  if (s.includes('reopen')) {
    return {
      group: 'active',
      label: 'Reopened',
      pill: 'bg-[#F9EAE7] text-[#A23626]',
      dot: 'bg-[#C94A38]',
      ringColor: '#C94A38',
      urgent: true,
      muted: false,
    };
  }
  if (s.includes('progress')) {
    return {
      group: 'active',
      label: 'In progress',
      pill: 'bg-[#EDF3EC] text-[#356936]',
      dot: 'bg-[#4E8C4A]',
      ringColor: '#4E8C4A',
      urgent: false,
      muted: false,
    };
  }
  if (s.includes('assigned')) {
    return {
      group: 'active',
      label: 'Assigned',
      pill: 'bg-[#F2EDF6] text-[#604078]',
      dot: 'bg-[#7A5699]',
      ringColor: '#7A5699',
      urgent: false,
      muted: false,
    };
  }
  if (s.includes('verified')) {
    return {
      group: 'active',
      label: 'Verified',
      pill: 'bg-[#EAF0F5] text-[#355A75]',
      dot: 'bg-[#4A6C82]',
      ringColor: '#4A6C82',
      urgent: false,
      muted: false,
    };
  }
  return {
    group: 'active',
    label: 'Submitted',
    pill: 'bg-[#EFEBE2] text-[#5C4B3E]',
    dot: 'bg-[#A38D74]',
    ringColor: '#A38D74',
    urgent: false,
    muted: false,
  };
}

function getCoords(issue) {
  const lat = Number(issue?.lat);
  const lng = Number(issue?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
    return [lat, lng];
  }
  return null;
}

function createPinIcon(issue, isActive, delayMs) {
  const cat = CATEGORY_CONFIG[issue?.category] || CATEGORY_CONFIG['Public Space'];
  const status = getStatusMeta(issue?.status);
  const pinColor = isActive ? '#4A3B31' : status.muted ? '#7E8F7B' : cat.color;

  return L.divIcon({
    className: 'nsm-pin-host',
    html: `
      <div
        class="nsm-pin-wrap ${isActive ? 'is-active' : ''} ${status.muted ? 'is-muted' : ''}"
        style="animation-delay:${delayMs}ms"
      >
        ${
          status.urgent || isActive
            ? `<span class="nsm-pin-pulse" style="border-color:${isActive ? '#4A3B31' : status.ringColor};background:${isActive ? 'rgba(74,59,49,0.16)' : 'rgba(201,74,56,0.14)'}"></span>`
            : ''
        }
        <span class="nsm-pin-body" style="background:${pinColor}">
          <svg viewBox="0 0 24 24" class="nsm-pin-icon">${cat.svg}</svg>
        </span>
        <span class="nsm-pin-tip" style="border-top-color:${pinColor}"></span>
      </div>
    `,
    iconSize: [38, 44],
    iconAnchor: [19, 41],
    tooltipAnchor: [0, -38],
  });
}

function createGpsIcon() {
  return L.divIcon({
    className: 'nsm-gps-host',
    html: `
      <div class="nsm-gps-wrap">
        <span class="nsm-gps-pulse"></span>
        <span class="nsm-gps-dot"></span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    tooltipAnchor: [0, -14],
  });
}

export default function CityMap({
  issues = [],
  user = null,
  isMyIssue = null,
  onSelectIssue,
  onNewReport,
  defaultMapTone = 'warm',
}) {
  const [scope, setScope] = useState('all');
  const [category, setCategory] = useState('All');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [mapTone, setMapTone] = useState(defaultMapTone === 'crisp' ? 'crisp' : 'warm');
  const [showHotspots, setShowHotspots] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [liveZoom, setLiveZoom] = useState(14);

  const [locating, setLocating] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [geoToast, setGeoToast] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerLayerRef = useRef(null);
  const hotspotLayerRef = useRef(null);
  const userLocationLayerRef = useRef(null);
  const markersByIdRef = useRef(new Map());
  const didInitialFitRef = useRef(false);
  const toastTimerRef = useRef(null);

  const checkMine = (issue) =>
    typeof isMyIssue === 'function'
      ? Boolean(isMyIssue(issue, user))
      : defaultIsMyIssue(issue, user);

  const mineIssues = useMemo(
    () => issues.filter((issue) => checkMine(issue)),
    [issues, user, isMyIssue]
  );

  const scopedIssues = scope === 'mine' ? mineIssues : issues;

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedIssues.filter((issue) => {
      if (category !== 'All' && issue.category !== category) return false;
      const status = getStatusMeta(issue.status);
      if (statusFilter !== 'all' && status.group !== statusFilter) return false;
      if (!q) return true;
      const hay = `${issue.id} ${issue.title || ''} ${issue.description || ''} ${
        issue.location || ''
      } ${issue.category || ''} ${issue.status || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [scopedIssues, category, statusFilter, query]);

  const mappedIssues = useMemo(
    () =>
      filteredIssues
        .map((issue) => ({ issue, coords: getCoords(issue) }))
        .filter((entry) => entry.coords !== null),
    [filteredIssues]
  );

  const unmappedCount = filteredIssues.length - mappedIssues.length;

  const categoryCounts = useMemo(() => {
    const counts = { All: scopedIssues.length };
    for (const c of CATEGORIES.slice(1)) counts[c] = 0;
    for (const item of scopedIssues) {
      if (counts[item.category] !== undefined) counts[item.category] += 1;
    }
    return counts;
  }, [scopedIssues]);

  const urgentCount = useMemo(
    () => filteredIssues.filter((item) => getStatusMeta(item.status).urgent).length,
    [filteredIssues]
  );

  const showToast = (message, tone = 'neutral') => {
    setGeoToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setGeoToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 14,
      minZoom: 11,
      maxZoom: 19,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.transition = 'filter 0.4s ease';
      tilePane.style.filter =
        'sepia(0.22) saturate(0.76) contrast(0.97) brightness(1.01)';
    }

    hotspotLayerRef.current = L.layerGroup().addTo(map);
    userLocationLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);

    map.on('zoomend', () => setLiveZoom(map.getZoom()));
    setLiveZoom(map.getZoom());

    let observer;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(mapContainerRef.current);
    }

    const t = setTimeout(() => map.invalidateSize(), 160);
    mapRef.current = map;

    return () => {
      clearTimeout(t);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
      hotspotLayerRef.current = null;
      userLocationLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    setMapTone(defaultMapTone === 'crisp' ? 'crisp' : 'warm');
  }, [defaultMapTone]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const tilePane = map.getPane('tilePane');
    if (!tilePane) return;
    tilePane.style.filter =
      mapTone === 'warm'
        ? 'sepia(0.22) saturate(0.76) contrast(0.97) brightness(1.01)'
        : 'saturate(0.96) contrast(1.02)';
  }, [mapTone]);

  useEffect(() => {
    const layer = userLocationLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    if (!userLocation) return;

    const { lat, lng, accuracy } = userLocation;
    const clampedRadius = Math.min(Math.max(Number(accuracy) || 60, 30), 260);

    L.circle([lat, lng], {
      radius: clampedRadius,
      color: '#4A6C82',
      weight: 1,
      opacity: 0.42,
      dashArray: '4 4',
      fillColor: '#4A6C82',
      fillOpacity: 0.11,
      interactive: false,
    }).addTo(layer);

    L.marker([lat, lng], {
      icon: createGpsIcon(),
      zIndexOffset: 450,
    })
      .bindTooltip(
        `<div class="nsm-tooltip-inner" style="min-width:120px">
          <div class="nsm-tooltip-title">You are here</div>
          <div class="nsm-tooltip-meta">±${Math.round(accuracy || 0)}m accuracy</div>
        </div>`,
        {
          direction: 'top',
          offset: [0, -4],
          opacity: 1,
          className: 'nsm-tooltip',
        }
      )
      .addTo(layer);
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = hotspotLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (!showHotspots) return;

    mappedIssues.forEach(({ issue, coords }) => {
      const status = getStatusMeta(issue.status);
      if (status.group === 'closed') return;
      const supports = Math.max(1, Number(issue.supports ?? 1));
      const outerRadius = Math.min(420, 150 + supports * 16);
      const innerRadius = Math.round(outerRadius * 0.5);
      const color = status.urgent ? '#C94A38' : '#B3742B';

      L.circle(coords, {
        radius: outerRadius,
        stroke: false,
        fillColor: color,
        fillOpacity: 0.11,
        interactive: false,
      }).addTo(layer);

      L.circle(coords, {
        radius: innerRadius,
        stroke: true,
        color,
        weight: 1,
        opacity: 0.28,
        dashArray: '4 4',
        fillColor: color,
        fillOpacity: 0.18,
        interactive: false,
      }).addTo(layer);
    });
  }, [showHotspots, mappedIssues]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersByIdRef.current.clear();

    mappedIssues.forEach(({ issue, coords }, idx) => {
      const title = escapeHtml(getDisplayTitle(issue));
      const status = getStatusMeta(issue.status);
      const supports = Number(issue.supports ?? 1);
      const loc = escapeHtml(issue.location || '');

      const marker = L.marker(coords, {
        icon: createPinIcon(issue, false, Math.min(idx * 40, 320)),
        zIndexOffset: status.urgent ? 200 : status.muted ? -50 : 50,
      });

      marker.bindTooltip(
        `<div class="nsm-tooltip-inner">
          <div class="nsm-tooltip-top">
            <span class="nsm-tooltip-id">#${escapeHtml(issue.id)}</span>
            <span class="nsm-tooltip-status">${escapeHtml(status.label)}</span>
          </div>
          <div class="nsm-tooltip-title">${title}</div>
          <div class="nsm-tooltip-meta">${loc ? `${loc} · ` : ''}${supports} ${supports === 1 ? 'support' : 'supports'}</div>
        </div>`,
        {
          direction: 'top',
          offset: [0, -4],
          opacity: 1,
          className: 'nsm-tooltip',
        }
      );

      marker.on('click', () => onSelectIssue?.(issue));
      marker.on('mouseover', () => setHoveredId(issue.id));
      marker.on('mouseout', () => {
        setHoveredId((prev) => (String(prev) === String(issue.id) ? null : prev));
      });

      marker.addTo(layer);
      markersByIdRef.current.set(String(issue.id), { marker, issue, idx });
    });

    if (!didInitialFitRef.current && mappedIssues.length > 0) {
      didInitialFitRef.current = true;
      if (mappedIssues.length === 1) {
        map.setView(mappedIssues[0].coords, 15);
      } else {
        const bounds = L.latLngBounds(mappedIssues.map((m) => m.coords));
        map.fitBounds(bounds, {
          paddingTopLeft: [window.innerWidth >= 1024 ? 360 : 40, 90],
          paddingBottomRight: [60, 60],
          maxZoom: 15,
        });
      }
    }
  }, [mappedIssues, onSelectIssue]);

  useEffect(() => {
    markersByIdRef.current.forEach(({ marker, issue, idx }, key) => {
      const active = hoveredId !== null && String(hoveredId) === key;
      marker.setIcon(createPinIcon(issue, active, 0));
      const status = getStatusMeta(issue.status);
      marker.setZIndexOffset(
        active ? 500 : status.urgent ? 200 : status.muted ? -50 : 50 + idx
      );
    });
  }, [hoveredId]);

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('Location is not supported in this browser.', 'error');
      return;
    }

    if (userLocation && mapRef.current) {
      mapRef.current.flyTo([userLocation.lat, userLocation.lng], 15, {
        duration: 0.6,
      });
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLoc = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setUserLocation(nextLoc);
        setLocating(false);
        mapRef.current?.flyTo([nextLoc.lat, nextLoc.lng], 15, {
          duration: 0.8,
        });
        showToast('Centered on your current location.', 'success');
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          showToast('Location permission denied in browser.', 'error');
        } else if (err.code === 3) {
          showToast('Location request timed out. Try again.', 'error');
        } else {
          showToast('Could not detect your location right now.', 'error');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    if (mappedIssues.length === 0) {
      map.flyTo(DEFAULT_CENTER, 14, { duration: 0.7 });
      return;
    }
    if (mappedIssues.length === 1) {
      map.flyTo(mappedIssues[0].coords, 16, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(mappedIssues.map((m) => m.coords));
    const leftPad = window.innerWidth >= 1024 && panelOpen ? 360 : 48;
    map.flyToBounds(bounds, {
      paddingTopLeft: [leftPad, 96],
      paddingBottomRight: [64, 64],
      maxZoom: 16,
      duration: 0.75,
    });
  };

  const handleListHover = (issue) => {
    setHoveredId(issue.id);
    const coords = getCoords(issue);
    const map = mapRef.current;
    if (coords && map && !map.getBounds().contains(coords)) {
      map.panTo(coords, { animate: true, duration: 0.45 });
    }
  };

  const handleCardSelect = (issue) => {
    setMobileSheetOpen(false);
    const coords = getCoords(issue);
    if (coords && mapRef.current) {
      mapRef.current.flyTo(coords, Math.max(mapRef.current.getZoom(), 15), {
        duration: 0.5,
      });
    }
    onSelectIssue?.(issue);
  };

  const renderIssueList = () => (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-4 border-b border-[#EFEBE2] space-y-3 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#2E261F] leading-none">
              City Map
            </h1>
            <p className="text-[12px] font-medium text-[#7A6D60] mt-1 tabular-nums">
              {mappedIssues.length} {mappedIssues.length === 1 ? 'pin' : 'pins'} shown
              {urgentCount > 0 ? ` · ${urgentCount} urgent` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label="Collapse list panel"
            className="hidden lg:flex w-8 h-8 rounded-full bg-[#F3EFE6] hover:bg-[#E7E1D4] text-[#5C4B3E] items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobileSheetOpen(false)}
            aria-label="Close list"
            className="lg:hidden flex w-8 h-8 rounded-full bg-[#F3EFE6] text-[#5C4B3E] items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="inline-flex w-full p-1 rounded-full bg-[#F3EFE6]">
          {[
            { id: 'all', label: 'All reports', count: issues.length },
            { id: 'mine', label: 'Only mine', count: mineIssues.length },
          ].map((opt) => {
            const active = scope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-full text-[11.5px] font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FAF9F6] text-[#2E261F] shadow-[0_1px_5px_rgba(46,38,31,0.12)]'
                    : 'text-[#7A6D60] hover:text-[#2E261F]'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`text-[10.5px] tabular-nums ${
                    active ? 'text-[#7A6D60]' : 'text-[#9A8E80]'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8E8173] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search street, #id, issue..."
            className="w-full rounded-full bg-[#F3EFE6] focus:bg-white border border-transparent focus:border-[#CEC4B4] pl-8 pr-8 py-2 text-[12.5px] font-medium text-[#2E261F] placeholder:text-[#8E8173] focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A7F72] hover:text-[#2E261F] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1">
          {STATUS_FILTERS.map((sf) => {
            const active = statusFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#4A3B31] text-[#FAF9F6]'
                    : 'bg-[#F3EFE6] text-[#6B5E52] hover:bg-[#E7E1D4]'
                }`}
              >
                {sf.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
        {filteredIssues.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <MapPin className="w-5 h-5 text-[#A38D74] mx-auto" />
            <p className="text-[13px] font-bold text-[#3F3128]">
              {scope === 'mine' ? 'No reports under your account' : 'No matching reports'}
            </p>
            <p className="text-[12px] text-[#8A7E70]">
              {scope === 'mine'
                ? 'Switch to All reports or log a new civic issue.'
                : 'Try switching category or clearing search.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setCategory('All');
                setStatusFilter('all');
                setQuery('');
              }}
              className="mt-1 px-3.5 py-1.5 rounded-full bg-[#EFEBE2] text-[11px] font-bold text-[#3F3128] cursor-pointer"
            >
              Show all reports
            </button>
          </div>
        ) : (
          filteredIssues.map((issue) => {
            const cat = CATEGORY_CONFIG[issue.category] || CATEGORY_CONFIG['Public Space'];
            const Icon = cat.icon;
            const status = getStatusMeta(issue.status);
            const title = getDisplayTitle(issue);
            const supports = Number(issue.supports ?? 1);
            const hasPin = getCoords(issue) !== null;
            const active = hoveredId !== null && String(hoveredId) === String(issue.id);

            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => handleCardSelect(issue)}
                onMouseEnter={() => handleListHover(issue)}
                onMouseLeave={() =>
                  setHoveredId((prev) => (String(prev) === String(issue.id) ? null : prev))
                }
                className={`w-full text-left rounded-[18px] p-3 border transition-all cursor-pointer ${
                  active
                    ? 'bg-white border-[#C9BFAF] shadow-[0_6px_18px_-10px_rgba(46,38,31,0.22)]'
                    : 'bg-[#FAF9F6] hover:bg-white border-[#ECE6DA]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${cat.bg} ${cat.fg}`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={2} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-bold text-[#8A7E70] tabular-nums">
                        #{issue.id}
                        {!hasPin ? ' · no pin' : ''}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${status.pill}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
                        {status.label}
                      </span>
                    </div>

                    <p className="text-[13px] font-bold text-[#2E261F] leading-snug mt-1 truncate">
                      {title}
                    </p>

                    <div className="flex items-center justify-between gap-2 mt-1.5 text-[11px] font-medium text-[#7A6D60]">
                      <span className="truncate">
                        {issue.location || 'Pinned location'}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                        <ThumbsUp className="w-3 h-3 text-[#A38D74]" />
                        {supports}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      <div className="px-4 py-3 border-t border-[#EFEBE2] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-medium text-[#8A7E70] truncate">
          {unmappedCount > 0
            ? `${unmappedCount} without coordinates`
            : 'Click any pin to open details'}
        </span>
        {onNewReport && (
          <button
            type="button"
            onClick={onNewReport}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            Report
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="relative w-full h-[calc(100vh-4rem)] md:h-screen overflow-hidden bg-[#EAE5D9] isolate">
      <style>{`
        @keyframes nsmPinIn {
          0% { transform: translateY(-10px) scale(0.72); opacity: 0; }
          70% { transform: translateY(2px) scale(1.06); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes nsmPulse {
          0% { transform: translate(-50%, -50%) scale(0.75); opacity: 0.72; }
          100% { transform: translate(-50%, -50%) scale(1.85); opacity: 0; }
        }
        @keyframes nsmGpsPulse {
          0% { transform: translate(-50%, -50%) scale(0.6); opacity: 0.7; }
          100% { transform: translate(-50%, -50%) scale(2.4); opacity: 0; }
        }
        @keyframes nsmToastIn {
          from { opacity: 0; transform: translate(-50%, 8px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .nsm-pin-host, .nsm-gps-host {
          background: transparent;
          border: none;
        }
        .nsm-pin-wrap {
          position: relative;
          width: 38px;
          height: 44px;
          display: flex;
          flex-direction: column;
          align-items: center;
          transform-origin: 50% 94%;
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;
          animation: nsmPinIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) backwards;
          cursor: pointer;
        }
        .nsm-pin-wrap.is-muted {
          opacity: 0.82;
        }
        .nsm-pin-wrap.is-active {
          transform: scale(1.22) translateY(-3px);
          opacity: 1;
        }
        .nsm-pin-pulse {
          position: absolute;
          left: 50%;
          top: 17px;
          width: 34px;
          height: 34px;
          border-radius: 9999px;
          border: 2px solid #C94A38;
          pointer-events: none;
          animation: nsmPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .nsm-pin-body {
          position: relative;
          z-index: 2;
          width: 32px;
          height: 32px;
          border-radius: 9999px;
          border: 2.5px solid #FAF9F6;
          box-shadow: 0 5px 14px rgba(46, 38, 31, 0.28);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #FAF9F6;
          transition: background-color 0.2s ease;
        }
        .nsm-pin-icon {
          width: 15px;
          height: 15px;
        }
        .nsm-pin-tip {
          position: relative;
          z-index: 1;
          width: 0;
          height: 0;
          margin-top: -2px;
          border-left: 6px solid transparent;
          border-right: 6px solid transparent;
          border-top: 8px solid #4A3B31;
          transition: border-top-color 0.2s ease;
        }
        .nsm-gps-wrap {
          position: relative;
          width: 28px;
          height: 28px;
        }
        .nsm-gps-pulse {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 18px;
          height: 18px;
          border-radius: 9999px;
          background: rgba(74, 108, 130, 0.35);
          animation: nsmGpsPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .nsm-gps-dot {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 14px;
          height: 14px;
          border-radius: 9999px;
          background: #4A6C82;
          border: 3px solid #FAF9F6;
          box-shadow: 0 2px 8px rgba(46, 38, 31, 0.32);
          transform: translate(-50%, -50%);
        }
        .nsm-toast {
          animation: nsmToastIn 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .leaflet-tooltip.nsm-tooltip {
          background: rgba(250, 249, 246, 0.96);
          backdrop-filter: blur(8px);
          border: 1px solid #DFD6C7;
          border-radius: 16px;
          padding: 0;
          box-shadow: 0 10px 26px -10px rgba(46, 38, 31, 0.28);
          color: #2E261F;
        }
        .leaflet-tooltip.nsm-tooltip::before {
          border-top-color: rgba(250, 249, 246, 0.96);
        }
        .nsm-tooltip-inner {
          padding: 9px 12px;
          min-width: 165px;
          max-width: 230px;
          white-space: normal;
          font-family: inherit;
        }
        .nsm-tooltip-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 2px;
        }
        .nsm-tooltip-id {
          font-size: 10.5px;
          font-weight: 800;
          color: #8A7E70;
        }
        .nsm-tooltip-status {
          font-size: 10px;
          font-weight: 700;
          color: #5C4B3E;
        }
        .nsm-tooltip-title {
          font-size: 12.5px;
          font-weight: 800;
          color: #2E261F;
          line-height: 1.25;
        }
        .nsm-tooltip-meta {
          font-size: 11px;
          font-weight: 500;
          color: #7A6D60;
          margin-top: 3px;
        }
        @media (prefers-reduced-motion: reduce) {
          .nsm-pin-wrap, .nsm-pin-pulse, .nsm-gps-pulse, .nsm-toast {
            animation: none !important;
          }
        }
      `}</style>

      <div ref={mapContainerRef} className="absolute inset-0 z-0" />

      <div
        className={`hidden lg:flex flex-col absolute top-4 bottom-4 left-4 z-[420] w-[328px] bg-[#FAF9F6]/94 backdrop-blur-md border border-[#E2DACB] rounded-[26px] shadow-[0_14px_38px_-16px_rgba(46,38,31,0.28)] overflow-hidden transition-transform duration-300 ${
          panelOpen ? 'translate-x-0' : '-translate-x-[360px]'
        }`}
      >
        {renderIssueList()}
      </div>

      {!panelOpen && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="hidden lg:inline-flex items-center gap-2 absolute top-4 left-4 z-[420] px-4 py-2.5 rounded-full bg-[#FAF9F6]/95 hover:bg-white backdrop-blur-md border border-[#E2DACB] shadow-md text-[12.5px] font-bold text-[#2E261F] transition-colors cursor-pointer"
        >
          <span>Reports ({filteredIssues.length})</span>
          <ChevronRight className="w-4 h-4 text-[#7A6D60]" />
        </button>
      )}

      <div
        className={`absolute top-4 right-4 left-4 z-[410] flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pointer-events-none transition-all duration-300 ${
          panelOpen ? 'lg:left-[360px]' : 'lg:left-[170px]'
        } lg:right-20`}
      >
        <div className="pointer-events-auto inline-flex items-center p-1 rounded-full bg-[#FAF9F6]/94 backdrop-blur-md border border-[#E2DACB] shadow-[0_4px_14px_-8px_rgba(46,38,31,0.28)] shrink-0 mr-1">
          {[
            { id: 'all', label: 'All' },
            { id: 'mine', label: 'Mine' },
          ].map((opt) => {
            const active = scope === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScope(opt.id)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#4A3B31] text-[#FAF9F6]'
                    : 'text-[#6B5E52] hover:text-[#2E261F]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="hidden sm:block h-5 w-px bg-[#CFC6B8]/70 shrink-0 mr-1" />

        {CATEGORIES.map((catName) => {
          const active = category === catName;
          const cfg = CATEGORY_CONFIG[catName];
          return (
            <button
              key={catName}
              type="button"
              onClick={() => setCategory(catName)}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-bold whitespace-nowrap backdrop-blur-md border shadow-[0_4px_14px_-8px_rgba(46,38,31,0.28)] transition-all cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#4A3B31] border-[#4A3B31] text-[#FAF9F6]'
                  : 'bg-[#FAF9F6]/92 hover:bg-white border-[#E2DACB] text-[#4A3B31]'
              }`}
            >
              {cfg && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#FAF9F6' : cfg.color }}
                />
              )}
              <span>{catName}</span>
              <span
                className={`text-[10.5px] tabular-nums ${
                  active ? 'text-[#FAF9F6]/75' : 'text-[#8A7E70]'
                }`}
              >
                {categoryCounts[catName] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <div className="absolute top-16 lg:top-4 right-4 z-[420] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={locating}
          title={userLocation ? 'Center on my location' : 'Locate me using GPS'}
          aria-label="Locate me"
          className={`w-10 h-10 rounded-full backdrop-blur-md border shadow-sm flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-75 ${
            userLocation
              ? 'bg-[#4A6C82] border-[#4A6C82] text-[#FAF9F6]'
              : 'bg-[#FAF9F6]/94 hover:bg-white border-[#DFD6C7] text-[#4A3B31]'
          }`}
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LocateFixed className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowHotspots((prev) => !prev)}
          title={showHotspots ? 'Hide hotspot zones' : 'Show hotspot zones'}
          aria-label="Toggle hotspot density rings"
          className={`w-10 h-10 rounded-full backdrop-blur-md border shadow-sm flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer ${
            showHotspots
              ? 'bg-[#C94A38] border-[#C94A38] text-[#FAF9F6]'
              : 'bg-[#FAF9F6]/94 hover:bg-white border-[#DFD6C7] text-[#4A3B31]'
          }`}
        >
          <Flame className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() =>
            setMapTone((prev) => (prev === 'warm' ? 'crisp' : 'warm'))
          }
          title={mapTone === 'warm' ? 'Switch to crisp tiles' : 'Switch to warm tiles'}
          aria-label="Toggle map style"
          className="w-10 h-10 rounded-full bg-[#FAF9F6]/94 hover:bg-white backdrop-blur-md border border-[#DFD6C7] text-[#4A3B31] shadow-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Layers className="w-4 h-4" />
        </button>

        <div className="flex flex-col rounded-full bg-[#FAF9F6]/94 backdrop-blur-md border border-[#DFD6C7] shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom in"
            className="w-10 h-9 hover:bg-white text-[#4A3B31] flex items-center justify-center border-b border-[#E8E1D4] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom out"
            className="w-10 h-9 hover:bg-white text-[#4A3B31] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" strokeWidth={2.4} />
          </button>
        </div>

        <button
          type="button"
          onClick={handleFitAll}
          title="Fit all visible pins"
          aria-label="Fit all visible pins"
          className="w-10 h-10 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] shadow-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {geoToast && (
        <div
          role="status"
          className={`nsm-toast absolute bottom-20 lg:bottom-6 left-1/2 z-[430] px-4 py-2 rounded-full border backdrop-blur-md shadow-md text-[12px] font-bold whitespace-nowrap ${
            geoToast.tone === 'error'
              ? 'bg-[#F9EAE7]/95 border-[#E6C5BE] text-[#9A3324]'
              : 'bg-[#FAF9F6]/96 border-[#DFD6C7] text-[#2E261F]'
          }`}
        >
          {geoToast.message}
        </div>
      )}

      <div className="hidden lg:flex items-center gap-2.5 absolute bottom-4 right-4 z-[410] px-3.5 py-2 rounded-full bg-[#FAF9F6]/92 backdrop-blur-md border border-[#E2DACB] shadow-sm text-[11px] font-bold text-[#5C4B3E]">
        <span className="tabular-nums">Zoom {liveZoom}×</span>
        <span className="text-[#C8BFAF]">·</span>
        <span className="capitalize">{mapTone}</span>
        {scope === 'mine' && (
          <>
            <span className="text-[#C8BFAF]">·</span>
            <span className="text-[#4A3B31]">Mine only</span>
          </>
        )}
        {showHotspots && (
          <>
            <span className="text-[#C8BFAF]">·</span>
            <span className="text-[#C94A38]">Hotspots on</span>
          </>
        )}
      </div>

      <div className="lg:hidden absolute bottom-4 inset-x-4 z-[420] flex justify-center">
        <button
          type="button"
          onClick={() => setMobileSheetOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-[12.5px] font-bold shadow-[0_8px_22px_-6px_rgba(46,38,31,0.45)] cursor-pointer"
        >
          <ChevronUp className="w-4 h-4" />
          <span>
            {filteredIssues.length}{' '}
            {filteredIssues.length === 1 ? 'report' : 'reports'} in view
          </span>
        </button>
      </div>

      {mobileSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-[55] flex items-end">
          <div
            onClick={() => setMobileSheetOpen(false)}
            className="absolute inset-0 bg-[#2E261F]/30 backdrop-blur-[4px]"
          />
          <div className="relative z-10 w-full h-[74vh] bg-[#FAF9F6] rounded-t-[28px] border-t border-[#E2DACB] shadow-2xl overflow-hidden flex flex-col">
            {renderIssueList()}
          </div>
        </div>
      )}
    </div>
  );
}
