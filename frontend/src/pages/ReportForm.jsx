import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Camera,
  MapPin,
  Crosshair,
  Mic,
  MicOff,
  AlertTriangle,
  ThumbsUp,
  Sparkles,
  Check,
  X,
  Trash2,
  Construction,
  Lightbulb,
  Droplets,
  Trees,
  Loader2,
  Navigation,
  Keyboard,
  ImageDown,
  ShieldCheck,
  Users,
  ArrowRight,
} from 'lucide-react';
import { CATEGORIES } from '../lib/sampleData';
import { compressToWebP } from '../lib/compressPhoto';
import { isSafariBrowser, useBanglaVoice } from '../hooks/useBanglaVoice';
import { apiFetch } from '../lib/api';
import { upsertLocalReport } from '../lib/localReports';

const CATEGORY_META = {
  Road: { icon: Construction, hint: 'Potholes, cracks & footpaths' },
  Waste: { icon: Trash2, hint: 'Overflowing bins & dumping' },
  Streetlight: { icon: Lightbulb, hint: 'Dark spots & broken poles' },
  'Water / Drain': { icon: Droplets, hint: 'Blocked drains & waterlogging' },
  'Public Space': { icon: Trees, hint: 'Parks, benches & gates' },
};

const KEYWORD_MAP = [
  {
    category: 'Waste',
    words: ['garbage', 'trash', 'waste', 'bin', 'dump', 'smell', 'ময়লা', 'আবর্জনা', 'ডাস্টবিন', 'দুর্গন্ধ'],
  },
  {
    category: 'Road',
    words: ['road', 'pothole', 'broken', 'crack', 'street', 'footpath', 'রাস্তা', 'গর্ত', 'ভাঙা', 'সড়ক'],
  },
  {
    category: 'Water / Drain',
    words: ['drain', 'water', 'flood', 'clog', 'waterlogging', 'sewer', 'পানি', 'ড্রেন', 'জলাবদ্ধতা', 'নালা'],
  },
  {
    category: 'Streetlight',
    words: ['light', 'lamp', 'dark', 'bulb', 'pole', 'street light', 'আলো', 'বাতি', 'অন্ধকার', 'লাইট'],
  },
  {
    category: 'Public Space',
    words: ['park', 'bench', 'playground', 'tree', 'gate', 'পার্ক', 'বেঞ্চ', 'মাঠ', 'গাছ'],
  },
];

// Instant local Dhaka suggestions (works offline & alongside live OpenStreetMap search)
const DHAKA_PLACES = [
  { label: 'Azimpur, Dhaka', sub: 'Lalbagh Zone, Dhaka', bn: 'আজিমপুর ঢাকা', lat: 23.7294, lng: 90.3863 },
  { label: 'Azimpur Bus Stand, Dhaka', sub: 'Azimpur Road, Dhaka', bn: 'আজিমপুর বাস স্ট্যান্ড', lat: 23.7266, lng: 90.3855 },
  { label: 'Azimpur Colony, Dhaka', sub: 'Staff Quarter, Azimpur, Dhaka', bn: 'আজিমপুর কলোনি', lat: 23.7305, lng: 90.3879 },
  { label: 'Azimpur Girls School Road, Dhaka', sub: 'Azimpur, Dhaka', bn: 'আজিমপুর গার্লস স্কুল', lat: 23.7283, lng: 90.3876 },
  { label: 'Azimpur Graveyard, Dhaka', sub: 'New Market / Azimpur, Dhaka', bn: 'আজিমপুর কবরস্থান', lat: 23.7289, lng: 90.3842 },
  { label: 'Lalbagh, Dhaka', sub: 'Old Dhaka, Dhaka 1211', bn: 'লালবাগ ঢাকা', lat: 23.7195, lng: 90.3885 },
  { label: 'Lalbagh Fort, Dhaka', sub: 'Lalbagh Road, Old Dhaka', bn: 'লালবাগ কেল্লা', lat: 23.7189, lng: 90.3881 },
  { label: 'Lalbagh Shahi Mosque, Dhaka', sub: 'Lalbagh, Old Dhaka', bn: 'লালবাগ শাহী মসজিদ', lat: 23.7176, lng: 90.3872 },
  { label: 'Chawkbazar, Dhaka', sub: 'Old Dhaka, Dhaka 1211', bn: 'চকবাজার ঢাকা', lat: 23.7166, lng: 90.3961 },
  { label: 'New Market, Dhaka', sub: 'Mirpur Road, Dhaka 1205', bn: 'নিউমার্কেট ঢাকা', lat: 23.7336, lng: 90.3846 },
  { label: 'Nilkhet, Dhaka', sub: 'Dhaka University Area, Dhaka', bn: 'নীলক্ষেত ঢাকা', lat: 23.7331, lng: 90.3867 },
  { label: 'Dhanmondi, Dhaka', sub: 'Dhanmondi R/A, Dhaka 1209', bn: 'ধানমন্ডি ঢাকা', lat: 23.7461, lng: 90.3742 },
  { label: 'Dhanmondi 27, Dhaka', sub: 'Mirpur Road, Dhanmondi', bn: 'ধানমন্ডি ২৭', lat: 23.7551, lng: 90.3721 },
  { label: 'Science Lab, Dhaka', sub: 'Dhanmondi / Elephant Road', bn: 'সায়েন্স ল্যাব ঢাকা', lat: 23.7389, lng: 90.3834 },
  { label: 'Shahbagh, Dhaka', sub: 'Ramna, Dhaka 1000', bn: 'শাহবাগ ঢাকা', lat: 23.7382, lng: 90.3958 },
  { label: 'TSC, Dhaka University', sub: 'Shahbagh, Dhaka', bn: 'টিএসসি ঢাকা বিশ্ববিদ্যালয়', lat: 23.7324, lng: 90.3956 },
  { label: 'Farmgate, Dhaka', sub: 'Tejgaon, Dhaka 1215', bn: 'ফার্মগেট ঢাকা', lat: 23.7571, lng: 90.3901 },
  { label: 'Karwan Bazar, Dhaka', sub: 'Tejgaon, Dhaka 1215', bn: 'কারওয়ান বাজার ঢাকা', lat: 23.7511, lng: 90.3929 },
  { label: 'Mohammadpur, Dhaka', sub: 'Mohammadpur, Dhaka 1207', bn: 'মোহাম্মদপুর ঢাকা', lat: 23.7658, lng: 90.3584 },
  { label: 'Mirpur 10, Dhaka', sub: 'Mirpur, Dhaka 1216', bn: 'মিরপুর ১০ ঢাকা', lat: 23.8069, lng: 90.3687 },
  { label: 'Mirpur 1, Dhaka', sub: 'Mirpur, Dhaka 1216', bn: 'মিরপুর ১ ঢাকা', lat: 23.7956, lng: 90.3537 },
  { label: 'Banani, Dhaka', sub: 'Banani, Dhaka 1213', bn: 'বনানী ঢাকা', lat: 23.7937, lng: 90.4066 },
  { label: 'Gulshan 1, Dhaka', sub: 'Gulshan, Dhaka 1212', bn: 'গুলশান ১ ঢাকা', lat: 23.7788, lng: 90.4161 },
  { label: 'Gulshan 2, Dhaka', sub: 'Gulshan, Dhaka 1212', bn: 'গুলশান ২ ঢাকা', lat: 23.7946, lng: 90.4143 },
  { label: 'Uttara Sector 7, Dhaka', sub: 'Uttara, Dhaka 1230', bn: 'উত্তরা সেক্টর ৭ ঢাকা', lat: 23.8726, lng: 90.3982 },
  { label: 'Motijheel, Dhaka', sub: 'Commercial Area, Dhaka 1000', bn: 'মতিঝিল ঢাকা', lat: 23.7330, lng: 90.4172 },
  { label: 'Jatrabari, Dhaka', sub: 'Demra Road, Dhaka 1204', bn: 'যাত্রাবাড়ী ঢাকা', lat: 23.7104, lng: 90.4349 },
  { label: 'Sadarghat, Dhaka', sub: 'Buriganga Riverfront, Old Dhaka', bn: 'সদরঘাট ঢাকা', lat: 23.7069, lng: 90.4117 },
  { label: 'Wari, Dhaka', sub: 'Old Dhaka, Dhaka 1203', bn: 'ওয়ারী ঢাকা', lat: 23.7161, lng: 90.4167 },
  { label: 'Bashundhara R/A, Dhaka', sub: 'Vatara, Dhaka 1229', bn: 'বসুন্ধরা আবাসিক এলাকা', lat: 23.8191, lng: 90.4526 },
  { label: 'Badda, Dhaka', sub: 'Gulshan Thana, Dhaka 1212', bn: 'বাড্ডা ঢাকা', lat: 23.7805, lng: 90.4267 },
  { label: 'Rampura, Dhaka', sub: 'Rampura, Dhaka 1219', bn: 'রামপুরা ঢাকা', lat: 23.7612, lng: 90.4208 },
  { label: 'Khilgaon, Dhaka', sub: 'Khilgaon, Dhaka 1219', bn: 'খিলগাঁও ঢাকা', lat: 23.7518, lng: 90.4258 },
  { label: 'Malibagh, Dhaka', sub: 'Shantinagar / Malibagh, Dhaka', bn: 'মালিবাগ ঢাকা', lat: 23.7484, lng: 90.4115 },
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function detectCategory(text) {
  const lower = (text || '').toLowerCase();
  for (const entry of KEYWORD_MAP) {
    if (entry.words.some((w) => lower.includes(w))) {
      return entry.category;
    }
  }
  return null;
}

function getDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestLocalPlace(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const place of DHAKA_PLACES) {
    const d = getDistanceMeters(lat, lng, place.lat, place.lng);
    if (d < bestDist) {
      bestDist = d;
      best = place;
    }
  }
  return best && bestDist <= 2500 ? best.label : null;
}

function formatNominatimItem(item) {
  const addr = item.address || {};
  const primary =
    item.name ||
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.road ||
    addr.town ||
    addr.village ||
    (item.display_name || '').split(',')[0].trim();

  const city =
    addr.city ||
    addr.town ||
    addr.state_district ||
    addr.county ||
    addr.state ||
    '';

  const area =
    addr.suburb ||
    addr.neighbourhood ||
    addr.quarter ||
    addr.city_district ||
    '';

  const labelParts = [primary];
  if (city && !primary.toLowerCase().includes(city.toLowerCase())) {
    labelParts.push(city);
  }
  const label = labelParts.filter(Boolean).join(', ');

  const subParts = [area, city, addr.postcode].filter(
    (p) => p && !label.toLowerCase().includes(p.toLowerCase())
  );
  const fallbackSub = (item.display_name || '')
    .split(',')
    .slice(1, 4)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(', ');

  return {
    id: `osm-${item.place_id}`,
    label: label || primary || 'Selected location',
    sub: subParts.join(', ') || fallbackSub || 'Bangladesh',
    lat: Number(Number(item.lat).toFixed(6)),
    lng: Number(Number(item.lon).toFixed(6)),
    source: 'osm',
  };
}

function formatReverseAddress(data, lat, lng) {
  const addr = data?.address || {};
  const parts = [
    addr.road || addr.amenity || addr.building,
    addr.neighbourhood || addr.quarter || addr.suburb || addr.residential,
    addr.city_district || addr.city || addr.town || addr.village,
  ]
    .map((p) => (p || '').trim())
    .filter(Boolean);

  const unique = [];
  for (const part of parts) {
    if (!unique.some((u) => u.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
  }

  if (unique.length > 0) {
    return unique.slice(0, 3).join(', ');
  }
  if (data?.display_name) {
    return data.display_name
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .join(', ');
  }
  return findNearestLocalPlace(lat, lng) || `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

async function fetchNominatimReverse(lat, lng, timeoutMs = 6000, externalSignal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`;
    const res = await fetch(revUrl, { signal: controller.signal });
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = await res.json();
    return formatReverseAddress(data, lat, lng);
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

function requestCurrentPosition(options) {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function highlightMatch(text, query) {
  const q = (query || '').trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-extrabold text-[#2E261F] underline decoration-[#C94A38]/40 decoration-2 underline-offset-2">
        {text.slice(idx, idx + q.length)}
      </span>
      {text.slice(idx + q.length)}
    </>
  );
}

function createPinIcon() {
  return L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#C94A38;transform:rotate(-45deg);border:3px solid #FAF9F6;box-shadow:0 4px 10px rgba(63,49,40,0.35);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
  });
}

export default function ReportForm({
  initialCategory = 'Waste',
  existingIssues = [],
  user,
  onSubmitted,
  onSupportDuplicate,
  onRequireLogin,
}) {
  const [category, setCategory] = useState(initialCategory);
  const [suggestedCat, setSuggestedCat] = useState(null);
  const [issueTitle, setIssueTitle] = useState('');
  const [description, setDescription] = useState('');
  const [locationText, setLocationText] = useState('');
  const [coords, setCoords] = useState({ lat: 23.7195, lng: 90.3885 });
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoStats, setPhotoStats] = useState(null);
  const [compressing, setCompressing] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [resolvingPin, setResolvingPin] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState(null);

  // Autocomplete & typewriter states
  const [suggestions, setSuggestions] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isTypingLocation, setIsTypingLocation] = useState(false);
  const [selectedPlaceName, setSelectedPlaceName] = useState('');

  const textareaRef = useRef(null);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const locationBoxRef = useRef(null);
  const skipSearchRef = useRef(false);
  const typingTimerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortRef = useRef(null);
  const revAbortRef = useRef(null);
  const reverseFillRef = useRef(null);

  const safari = isSafariBrowser();

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const stopTypingAnimation = () => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    setIsTypingLocation(false);
  };

  const typeLocationAnimated = (fullText, onDone) => {
    stopTypingAnimation();
    skipSearchRef.current = true;
    setDropdownOpen(false);
    setSuggestions([]);
    setActiveIndex(-1);

    const target = (fullText || '').trim();
    if (!target) {
      onDone?.();
      return;
    }

    setIsTypingLocation(true);
    setLocationText('');

    let index = 0;
    const stepMs = target.length > 42 ? 22 : 34;

    typingTimerRef.current = setInterval(() => {
      index += 1;
      setLocationText(target.slice(0, index));
      if (index >= target.length) {
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
        setIsTypingLocation(false);
        onDone?.();
      }
    }, stepMs);
  };

  const bindPinPopup = (label) => {
    if (!markerRef.current || !label) return;
    markerRef.current
      .bindPopup(
        `<div style="font-family:Nunito,sans-serif;font-size:12px;font-weight:700;color:#2E261F;">${escapeHtml(label)}</div>`,
        { closeButton: false, offset: [0, -22] }
      )
      .openPopup();
  };

  const focusMapLocation = (lat, lng, zoom = 16, popupLabel = '', accuracy = 0) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    setCoords({ lat: cleanLat, lng: cleanLng });

    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([cleanLat, cleanLng]);
      mapRef.current.flyTo([cleanLat, cleanLng], zoom, {
        animate: true,
        duration: 0.9,
      });

      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }

      if (accuracy > 0) {
        accuracyCircleRef.current = L.circle([cleanLat, cleanLng], {
          radius: Math.min(accuracy, 450),
          color: '#C94A38',
          weight: 1.5,
          fillColor: '#C94A38',
          fillOpacity: 0.14,
        }).addTo(mapRef.current);
      }

      if (popupLabel) {
        bindPinPopup(popupLabel);
        mapRef.current.once('moveend', () => {
          bindPinPopup(popupLabel);
        });
      } else {
        markerRef.current.closePopup();
      }
    }
  };

  const reverseGeocodeAndFill = async (lat, lng) => {
    if (revAbortRef.current) revAbortRef.current.abort();
    const controller = new AbortController();
    revAbortRef.current = controller;

    setLocationError('');
    setResolvingPin(true);
    stopTypingAnimation();
    setDropdownOpen(false);

    let resolvedAddress = '';
    try {
      resolvedAddress = await fetchNominatimReverse(lat, lng, 6000, controller.signal);
    } catch (err) {
      if (err.name === 'AbortError') return;
      resolvedAddress =
        findNearestLocalPlace(lat, lng) || `Near ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    } finally {
      if (!controller.signal.aborted) setResolvingPin(false);
    }

    if (controller.signal.aborted) return;
    setSelectedPlaceName(resolvedAddress);
    bindPinPopup(resolvedAddress);
    typeLocationAnimated(resolvedAddress);
  };

  reverseFillRef.current = reverseGeocodeAndFill;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([coords.lat, coords.lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      const next = {
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      };
      setCoords(next);
      reverseFillRef.current?.(next.lat, next.lng);
    });

    map.on('click', (e) => {
      const next = {
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      };
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }
      marker.setLatLng([next.lat, next.lng]);
      setCoords(next);
      reverseFillRef.current?.(next.lat, next.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure full-width tiles render cleanly right after layout paint
    const sizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      clearTimeout(sizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, []);

  // Cleanup timers, abort controllers, object URLs on unmount
  useEffect(() => {
    return () => {
      stopTypingAnimation();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortRef.current) abortRef.current.abort();
      if (revAbortRef.current) revAbortRef.current.abort();
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (locationBoxRef.current && !locationBoxRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Live location autocomplete (instant Dhaka list + debounced OpenStreetMap Nominatim)
  useEffect(() => {
    if (skipSearchRef.current) return;

    const q = locationText.trim();
    if (q.length < 2) {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortRef.current) abortRef.current.abort();
      setSuggestions([]);
      setSearchingPlaces(false);
      setDropdownOpen(false);
      setActiveIndex(-1);
      return;
    }

    const lower = q.toLowerCase();
    const localMatches = DHAKA_PLACES.filter(
      (p) =>
        p.label.toLowerCase().includes(lower) ||
        p.sub.toLowerCase().includes(lower) ||
        (p.bn && p.bn.toLowerCase().includes(lower))
    )
      .slice(0, 5)
      .map((p, idx) => ({
        id: `local-${idx}-${p.label}`,
        label: p.label,
        sub: p.sub,
        lat: p.lat,
        lng: p.lng,
        source: 'local',
      }));

    setSuggestions(localMatches);
    setDropdownOpen(true);
    setActiveIndex(-1);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(async () => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearchingPlaces(true);

      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=bd&accept-language=en&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Search unavailable');
        const rows = await res.json();
        const osmMatches = Array.isArray(rows) ? rows.map(formatNominatimItem) : [];

        const merged = [...localMatches];
        for (const item of osmMatches) {
          const exists = merged.some(
            (m) =>
              m.label.toLowerCase() === item.label.toLowerCase() ||
              getDistanceMeters(m.lat, m.lng, item.lat, item.lng) < 120
          );
          if (!exists) merged.push(item);
        }

        if (!skipSearchRef.current) {
          setSuggestions(merged.slice(0, 7));
          setDropdownOpen(true);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSuggestions(localMatches);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingPlaces(false);
        }
      }
    }, 320);
  }, [locationText]);

  const handleLocationInputChange = (e) => {
    stopTypingAnimation();
    skipSearchRef.current = false;
    setSelectedPlaceName('');
    setLocationError('');
    setLocationText(e.target.value);
  };

  const handleSelectSuggestion = (place) => {
    stopTypingAnimation();
    skipSearchRef.current = true;
    setLocationText(place.label);
    setSelectedPlaceName(place.label);
    setDropdownOpen(false);
    setActiveIndex(-1);
    setLocationError('');
    setError('');
    focusMapLocation(place.lat, place.lng, 16, place.label, 0);
  };

  const handleLocationKeyDown = (e) => {
    if (!dropdownOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleClearLocation = () => {
    stopTypingAnimation();
    skipSearchRef.current = false;
    setLocationText('');
    setSelectedPlaceName('');
    setLocationError('');
    setSuggestions([]);
    setDropdownOpen(false);
  };

  const handleDescriptionChange = (val) => {
    setDescription(val);
    const match = detectCategory(val);
    setSuggestedCat(match && match !== category ? match : null);
  };

  const {
    toggle: toggleVoice,
    startWithLang,
    listening,
    voiceError,
    lastErrorCode,
    voiceLang,
    setVoiceLang,
    clearError: clearVoiceError,
    isSafari,
  } = useBanglaVoice((text) => {
    handleDescriptionChange(text);
  });

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setCompressing(true);

    try {
      const originalKB = (file.size / 1024).toFixed(1);
      const webpFile = await compressToWebP(file, 800, 20);
      const finalKB = (webpFile.size / 1024).toFixed(1);

      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoFile(webpFile);
      setPhotoPreview(URL.createObjectURL(webpFile));
      setPhotoStats({ originalKB, finalKB });
    } catch {
      setError('Could not process that photo. Try another image.');
    } finally {
      setCompressing(false);
    }
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    setPhotoStats(null);
  };

  const handleUseGPS = async () => {
    if (!navigator.geolocation) {
      setLocationError('GPS is not supported in this browser. Search or tap the map below.');
      return;
    }

    stopTypingAnimation();
    setDropdownOpen(false);
    setLocationError('');
    setError('');
    setGpsLoading(true);

    try {
      let pos;
      try {
        pos = await requestCurrentPosition({
          enableHighAccuracy: !safari,
          timeout: safari ? 8000 : 6000,
          maximumAge: 60000,
        });
      } catch (firstErr) {
        if (firstErr?.code === 2 || firstErr?.code === 3) {
          pos = await requestCurrentPosition({
            enableHighAccuracy: false,
            timeout: 12000,
            maximumAge: 300000,
          });
        } else {
          throw firstErr;
        }
      }

      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      const accuracy = pos.coords.accuracy || 60;

      focusMapLocation(lat, lng, 16, 'Your current location', accuracy);

      let resolvedAddress = '';
      try {
        resolvedAddress = await fetchNominatimReverse(lat, lng, 6000);
      } catch {
        resolvedAddress =
          findNearestLocalPlace(lat, lng) ||
          `Current location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      }

      setSelectedPlaceName(resolvedAddress);
      bindPinPopup(resolvedAddress);
      typeLocationAnimated(resolvedAddress);
    } catch (geoErr) {
      const code = geoErr?.code;
      if (code === 1) {
        setLocationError(
          safari
            ? 'Safari location permission blocked. Check: System Settings → Privacy & Security → Location Services → Safari ON, AND Safari → Settings → Websites → Location → Allow. (Or tap your area on the map below!)'
            : 'Location permission denied. Allow location in browser settings, or tap the map below.'
        );
      } else if (code === 2) {
        setLocationError(
          'Mac could not determine Wi-Fi location. Make sure Wi-Fi is ON, or tap your exact spot on the map below to auto-fill.'
        );
      } else if (code === 3) {
        setLocationError(
          'Location request timed out. Tap your exact spot on the map below or type your area above.'
        );
      } else {
        setLocationError(
          'Could not read your location. Tap your spot on the map below or search above.'
        );
      }
    } finally {
      setGpsLoading(false);
    }
  };

  const findLocalDuplicate = () => {
    const words = description
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);

    return existingIssues.find((issue) => {
      if (issue.status === 'Citizen confirmed / closed') return false;
      if (issue.category !== category) return false;
      const dist = getDistanceMeters(coords.lat, coords.lng, issue.lat, issue.lng);
      if (dist > 150) return false;
      const target = `${issue.title} ${issue.description}`.toLowerCase();
      return words.length === 0 || words.some((w) => target.includes(w));
    });
  };

  const submitIssue = async (forceDuplicate = false) => {
    setError('');

    if (user?.isGuest) {
      setError('Please sign in or register as a citizen to submit a report.');
      return;
    }
    if (description.trim().length < 5) {
      setError('Description must be at least 5 characters.');
      textareaRef.current?.focus();
      return;
    }
    if (!locationText.trim()) {
      setLocationError('Please enter, select, or tap an area on the map.');
      return;
    }

    if (!forceDuplicate) {
      const localDup = findLocalDuplicate();
      if (localDup) {
        setDuplicateMatch(localDup);
        return;
      }
    }

    setSubmitting(true);
    const areaShort = (locationText.trim().split(',')[0] || '').trim().slice(0, 28);
    const shortTitle =
      issueTitle.trim() ||
      (areaShort ? `${category} issue — ${areaShort}` : `${category} issue`);

    const formData = new FormData();
    formData.append('title', shortTitle);
    formData.append('category', category);
    formData.append('description', description.trim());
    formData.append('location', locationText.trim());
    formData.append('lat', String(coords.lat));
    formData.append('lng', String(coords.lng));
    if (forceDuplicate) formData.append('force', 'true');
    if (photoFile) formData.append('photo', photoFile);

    try {
      const res = await apiFetch('/issues', {
        method: 'POST',
        body: formData,
      });

      const created = res.issue || res.data || {
        id: Math.floor(1050 + Math.random() * 800),
        title: shortTitle,
        description: description.trim(),
        category,
        location: locationText.trim(),
        supports: 1,
        status: 'Submitted',
        timeLabel: 'Just now',
        group: 'today',
        isMine: true,
        lat: coords.lat,
        lng: coords.lng,
        photoUrl: photoPreview || '',
      };

      const savedCreated = {
        ...created,
        title: created.title || shortTitle,
        description: created.description || description.trim(),
        category: created.category || category,
        location: created.location || locationText.trim(),
        isMine: true,
        reporterId: created.reporterId || user?.id || '',
        reporterName: created.reporterName || user?.name || user?.username || '',
      };
      upsertLocalReport(savedCreated, { isLocal: false });
      setDuplicateMatch(null);
      onSubmitted(savedCreated, false);
    } catch (err) {
      if (err.status === 409) {
        const dup = err.data?.duplicate || err.data?.existingIssue || findLocalDuplicate();
        if (dup) {
          setDuplicateMatch(dup);
          return;
        }
      }

      if (err.status) {
        setError(err.message || 'Could not submit report.');
        return;
      }

      const localCreated = {
        id: Math.floor(1050 + Math.random() * 800),
        title: shortTitle,
        description: description.trim(),
        category,
        location: locationText.trim(),
        supports: 1,
        status: 'Submitted',
        timeLabel: 'Just now',
        group: 'today',
        isMine: true,
        lat: coords.lat,
        lng: coords.lng,
        photoUrl: photoPreview || '',
        simulated: true,
      };
      const savedLocal = {
        ...localCreated,
        isMine: true,
        isLocal: true,
        simulated: true,
        reporterId: user?.id || '',
        reporterName: user?.name || user?.username || '',
      };
      upsertLocalReport(savedLocal, { isLocal: true });
      setDuplicateMatch(null);
      onSubmitted(savedLocal, true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitIssue(false);
  };

  return (
    <div className="w-full px-5 sm:px-8 lg:px-10 py-6 pb-24 md:pb-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div>
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-[#FAF9F6] border border-[#D8D1C2] text-[10px] font-extrabold uppercase tracking-wider text-[#6B5F53]">
            New Citizen Report
          </span>
          <h1 className="font-display text-2xl sm:text-[30px] font-extrabold text-[#2E261F] leading-tight mt-2">
            Report a Problem
          </h1>
          <p className="text-xs sm:text-[13px] font-semibold text-[#6B5F53] mt-1">
            Describe the issue, choose a category on the side, and pin the exact spot on the map.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-full bg-[#FAF9F6] border border-[#E6E1D6] text-[11px] font-extrabold text-[#4A3B31]">
          <span className="w-2 h-2 rounded-full bg-[#C94A38]" />
          Selected: {category}
        </div>
      </div>

      {user?.isGuest && (
        <div className="mb-5 px-4 py-3 rounded-2xl bg-[#FDF4EB] border border-[#D8B692] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#7A4A1F]">
            You&apos;re browsing as Guest. Sign in to submit or support reports.
          </span>
          <button
            type="button"
            onClick={onRequireLogin}
            className="px-4 py-1.5 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            Sign In
          </button>
        </div>
      )}

      {error && (
        <div className="mb-5 flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#FDF0ED] border border-[#EBC0B8] text-[#A83828] text-xs font-bold">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleFormSubmit} className="space-y-5">
        {/* ROW 1: Main Details Card (Left) + Side Taupe Category Card (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT: Description + Photo Upload Card */}
          <section className="lg:col-span-8 order-2 lg:order-1 bg-[#FAF9F6] rounded-[28px] p-5 sm:p-7 border border-[#E6E1D6] shadow-[0_12px_32px_-16px_rgba(63,49,40,0.14)] flex flex-col justify-between gap-5">
            {/* Issue Title + Description + Voice */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-[#3F3128] mb-2">
                  Issue Title{' '}
                  <span className="font-semibold text-[#8A7F72]">
                    (short name · auto-named if empty)
                  </span>
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={issueTitle}
                  onChange={(e) => setIssueTitle(e.target.value)}
                  placeholder="e.g. Large potholes at corner / রাস্তায় বড় গর্ত"
                  className="w-full bg-[#EFECE5] border border-dashed border-[#BFB6A7] rounded-full px-4 py-2.5 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none focus:border-solid focus:border-[#85715C] focus:bg-white transition"
                />
              </div>
              <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <label className="text-xs font-extrabold text-[#3F3128]">
                  Issue Description <span className="text-[#C94A38]">*</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      clearVoiceError();
                      setVoiceLang(voiceLang === 'bn-BD' ? 'en-US' : 'bn-BD');
                    }}
                    title="Switch voice language"
                    className="px-2.5 py-1 rounded-full bg-[#F2EFE8] border border-[#DFDBD0] hover:bg-[#E7E1D5] text-[10px] font-extrabold text-[#6B5F53] transition cursor-pointer"
                  >
                    {voiceLang === 'bn-BD' ? 'BN' : 'EN'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                      listening
                        ? 'bg-[#C94A38] border-[#C94A38] text-white animate-pulse'
                        : 'bg-[#ECEAE2] border-[#C8C0B2] text-[#3F3128] hover:bg-[#E0DACD]'
                    }`}
                  >
                    {listening ? (
                      <MicOff className="w-3.5 h-3.5" />
                    ) : (
                      <Mic className="w-3.5 h-3.5" />
                    )}
                    {listening
                      ? voiceLang === 'bn-BD'
                        ? 'শুনছি... (Stop)'
                        : 'Listening... (Stop)'
                      : voiceLang === 'bn-BD'
                      ? 'বাংলায় বলুন'
                      : 'Speak English'}
                  </button>
                </div>
              </div>

              <textarea
                ref={textareaRef}
                rows={5}
                value={description}
                onChange={(e) => handleDescriptionChange(e.target.value)}
                placeholder="What is wrong? Describe the problem briefly (at least 5 characters)..."
                className="w-full bg-[#EFECE5] border border-dashed border-[#BFB6A7] rounded-[22px] p-4 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none focus:border-solid focus:border-[#85715C] focus:bg-white transition resize-none leading-relaxed"
              />

              {voiceError && (
                <div className="mt-2.5 px-3.5 py-2.5 rounded-2xl bg-[#FDF0ED] border border-[#EBC0B8] text-[#A83828] text-[11px] font-bold space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="leading-relaxed">
                      {voiceError}
                      {lastErrorCode ? (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-white/70 border border-[#EBC0B8] text-[10px] font-semibold opacity-80">
                          {lastErrorCode}
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      onClick={clearVoiceError}
                      className="shrink-0 hover:opacity-70 cursor-pointer"
                      aria-label={voiceLang === 'bn-BD' ? 'বার্তাটি বন্ধ করুন' : 'Dismiss voice error'}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {isSafari && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {voiceLang !== 'en-US' && (
                        <button
                          type="button"
                          onClick={() => startWithLang('en-US')}
                          className="px-2.5 py-1 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-[10px] font-extrabold cursor-pointer"
                        >
                          ইংরেজিতে চেষ্টা করুন (EN)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          clearVoiceError();
                          textareaRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#EBC0B8] text-[#7A3528] text-[10px] font-extrabold cursor-pointer"
                      >
                        <Keyboard className="w-3 h-3" />{' '}
                        {voiceLang === 'bn-BD'
                          ? 'টেক্সট বক্সে ফোকাস করুন (Mac Mic / F5)'
                          : 'Focus text box (press Mac Mic / F5)'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                <span className="text-[11px] font-semibold text-[#8A7F72]">
                  {description.trim().length}/5 minimum characters
                </span>
                {suggestedCat && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategory(suggestedCat);
                      setSuggestedCat(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDF4EB] border border-[#D8B692] text-[11px] font-extrabold text-[#9A5B25] cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" /> Suggest: {suggestedCat} (tap to switch)
                  </button>
                )}
              </div>
              </div>
            </div>

            {/* Optional Photo Upload */}
            <div>
              <label className="block text-xs font-extrabold text-[#3F3128] mb-2">
                Add a Photo{' '}
                <span className="font-semibold text-[#8A7F72]">(optional · auto WebP)</span>
              </label>
              {photoPreview ? (
                <div className="flex items-center gap-3.5 p-3.5 rounded-[22px] bg-[#EFECE5] border border-[#D8D1C2]">
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="w-20 h-20 rounded-2xl object-cover border border-[#C8C0B2] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold text-[#2E261F] truncate">
                      {photoFile?.name}
                    </p>
                    {photoStats && (
                      <p className="text-[11px] font-bold text-[#3F8A3E] mt-0.5">
                        Compressed: {photoStats.originalKB} KB → {photoStats.finalKB} KB (WebP)
                      </p>
                    )}
                    <p className="text-[10px] font-semibold text-[#8A7F72] mt-0.5">
                      Location metadata stripped automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPhoto}
                    className="p-2 rounded-full hover:bg-[#E0DACD] text-[#6B5F53] cursor-pointer"
                    aria-label="Remove photo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2.5 py-5 px-4 rounded-[22px] border border-dashed border-[#BFB6A7] bg-[#EFECE5]/75 hover:bg-[#E7E2D8] text-[#4A3B31] text-xs font-bold transition cursor-pointer">
                  <span className="w-8 h-8 rounded-full bg-[#FAF9F6] border border-[#DFDBD0] flex items-center justify-center shrink-0">
                    <Camera className="w-4 h-4 text-[#85715C]" />
                  </span>
                  <span>
                    {compressing ? 'Compressing to WebP...' : 'Choose photo or take a picture'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </section>

          {/* RIGHT: Side Category Selector (Warm Taupe Accent Panel) */}
          <aside className="lg:col-span-4 order-1 lg:order-2 bg-[#A38D74] text-[#FAF9F6] rounded-[28px] p-5 sm:p-6 shadow-[0_12px_32px_-16px_rgba(63,49,40,0.28)] flex flex-col justify-between relative overflow-hidden">
            {/* Subtle terracotta ribbon mark */}
            <svg
              viewBox="0 0 24 44"
              className="w-5 h-10 absolute top-0 right-7 pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0h24v44l-12-8-12 8V0z" fill="#DE7563" opacity="0.92" />
            </svg>

            <div className="relative z-10">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#F5EFE6]/80">
                Step 1 · Select Type
              </p>
              <h2 className="font-display text-xl font-extrabold text-[#FAF9F6] mt-1">
                Category <span className="text-[#FFD6CE]">*</span>
              </h2>
              <p className="text-[11px] font-semibold text-[#F5EFE6]/85 mt-1 mb-4">
                Pick the category that best matches the issue so the right city team gets notified.
              </p>

              <div className="space-y-2">
                {CATEGORIES.map((cat) => {
                  const meta = CATEGORY_META[cat.id] || { icon: MapPin, hint: 'General issue' };
                  const Icon = meta.icon;
                  const active = category === cat.id;

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategory(cat.id);
                        setSuggestedCat(null);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-[#4A3B31] border-[#4A3B31] text-[#FAF9F6] shadow-md'
                          : 'bg-white/15 border-white/25 text-[#FAF9F6] hover:bg-white/25'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                          active
                            ? 'bg-[#FAF9F6] text-[#3F3128]'
                            : 'bg-white/20 text-[#FAF9F6]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" strokeWidth={2.1} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-extrabold leading-tight truncate">
                          {cat.label}
                        </div>
                        <div
                          className={`text-[10px] font-semibold truncate mt-0.5 ${
                            active ? 'text-[#EDE5DA]' : 'text-[#F5EFE6]/80'
                          }`}
                        >
                          {meta.hint}
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition ${
                          active
                            ? 'bg-[#FAF9F6] border-[#FAF9F6] text-[#3F3128]'
                            : 'border-white/40 text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" strokeWidth={3.2} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>

        {/* ROW 2: 3 Tonal Info Cards (Ref 2 Rhythm in NagarSetu Palette) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-[24px] p-4 sm:p-5 bg-[#A38D74] text-[#FAF9F6] flex items-center gap-3.5 shadow-[0_10px_26px_-16px_rgba(63,49,40,0.28)]">
            <span className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <ImageDown className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold">Auto WebP</div>
              <p className="text-[11px] font-semibold text-[#F5EFE6]/85 mt-0.5 leading-snug">
                Photos shrink locally to ~10–20 KB before upload.
              </p>
            </div>
          </div>

          <div className="rounded-[24px] p-4 sm:p-5 bg-[#E1DBD0] text-[#3F3128] flex items-center gap-3.5 border border-[#D4CCC0]">
            <span className="w-10 h-10 rounded-2xl bg-[#FAF9F6] flex items-center justify-center shrink-0 text-[#85715C]">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold">Privacy-Safe Pin</div>
              <p className="text-[11px] font-semibold text-[#6B5F53] mt-0.5 leading-snug">
                Approximate map pins and stripped photo metadata.
              </p>
            </div>
          </div>

          <div className="rounded-[24px] p-4 sm:p-5 bg-[#FAF9F6] text-[#3F3128] flex items-center gap-3.5 border border-[#E6E1D6] shadow-[0_10px_26px_-16px_rgba(63,49,40,0.14)]">
            <span className="w-10 h-10 rounded-2xl bg-[#EFECE5] flex items-center justify-center shrink-0 text-[#C94A38]">
              <Users className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold">Duplicate Check</div>
              <p className="text-[11px] font-semibold text-[#6B5F53] mt-0.5 leading-snug">
                Nearby open reports within 150m can be supported directly.
              </p>
            </div>
          </div>
        </div>

        {/* ROW 3: Full-Width Location & Interactive Map Card + Submit */}
        <section className="bg-[#FAF9F6] rounded-[28px] p-5 sm:p-7 border border-[#E6E1D6] shadow-[0_12px_32px_-16px_rgba(63,49,40,0.14)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[#2E261F]">
                Location <span className="text-[#C94A38]">*</span>
              </h2>
              <p className="text-[11px] font-semibold text-[#8A7F72]">
                Search your area, use GPS auto-fill, or tap/drag the pin directly on the map.
              </p>
            </div>

            <button
              type="button"
              onClick={handleUseGPS}
              disabled={gpsLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EFECE5] border border-[#C8C0B2] hover:bg-[#E2DDD2] text-xs font-extrabold text-[#3F3128] transition cursor-pointer disabled:opacity-60"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C94A38]" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              {gpsLoading ? 'Locating you...' : 'Use my current location'}
            </button>
          </div>

          {locationError && (
            <div className="mb-3 flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#FDF4EB] border border-[#D8B692] text-[#7A4A1F] text-[11px] font-bold">
              <span>{locationError}</span>
              <button
                type="button"
                onClick={() => setLocationError('')}
                className="shrink-0 hover:opacity-70 cursor-pointer"
                aria-label="Dismiss location message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Search box + floating autocomplete dropdown */}
          <div ref={locationBoxRef} className="relative z-30 mb-3">
            <MapPin
              className={`w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${
                isTypingLocation || selectedPlaceName || resolvingPin
                  ? 'text-[#C94A38]'
                  : 'text-[#8A7F72]'
              }`}
            />
            <input
              type="text"
              value={locationText}
              onChange={handleLocationInputChange}
              onKeyDown={handleLocationKeyDown}
              onFocus={() => {
                if (!skipSearchRef.current && suggestions.length > 0) {
                  setDropdownOpen(true);
                }
              }}
              placeholder="Type area / landmark (e.g. Azimpur, Lalbagh)..."
              autoComplete="off"
              className={`w-full rounded-full pl-11 pr-11 py-3 text-sm font-semibold text-[#2E261F] placeholder:text-[#9A9083] border focus:outline-none transition ${
                isTypingLocation
                  ? 'bg-white border-solid border-[#85715C] ring-2 ring-[#A38D74]/25'
                  : 'bg-[#EFECE5] border-dashed border-[#BFB6A7] focus:border-solid focus:border-[#85715C] focus:bg-white'
              }`}
            />

            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {(searchingPlaces || isTypingLocation || resolvingPin) && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#85715C]" />
              )}
              {locationText && !isTypingLocation && (
                <button
                  type="button"
                  onClick={handleClearLocation}
                  aria-label="Clear location"
                  className="p-0.5 rounded-full text-[#8A7F72] hover:text-[#3F3128] hover:bg-[#DFDBD0] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-[#FAF9F6] border border-[#C8C0B2] rounded-2xl shadow-[0_14px_32px_-8px_rgba(63,49,40,0.22)] overflow-hidden">
                {suggestions.length === 0 ? (
                  <div className="px-4 py-3 text-xs font-semibold text-[#8A7F72] flex items-center gap-2">
                    {searchingPlaces ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Searching Dhaka places...
                      </>
                    ) : (
                      'No matching area found — try another spelling or tap the map.'
                    )}
                  </div>
                ) : (
                  <ul role="listbox" className="max-h-60 overflow-y-auto divide-y divide-[#ECE7DC]">
                    {suggestions.map((place, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <li key={place.id}>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handleSelectSuggestion(place)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={`w-full text-left px-4 py-2.5 flex items-start gap-2.5 transition cursor-pointer ${
                              active ? 'bg-[#ECEAE2]' : 'hover:bg-[#F2EFE8]'
                            }`}
                          >
                            <span
                              className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                place.source === 'local'
                                  ? 'bg-[#EAE2D3] text-[#5C4B3E]'
                                  : 'bg-[#F8EAE6] text-[#C94A38]'
                              }`}
                            >
                              {place.source === 'local' ? (
                                <MapPin className="w-3.5 h-3.5" />
                              ) : (
                                <Navigation className="w-3 h-3" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-[#3F3128] truncate">
                                {highlightMatch(place.label, locationText)}
                              </div>
                              <div className="text-[10px] font-semibold text-[#8A7F72] truncate">
                                {place.sub}
                              </div>
                            </div>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Wide Isolated Leaflet Map */}
          <div className="relative z-0 isolate rounded-[22px] border border-[#D8D1C2] overflow-hidden">
            <div ref={mapContainerRef} className="w-full h-[270px] sm:h-[310px]" />
          </div>

          {/* Footer: Status / Coords + Submit Pill Button */}
          <div className="mt-4 pt-4 border-t border-[#ECE7DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#8A7F72]">
                {resolvingPin ? (
                  <span className="text-[#85715C] font-bold">Finding area name for pin...</span>
                ) : isTypingLocation ? (
                  <span className="inline-flex items-center gap-1 text-[#C94A38] font-bold">
                    Auto-filling your detected area
                    <span className="inline-block w-0.5 h-3 bg-[#C94A38] animate-pulse" />
                  </span>
                ) : selectedPlaceName ? (
                  <span className="text-[#3F8A3E] font-extrabold">
                    Pinned: {selectedPlaceName}
                  </span>
                ) : (
                  'Tap the map or drag the pin to auto-fill area'
                )}
              </p>
              <p className="text-[11px] font-semibold text-[#9A9083]">
                Approximate public coords: {coords.lat}, {coords.lng}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting || compressing}
              className="w-full sm:w-auto px-8 py-3 rounded-full bg-[#4A3B31] hover:bg-[#362A22] disabled:opacity-60 text-[#FAF9F6] text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              {submitting ? 'Submitting report...' : 'Submit Report'}
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </section>
      </form>

      {/* Duplicate Detection Modal (409 or within 150m match) */}
      {duplicateMatch && (
        <div className="fixed inset-0 bg-[#2E231C]/45 backdrop-blur-[2px] flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#FAF9F6] rounded-[24px] p-6 border border-[#D8B692] shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FDF4EB] text-[#B85A34] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-[#2E261F]">
                  Similar open issue nearby
                </h3>
                <p className="text-xs text-[#6B5F53] mt-0.5">
                  Supporting an existing report raises its priority score instead of creating a duplicate.
                </p>
              </div>
            </div>

            <div className="bg-[#F4F2EC] border border-[#E0DACD] rounded-2xl p-4">
              <div className="text-sm font-extrabold text-[#2E261F]">
                #{duplicateMatch.id} · {duplicateMatch.title}
              </div>
              <div className="text-xs text-[#6B5F53] mt-0.5">
                {duplicateMatch.location} · {duplicateMatch.supports} residents support this issue
              </div>
              <div className="text-[11px] font-bold text-[#A36A28] mt-1">
                {duplicateMatch.status}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onSupportDuplicate(duplicateMatch);
                  setDuplicateMatch(null);
                }}
                className="flex-1 py-2.5 rounded-full bg-[#4A3B31] hover:bg-[#362A22] text-[#FAF9F6] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ThumbsUp className="w-3.5 h-3.5" /> Support Existing
              </button>
              <button
                type="button"
                onClick={() => submitIssue(true)}
                className="flex-1 py-2.5 rounded-full bg-transparent border border-[#C8C0B2] hover:bg-[#ECEAE2] text-[#4A3B31] text-xs font-extrabold cursor-pointer"
              >
                Submit Anyway
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDuplicateMatch(null)}
              className="w-full text-[11px] font-bold text-[#8A7F72] hover:text-[#3F3128] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
