import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Compass,
  Copy,
  Crosshair,
  ExternalLink,
  Layers,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  ThumbsUp,
} from 'lucide-react';

const FACTOR_META = {
  Severity: {
    explain: (v, max, cat) =>
      `Base hazard weight for ${cat || 'this'} reports (${v} of ${max} max).`,
  },
  'Community support': {
    explain: (v, max, _cat, supports) =>
      `Driven by ${supports} resident ${
        supports === 1 ? 'confirmation' : 'confirmations'
      } (+${v} of ${max} max).`,
  },
  'Age / waiting time': {
    explain: (v, max) =>
      `Elapsed waiting window since logging (${v} of ${max} max).`,
  },
  'Sensitive location': {
    explain: (v, max) =>
      `Proximity modifier for schools, clinics, or busy crossings (${v} of ${max} max).`,
  },
  'Recurring hotspot': {
    explain: (v, max) =>
      `History of repeat complaints around this zone (${v} of ${max} max).`,
  },
};

function createBeaconIcon() {
  return L.divIcon({
    className: '',
    html: `
      <div class="ns-beacon">
        <span class="ns-beacon-ring"></span>
        <span class="ns-beacon-ring ns-beacon-ring-delay"></span>
        <span class="ns-beacon-dot"></span>
        <span class="ns-beacon-pin">
          <span class="ns-beacon-core"></span>
        </span>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  });
}

function getTier(score) {
  if (score >= 65) {
    return {
      label: 'High priority',
      accent: '#C94A38',
      pill: 'bg-[#F9EAE7] text-[#A23626]',
    };
  }
  if (score < 40) {
    return {
      label: 'Standard priority',
      accent: '#3F8A3E',
      pill: 'bg-[#EAF2E9] text-[#2F6832]',
    };
  }
  return {
    label: 'Moderate priority',
    accent: '#B3742B',
    pill: 'bg-[#FAF0E3] text-[#8F531D]',
  };
}

function useAnimatedNumber(target, duration = 520) {
  const [display, setDisplay] = useState(0);
  const currentRef = useRef(0);

  useEffect(() => {
    const startVal = currentRef.current;
    const diff = target - startVal;
    if (diff === 0) {
      setDisplay(target);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId;
    const startTime = performance.now();

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startVal + diff * eased);
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

export default function SitePriorityPanel({
  issue,
  priority,
  supports = 1,
  isClosed = false,
  justSupported = false,
  hasCoords = false,
  latNum = 0,
  lngNum = 0,
  inDrawer = false,
  onSupport,
}) {
  const [mapMode, setMapMode] = useState('pin');
  const [mapTone, setMapTone] = useState('warm');
  const [liveZoom, setLiveZoom] = useState(16);
  const [coordsCopied, setCoordsCopied] = useState(false);
  const [recentering, setRecentering] = useState(false);

  const [panelTab, setPanelTab] = useState('breakdown');
  const [hoveredFactor, setHoveredFactor] = useState(null);
  const [pinnedFactor, setPinnedFactor] = useState(null);
  const [simSupports, setSimSupports] = useState(supports);
  const [extraDays, setExtraDays] = useState(0);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const overlayGroupRef = useRef(null);
  const coordsTimerRef = useRef(null);
  const recenterTimerRef = useRef(null);

  useEffect(() => {
    setHoveredFactor(null);
    setPinnedFactor(null);
    setPanelTab('breakdown');
    setExtraDays(0);
    setSimSupports(supports);
    setMapMode('pin');
  }, [issue?.id]);

  useEffect(() => {
    setSimSupports((prev) => Math.max(prev, supports));
  }, [supports]);

  useEffect(() => {
    return () => {
      if (coordsTimerRef.current) clearTimeout(coordsTimerRef.current);
      if (recenterTimerRef.current) clearTimeout(recenterTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasCoords || !mapContainerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [latNum, lngNum],
      zoom: 16,
      minZoom: 11,
      maxZoom: 19,
      zoomControl: false,
      scrollWheelZoom: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const tilePane = map.getPane('tilePane');
    if (tilePane) {
      tilePane.style.transition = 'filter 0.45s ease';
      tilePane.style.filter =
        'sepia(0.22) saturate(0.76) contrast(0.97) brightness(1.01)';
    }

    const group = L.layerGroup().addTo(map);
    overlayGroupRef.current = group;

    L.marker([latNum, lngNum], { icon: createBeaconIcon() }).addTo(map);

    map.on('zoomend', () => setLiveZoom(map.getZoom()));
    setLiveZoom(map.getZoom());

    const timerFast = setTimeout(() => map.invalidateSize(), 120);
    const timerSettled = setTimeout(() => map.invalidateSize(), 460);

    let observer;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(mapContainerRef.current);
    }

    mapRef.current = map;

    return () => {
      clearTimeout(timerFast);
      clearTimeout(timerSettled);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
    };
  }, [hasCoords, latNum, lngNum, issue?.id]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const tilePane = map.getPane('tilePane');
    if (!tilePane) return;
    tilePane.style.filter =
      mapTone === 'warm'
        ? 'sepia(0.22) saturate(0.76) contrast(0.97) brightness(1.01)'
        : 'saturate(0.95) contrast(1.02)';
  }, [mapTone, hasCoords, issue?.id]);

  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (mapMode === 'pin') {
      L.circle([latNum, lngNum], {
        radius: 90,
        color: '#9C7F62',
        weight: 1.5,
        dashArray: '5 5',
        fillColor: '#A38D74',
        fillOpacity: 0.14,
      }).addTo(group);

      map.flyTo([latNum, lngNum], 16, { duration: 0.85 });
    } else {
      const rings = [
        { radius: 600, color: '#A38D74', fillOpacity: 0.05, dash: '6 6' },
        { radius: 300, color: '#B3742B', fillOpacity: 0.08, dash: '4 4' },
        { radius: 90, color: '#C94A38', fillOpacity: 0.14, dash: null },
      ];
      rings.forEach((ring) => {
        L.circle([latNum, lngNum], {
          radius: ring.radius,
          color: ring.color,
          weight: 1.4,
          dashArray: ring.dash || undefined,
          fillColor: ring.color,
          fillOpacity: ring.fillOpacity,
        }).addTo(group);
      });

      map.flyTo([latNum, lngNum], 14, { duration: 0.85 });
    }
  }, [mapMode, latNum, lngNum, hasCoords, issue?.id]);

  const handleZoomIn = () => mapRef.current?.zoomIn();
  const handleZoomOut = () => mapRef.current?.zoomOut();

  const handleRecenter = () => {
    if (!mapRef.current) return;
    setRecentering(true);
    mapRef.current.flyTo([latNum, lngNum], mapMode === 'pin' ? 16 : 14, {
      duration: 0.65,
    });
    if (recenterTimerRef.current) clearTimeout(recenterTimerRef.current);
    recenterTimerRef.current = setTimeout(() => setRecentering(false), 680);
  };

  const handleCopyCoords = async () => {
    const coordStr = `${latNum.toFixed(5)}, ${lngNum.toFixed(5)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(coordStr);
      }
      setCoordsCopied(true);
      if (coordsTimerRef.current) clearTimeout(coordsTimerRef.current);
      coordsTimerRef.current = setTimeout(() => setCoordsCopied(false), 1800);
    } catch {
      setCoordsCopied(false);
    }
  };

  const computed = useMemo(() => {
    const isSim = panelTab === 'simulate';
    const bars = (priority?.bars || []).map((bar) => {
      let value = bar.value;
      if (isSim && bar.label === 'Community support') {
        value = Math.min(bar.max, Math.max(1, Math.round(simSupports * 0.75)));
      }
      if (isSim && bar.label === 'Age / waiting time') {
        value = Math.min(bar.max, bar.value + Math.round(extraDays * 0.65));
      }
      return {
        ...bar,
        value,
      };
    });

    const sumScore = bars.reduce((acc, b) => acc + b.value, 0);
    const total = isSim
      ? Math.min(100, sumScore)
      : Math.min(100, priority?.total ?? sumScore);

    const realTotal = Math.min(100, priority?.total ?? sumScore);
    const deltaTotal = total - realTotal;
    const tier = getTier(total);

    const otherPts = (priority?.bars || [])
      .filter((b) => b.label !== 'Community support')
      .reduce((acc, b) => acc + b.value, 0);
    const supportNeededForHigh = Math.ceil((65 - otherPts) / 0.75);
    const extraSupportersToHigh = Math.max(0, supportNeededForHigh - supports);

    return {
      bars,
      total,
      deltaTotal,
      tier,
      isSim,
      canHitHighBySupport: supportNeededForHigh <= 34 && realTotal < 65,
      extraSupportersToHigh,
    };
  }, [panelTab, priority, simSupports, extraDays, supports]);

  const animatedScore = useAnimatedNumber(computed.total, 540);

  const activeFactorLabel = hoveredFactor || pinnedFactor;
  const activeBar =
    computed.bars.find((b) => b.label === activeFactorLabel) || null;
  const activeMeta = activeBar ? FACTOR_META[activeBar.label] : null;

  const togglePinFactor = (label) => {
    setPinnedFactor((prev) => (prev === label ? null : label));
  };

  const simMax = Math.max(40, supports + 15);
  const simSupportPct = Math.round(
    ((simSupports - supports) / Math.max(1, simMax - supports)) * 100
  );

  return (
    <div
      className={`grid grid-cols-1 gap-5 items-stretch ${
        inDrawer
          ? 'lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)]'
          : 'lg:grid-cols-12'
      }`}
    >
      <style>{`
        @keyframes nsRadarPulse {
          0% { transform: translate(-50%, -50%) scale(0.35); opacity: 0.72; }
          100% { transform: translate(-50%, -50%) scale(1.95); opacity: 0; }
        }
        @keyframes nsPinDrop {
          0% { transform: translate(-50%, -135%) rotate(-45deg) scale(0.8); opacity: 0; }
          68% { transform: translate(-50%, -94%) rotate(-45deg) scale(1.06); opacity: 1; }
          100% { transform: translate(-50%, -100%) rotate(-45deg) scale(1); opacity: 1; }
        }
        @keyframes nsBarReveal {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes nsInsightSwap {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nsSupportFlash {
          0% { box-shadow: 0 0 0 0 rgba(63, 138, 62, 0.45); }
          100% { box-shadow: 0 0 0 10px rgba(63, 138, 62, 0); }
        }
        .ns-beacon {
          position: relative;
          width: 48px;
          height: 48px;
          pointer-events: none;
        }
        .ns-beacon-ring {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 34px;
          height: 34px;
          border-radius: 9999px;
          border: 2px solid #C94A38;
          background: rgba(201, 74, 56, 0.14);
          animation: nsRadarPulse 2.4s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .ns-beacon-ring-delay {
          animation-delay: 1.2s;
        }
        .ns-beacon-dot {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 8px;
          height: 8px;
          border-radius: 9999px;
          background: rgba(46, 38, 31, 0.35);
          transform: translate(-50%, -50%);
        }
        .ns-beacon-pin {
          position: absolute;
          left: 50%;
          top: 50%;
          width: 24px;
          height: 24px;
          border-radius: 50% 50% 50% 0;
          background: #C94A38;
          border: 3px solid #FAF9F6;
          box-shadow: 0 6px 14px rgba(46, 38, 31, 0.32);
          display: flex;
          align-items: center;
          justify-content: center;
          transform: translate(-50%, -100%) rotate(-45deg);
          animation: nsPinDrop 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .ns-beacon-core {
          width: 6px;
          height: 6px;
          border-radius: 9999px;
          background: #FAF9F6;
        }
        .ns-bar-fill {
          transform-origin: left center;
          animation: nsBarReveal 0.62s cubic-bezier(0.22, 1, 0.36, 1) backwards;
          transition: width 0.38s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ns-seg-enter {
          transform-origin: left center;
          animation: nsBarReveal 0.55s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .ns-insight-swap {
          animation: nsInsightSwap 0.2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .ns-support-flash {
          animation: nsSupportFlash 0.85s ease-out;
        }
        .ns-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }
        .ns-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 18px;
          height: 18px;
          border-radius: 9999px;
          background: #4A3B31;
          border: 3px solid #FAF9F6;
          box-shadow: 0 2px 6px rgba(46, 38, 31, 0.28);
          transition: transform 0.15s ease;
        }
        .ns-slider::-webkit-slider-thumb:hover {
          transform: scale(1.12);
        }
        .ns-slider::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 9999px;
          background: #4A3B31;
          border: 3px solid #FAF9F6;
          box-shadow: 0 2px 6px rgba(46, 38, 31, 0.28);
        }
        @media (prefers-reduced-motion: reduce) {
          .ns-beacon-ring, .ns-beacon-pin, .ns-bar-fill, .ns-seg-enter, .ns-insight-swap, .ns-support-flash {
            animation: none !important;
          }
          .ns-beacon-pin {
            opacity: 1;
            transform: translate(-50%, -100%) rotate(-45deg);
          }
        }
      `}</style>

      <section
        className={`${
          inDrawer ? '' : 'lg:col-span-7'
        } bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(63,49,40,0.09)] flex flex-col gap-4`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#2E261F]">
                Location
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[10px] font-bold text-[#6E5F50]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C94A38] animate-pulse" />
                {mapMode === 'pin' ? 'Site pin' : 'Radius view'}
              </span>
            </div>
            <p className="text-[13px] font-medium text-[#66594C] mt-0.5 truncate">
              {issue?.location || 'Approximate location pinned'}
            </p>
          </div>

          {hasCoords && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center p-1 rounded-full bg-[#F3EFE6]">
                {[
                  { id: 'pin', label: 'Pin' },
                  { id: 'area', label: 'Area' },
                ].map((opt) => {
                  const active = mapMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMapMode(opt.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FAF9F6] text-[#2E261F] shadow-[0_1px_4px_rgba(46,38,31,0.12)]'
                          : 'text-[#7A6D60] hover:text-[#2E261F]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <a
                href={`https://www.openstreetmap.org/?mlat=${latNum}&mlon=${lngNum}#map=16/${latNum}/${lngNum}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F3EFE6] hover:bg-[#E7E1D4] text-[11px] font-bold text-[#4A3B31] transition-colors"
              >
                Open
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {hasCoords ? (
          <div className="relative z-0 isolate rounded-[20px] overflow-hidden border border-[#E0D8C8] bg-[#EAE5D9] flex-1 min-h-[290px] sm:min-h-[320px]">
            <div
              ref={mapContainerRef}
              className="w-full h-full min-h-[290px] sm:min-h-[320px]"
            />

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#2E261F]/16 via-transparent to-transparent" />

            <div className="absolute top-3 left-3 z-[400] flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAF9F6]/90 backdrop-blur-md border border-[#E2DACB] text-[11px] font-bold text-[#4A3B31] shadow-sm">
                <Shield className="w-3 h-3 text-[#8E7962]" />
                {mapMode === 'pin' ? '±90m privacy blur' : '90 · 300 · 600m rings'}
              </span>
            </div>

            <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setMapTone((prev) => (prev === 'warm' ? 'crisp' : 'warm'))
                }
                title={
                  mapTone === 'warm'
                    ? 'Switch to crisp map'
                    : 'Switch to warm parchment map'
                }
                className="w-9 h-9 rounded-full bg-[#FAF9F6]/92 hover:bg-white backdrop-blur-md border border-[#DFD6C7] text-[#4A3B31] shadow-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              >
                <Layers className="w-4 h-4" />
              </button>

              <div className="flex flex-col rounded-full bg-[#FAF9F6]/92 backdrop-blur-md border border-[#DFD6C7] shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={handleZoomIn}
                  aria-label="Zoom in"
                  className="w-9 h-8 hover:bg-white text-[#4A3B31] flex items-center justify-center transition-colors border-b border-[#E8E1D4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  onClick={handleZoomOut}
                  aria-label="Zoom out"
                  className="w-9 h-8 hover:bg-white text-[#4A3B31] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" strokeWidth={2.5} />
                </button>
              </div>

              <button
                type="button"
                onClick={handleRecenter}
                title="Re-center pin"
                aria-label="Re-center map on issue pin"
                className="w-9 h-9 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] shadow-sm flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
              >
                <Crosshair
                  className={`w-4 h-4 transition-transform duration-500 ${
                    recentering ? 'rotate-90 scale-90' : ''
                  }`}
                />
              </button>
            </div>

            <div className="absolute bottom-3 left-3 right-3 z-[400] flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF9F6]/92 backdrop-blur-md border border-[#DFD6C7] shadow-sm text-[11px] font-bold text-[#4A3B31]">
                <Compass className="w-3.5 h-3.5 text-[#A38D74]" />
                <span className="tabular-nums">Zoom {liveZoom}×</span>
                <span className="text-[#C8BFAF]">·</span>
                <span className="capitalize text-[#7A6D60] font-semibold">
                  {mapTone}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyCoords}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF9F6]/92 hover:bg-white backdrop-blur-md border border-[#DFD6C7] shadow-sm text-[11px] font-bold text-[#4A3B31] transition-colors cursor-pointer tabular-nums"
                title="Copy coordinates"
              >
                {coordsCopied ? (
                  <>
                    <Check
                      className="w-3.5 h-3.5 text-[#3F8A3E]"
                      strokeWidth={2.8}
                    />
                    <span className="text-[#2F6832]">Copied!</span>
                  </>
                ) : (
                  <>
                    <span>
                      {latNum.toFixed(4)}, {lngNum.toFixed(4)}
                    </span>
                    <Copy className="w-3 h-3 text-[#8E8173]" />
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[240px] rounded-[20px] bg-[#F3EFE6] flex flex-col items-center justify-center text-center p-6 text-[#7A6D60] gap-2">
            <MapPin className="w-6 h-6 text-[#A38D74]" />
            <p className="text-[13px] font-semibold">
              No map coordinates attached to this report.
            </p>
          </div>
        )}
      </section>

      <section
        className={`${
          inDrawer ? '' : 'lg:col-span-5'
        } bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] p-5 sm:p-6 shadow-[0_4px_20px_-10px_rgba(63,49,40,0.09)] flex flex-col justify-between gap-4`}
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#2E261F]">
                Priority Score
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors duration-200 ${computed.tier.pill}`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full transition-colors duration-200"
                    style={{ backgroundColor: computed.tier.accent }}
                  />
                  {computed.tier.label}
                </span>

                {computed.isSim && computed.deltaTotal > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-[10px] font-bold tabular-nums ns-insight-swap">
                    +{computed.deltaTotal} sim
                  </span>
                )}
              </div>
            </div>

            <div className="text-right leading-none shrink-0">
              <div className="font-display text-[46px] font-extrabold text-[#2E261F] tabular-nums tracking-tight leading-none">
                {animatedScore}
              </div>
              <span className="block text-[11px] font-semibold text-[#8A7E70] mt-1">
                out of 100
              </span>
            </div>
          </div>

          <div className="inline-flex w-full p-1 rounded-full bg-[#F3EFE6]">
            {[
              { id: 'breakdown', label: 'Breakdown' },
              { id: 'simulate', label: 'Simulate boost', icon: SlidersHorizontal },
            ].map((tab) => {
              const active = panelTab === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setPanelTab(tab.id);
                    setHoveredFactor(null);
                  }}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FAF9F6] text-[#2E261F] shadow-[0_1px_5px_rgba(46,38,31,0.12)]'
                      : 'text-[#7A6D60] hover:text-[#2E261F]'
                  }`}
                >
                  {TabIcon && <TabIcon className="w-3 h-3" />}
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <div className="relative py-1">
              <div
                className="h-3.5 w-full rounded-full bg-[#EFEBE2] flex items-center gap-[2px] p-[2px] overflow-hidden"
                onMouseLeave={() => setHoveredFactor(null)}
              >
                {computed.bars.map((bar, idx) => {
                  const isDimmed =
                    Boolean(activeFactorLabel) && activeFactorLabel !== bar.label;
                  const isFocused = activeFactorLabel === bar.label;

                  return (
                    <button
                      key={`${issue?.id || 'x'}-${bar.label}`}
                      type="button"
                      onMouseEnter={() => setHoveredFactor(bar.label)}
                      onClick={() => togglePinFactor(bar.label)}
                      aria-label={`${bar.label}: ${bar.value} out of ${bar.max}`}
                      className="ns-seg-enter h-full rounded-full cursor-pointer focus:outline-none shrink-0"
                      style={{
                        width: `${Math.max(bar.value, 0)}%`,
                        backgroundColor: bar.color,
                        opacity: isDimmed ? 0.36 : 1,
                        transform: isFocused ? 'scaleY(1.16)' : 'scaleY(1)',
                        animationDelay: `${idx * 55}ms`,
                        transition:
                          'width 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease, transform 160ms ease',
                      }}
                    />
                  );
                })}
              </div>

              <div
                className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none"
                style={{ left: '65%' }}
              >
                <span
                  className="w-[2px] h-full rounded-full transition-colors duration-200"
                  style={{
                    backgroundColor:
                      computed.total >= 65 ? '#C94A38' : '#7D7062',
                    opacity: computed.total >= 65 ? 0.85 : 0.45,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#8A7E70]">
              <span>Weighted sum (0–100)</span>
              <span
                className={
                  computed.total >= 65
                    ? 'text-[#C94A38] font-bold'
                    : 'text-[#8A7E70]'
                }
              >
                High threshold: 65
              </span>
            </div>

            <div className="h-[62px] rounded-2xl bg-[#F3EFE6] px-3.5 flex items-center overflow-hidden">
              {activeBar && activeMeta ? (
                <div
                  key={activeBar.label}
                  className="ns-insight-swap w-full flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[12px] font-bold text-[#2E261F]">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: activeBar.color }}
                      />
                      {activeBar.label}
                    </span>
                    <p className="text-[11.5px] text-[#66594C] mt-0.5 leading-snug line-clamp-2">
                      {activeMeta.explain(
                        activeBar.value,
                        activeBar.max,
                        issue?.category,
                        computed.isSim ? simSupports : supports
                      )}
                    </p>
                  </div>
                  <span className="text-[12px] font-extrabold text-[#2E261F] tabular-nums shrink-0 pt-0.5">
                    +{activeBar.value}
                  </span>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#7A6D60] leading-snug">
                  {computed.isSim
                    ? 'Drag sliders below to preview how community support & wait time push this issue into High priority.'
                    : 'Hover or tap any segment or row below to inspect its exact weight and formula.'}
                </p>
              )}
            </div>
          </div>

          {panelTab === 'breakdown' ? (
            <div
              className="space-y-1.5"
              onMouseLeave={() => setHoveredFactor(null)}
            >
              {computed.bars.map((bar, idx) => {
                const pct = Math.min(100, Math.round((bar.value / bar.max) * 100));
                const isSupportRow = bar.label === 'Community support';
                const isFocused = activeFactorLabel === bar.label;
                const isDimmed = Boolean(activeFactorLabel) && !isFocused;

                return (
                  <button
                    key={bar.label}
                    type="button"
                    onMouseEnter={() => setHoveredFactor(bar.label)}
                    onClick={() => togglePinFactor(bar.label)}
                    className={`w-full text-left px-3 py-2 rounded-xl cursor-pointer focus:outline-none ${
                      isFocused
                        ? 'bg-[#F3EFE6]'
                        : 'hover:bg-[#F6F2EA]'
                    } ${
                      isSupportRow && justSupported
                        ? 'ns-support-flash bg-[#EAF2E9]'
                        : ''
                    }`}
                    style={{
                      opacity: isDimmed ? 0.52 : 1,
                      transition: 'opacity 150ms ease, background-color 150ms ease',
                    }}
                  >
                    <div className="flex items-center justify-between text-[12.5px] mb-1.5">
                      <span className="inline-flex items-center gap-2 font-semibold text-[#4A3B31]">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: bar.color }}
                        />
                        {bar.label}
                      </span>
                      <span className="font-bold text-[#2E261F] tabular-nums">
                        {bar.value}
                        <span className="font-medium text-[#96897B]">
                          /{bar.max}
                        </span>
                      </span>
                    </div>
                    <div className="h-[6px] w-full rounded-full bg-[#EFEBE2] overflow-hidden">
                      <div
                        key={`${issue?.id || 'x'}-fill-${bar.label}`}
                        className="ns-bar-fill h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: bar.color,
                          animationDelay: `${idx * 55}ms`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3.5 ns-insight-swap">
              <div className="rounded-2xl bg-[#F3EFE6] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-bold text-[#3F3128]">
                    Community supporters
                  </span>
                  <span className="font-extrabold text-[#2E261F] tabular-nums">
                    {simSupports}{' '}
                    <span className="text-[#7A6D60] font-medium text-[11px]">
                      residents
                    </span>
                  </span>
                </div>
                <input
                  type="range"
                  min={supports}
                  max={simMax}
                  value={simSupports}
                  onChange={(e) => setSimSupports(Number(e.target.value))}
                  className="ns-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #3F8A3E ${simSupportPct}%, #DDD5C7 0%)`,
                  }}
                />
                <div className="flex items-center justify-between text-[10.5px] text-[#7A6D60]">
                  <span>Now: {supports}</span>
                  <span>Max pts at 34 residents</span>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F3EFE6] p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-bold text-[#3F3128]">
                    Extra days waiting
                  </span>
                  <span className="font-extrabold text-[#2E261F] tabular-nums">
                    +{extraDays} {extraDays === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={21}
                  value={extraDays}
                  onChange={(e) => setExtraDays(Number(e.target.value))}
                  className="ns-slider w-full"
                  style={{
                    background: `linear-gradient(to right, #B3742B ${Math.round(
                      (extraDays / 21) * 100
                    )}%, #DDD5C7 0%)`,
                  }}
                />
                <div className="flex items-center justify-between text-[10.5px] text-[#7A6D60]">
                  <span>Today</span>
                  <span>+3 weeks</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11.5px] pt-1">
                <span className="font-semibold text-[#5F5246]">
                  {computed.total >= 65
                    ? 'Crosses into High priority dispatch.'
                    : computed.canHitHighBySupport
                    ? `~${computed.extraSupportersToHigh} more supporters hits High.`
                    : `${65 - computed.total} pts away from High priority.`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSimSupports(supports);
                    setExtraDays(0);
                  }}
                  className="inline-flex items-center gap-1 text-[#4A3B31] font-bold hover:underline shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="pt-3.5 border-t border-[#EFEBE2] flex items-center justify-between gap-3">
          <p className="text-[11.5px] text-[#837668] leading-snug">
            {computed.total >= 65
              ? 'Queued for escalated department review.'
              : 'Every resident confirmation raises the Support score live.'}
          </p>

          {!isClosed && onSupport && (
            <button
              type="button"
              onClick={onSupport}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer active:scale-95 ${
                justSupported
                  ? 'bg-[#3F8A3E] text-[#FAF9F6]'
                  : 'bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6]'
              }`}
            >
              {justSupported ? (
                <>
                  <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  Added
                </>
              ) : (
                <>
                  <ThumbsUp className="w-3 h-3" />
                  +1
                </>
              )}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
