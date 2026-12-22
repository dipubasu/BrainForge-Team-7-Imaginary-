import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Mail,
  MailOpen,
  MapPin,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  ThumbsUp,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { getDisplayTitle } from '../lib/localReports';

const CURTAIN_BG = '#261D17';
const DEFAULT_CURVE_DEPTH = 175;
const DEFAULT_FALL_TIME = 720;

const TONE_DOT = {
  amber: '#D89242',
  terracotta: '#D95B48',
  sage: '#5DA65B',
  plum: '#9B76BA',
  slate: '#6893AD',
  taupe: '#BFA789',
  muted: '#8DA08A',
};

const TONE_BADGE = {
  amber: 'bg-[#FAF0E3] text-[#9A5519]',
  terracotta: 'bg-[#F9EAE7] text-[#A63526]',
  sage: 'bg-[#EAF2E9] text-[#2F6832]',
  plum: 'bg-[#F2EDF6] text-[#5C3D73]',
  slate: 'bg-[#EAF0F5] text-[#355A75]',
  taupe: 'bg-[#EFEBE2] text-[#5D4C3D]',
  muted: 'bg-[#EEF1EC] text-[#4F664E]',
};

const KIND_ICON = {
  confirm: ShieldAlert,
  reopened: RotateCcw,
  progress: Wrench,
  assigned: UserCheck,
  verified: ShieldCheck,
  closed: Check,
  support: ThumbsUp,
  submitted: Activity,
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'action', label: 'Action' },
  { id: 'status', label: 'Status' },
  { id: 'community', label: 'Community' },
];

const CARD_TILTS = [2.6, -1.6, 1.8, -2.2, 3.0, -1.1];

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function getIssuePhoto(issue) {
  if (!issue) return null;
  const direct =
    issue.photo ||
    issue.photoUrl ||
    issue.photo_url ||
    issue.image ||
    issue.imageUrl ||
    issue.thumbnail;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (Array.isArray(issue.photos) && issue.photos.length > 0) {
    const first = issue.photos[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
    if (first && typeof first.url === 'string' && first.url.trim()) {
      return first.url.trim();
    }
  }
  return null;
}

function CategoryScene({ category = 'Public Space', title = '' }) {
  const c = String(category).toLowerCase();

  if (c.includes('light')) {
    return (
      <svg viewBox="0 0 400 280" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id="nsSceneLightSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2E2A32" />
            <stop offset="65%" stopColor="#5D4B43" />
            <stop offset="100%" stopColor="#A67E59" />
          </linearGradient>
          <radialGradient id="nsSceneGlow" cx="62%" cy="32%" r="36%">
            <stop offset="0%" stopColor="#FFE1A0" stopOpacity="0.92" />
            <stop offset="45%" stopColor="#E6A85C" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#E6A85C" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="400" height="280" fill="url(#nsSceneLightSky)" />
        <rect width="400" height="280" fill="url(#nsSceneGlow)" />
        <path d="M0 206 L70 198 L125 204 L185 190 L260 196 L330 185 L400 194 L400 280 L0 280 Z" fill="#2A221E" />
        <path d="M0 228 Q200 218 400 232 L400 280 L0 280 Z" fill="#3D3129" />
        <path d="M210 245 L210 72 Q210 58 228 58 L252 58" stroke="#1E1713" strokeWidth="7" fill="none" strokeLinecap="round" />
        <ellipse cx="252" cy="64" rx="14" ry="5" fill="#FBE6B2" />
        <polygon points="240,66 264,66 322,250 182,250" fill="#F5CF82" opacity="0.14" />
        <rect x="34" y="138" width="58" height="68" fill="#231B16" />
        <rect x="100" y="156" width="44" height="50" fill="#211A15" />
        <rect x="46" y="152" width="8" height="10" fill="#D5A66A" opacity="0.55" />
        <rect x="64" y="152" width="8" height="10" fill="#D5A66A" opacity="0.35" />
        <rect x="304" y="128" width="76" height="72" fill="#221A15" />
        <rect x="320" y="144" width="9" height="11" fill="#D5A66A" opacity="0.48" />
        <rect x="342" y="144" width="9" height="11" fill="#D5A66A" opacity="0.22" />
        <text x="20" y="262" fill="#EADBC8" fontSize="10" fontWeight="700" opacity="0.65" letterSpacing="1.6">
          STREETLIGHT · {String(title).slice(0, 18).toUpperCase()}
        </text>
      </svg>
    );
  }

  if (c.includes('road')) {
    return (
      <svg viewBox="0 0 400 280" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id="nsSceneRoadSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#DDD3C2" />
            <stop offset="100%" stopColor="#C4B49D" />
          </linearGradient>
        </defs>
        <rect width="400" height="280" fill="url(#nsSceneRoadSky)" />
        <circle cx="316" cy="64" r="32" fill="#F6EBDC" opacity="0.82" />
        <rect x="0" y="124" width="400" height="156" fill="#5D5147" />
        <polygon points="150,124 250,124 385,280 15,280" fill="#463C34" />
        <path d="M196 134 L192 156 M199 174 L196 202 M200 222 L200 264" stroke="#E8DAC6" strokeWidth="4" strokeDasharray="16 14" strokeLinecap="round" opacity="0.8" />
        <ellipse cx="222" cy="216" rx="44" ry="15" fill="#2A221C" opacity="0.72" />
        <ellipse cx="220" cy="214" rx="34" ry="10" fill="#8E4E3D" opacity="0.5" />
        <path d="M168 124 L40 280 M232 124 L360 280" stroke="#9C8B76" strokeWidth="2" opacity="0.4" />
        <rect x="24" y="64" width="84" height="62" rx="4" fill="#A6947E" opacity="0.6" />
        <rect x="292" y="76" width="90" height="50" rx="4" fill="#9E8B74" opacity="0.5" />
        <polygon points="118,214 134,174 150,214" fill="#C94A38" />
        <rect x="122" y="196" width="24" height="6" fill="#FAF6EE" />
        <rect x="114" y="212" width="40" height="5" rx="2" fill="#322820" />
      </svg>
    );
  }

  if (c.includes('waste')) {
    return (
      <svg viewBox="0 0 400 280" className="w-full h-full object-cover" aria-hidden="true">
        <rect width="400" height="280" fill="#DFE3D8" />
        <rect x="0" y="168" width="400" height="112" fill="#B8B3A4" />
        <path d="M0 168 L400 168" stroke="#9B9686" strokeWidth="3" />
        <circle cx="96" cy="96" r="56" fill="#7D9677" opacity="0.52" />
        <circle cx="144" cy="106" r="42" fill="#637D5E" opacity="0.45" />
        <rect x="108" y="138" width="12" height="44" fill="#5A4B3E" />
        <rect x="180" y="128" width="74" height="84" rx="8" fill="#466942" />
        <rect x="172" y="118" width="90" height="14" rx="5" fill="#365433" />
        <rect x="196" y="144" width="6" height="52" rx="3" fill="#6B8E67" opacity="0.7" />
        <rect x="214" y="144" width="6" height="52" rx="3" fill="#6B8E67" opacity="0.7" />
        <rect x="232" y="144" width="6" height="52" rx="3" fill="#6B8E67" opacity="0.7" />
        <circle cx="278" cy="198" r="18" fill="#8C7F6B" />
        <circle cx="298" cy="204" r="12" fill="#C2AE92" />
        <path d="M270 198 L286 196" stroke="#685C4B" strokeWidth="2" />
      </svg>
    );
  }

  if (c.includes('water') || c.includes('drain')) {
    return (
      <svg viewBox="0 0 400 280" className="w-full h-full object-cover" aria-hidden="true">
        <defs>
          <linearGradient id="nsSceneWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BACAD4" />
            <stop offset="100%" stopColor="#4F7185" />
          </linearGradient>
        </defs>
        <rect width="400" height="280" fill="url(#nsSceneWater)" />
        <rect x="0" y="0" width="400" height="118" fill="#D5DEE2" />
        <path d="M70 18 L54 62 M140 28 L122 76 M228 14 L212 58 M318 32 L302 74" stroke="#5A788C" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
        <ellipse cx="200" cy="202" rx="112" ry="26" fill="none" stroke="#E8F1F5" strokeWidth="2" opacity="0.55" />
        <ellipse cx="200" cy="202" rx="70" ry="16" fill="none" stroke="#E8F1F5" strokeWidth="2" opacity="0.7" />
        <ellipse cx="200" cy="202" rx="30" ry="7" fill="none" stroke="#E8F1F5" strokeWidth="2" opacity="0.85" />
        <rect x="0" y="114" width="400" height="12" fill="#7D766B" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 400 280" className="w-full h-full object-cover" aria-hidden="true">
      <rect width="400" height="280" fill="#E6E0D3" />
      <circle cx="304" cy="70" r="36" fill="#FAF4E6" opacity="0.9" />
      <path d="M0 190 Q120 156 260 184 T400 176 L400 280 L0 280 Z" fill="#A9B39A" />
      <path d="M0 212 Q180 196 400 220 L400 280 L0 280 Z" fill="#7D8C6F" />
      <circle cx="116" cy="126" r="52" fill="#5D7452" opacity="0.85" />
      <circle cx="164" cy="136" r="38" fill="#4C6343" opacity="0.85" />
      <rect x="130" y="160" width="12" height="58" fill="#594638" />
      <rect x="218" y="198" width="96" height="8" rx="2" fill="#6F5642" />
      <rect x="228" y="206" width="6" height="22" fill="#48372B" />
      <rect x="298" y="206" width="6" height="22" fill="#48372B" />
    </svg>
  );
}

export default function AlertsCurtain({
  isOpen = false,
  onClose,
  triggerRef = null,
  notifications = [],
  issues = [],
  user = null,
  dismissedCount = 0,
  onSelectIssue,
  onMarkRead,
  onToggleRead,
  onMarkAllRead,
  onDismiss,
  onRestoreDismissed,
  onConfirmResolved,
  onRequireLogin,
  onOpenSettings,
}) {
  const [mounted, setMounted] = useState(isOpen);
  const [revealed, setRevealed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [hoveredId, setHoveredId] = useState(null);
  const [showMotionControls, setShowMotionControls] = useState(false);
  const [curveDepth, setCurveDepth] = useState(DEFAULT_CURVE_DEPTH);
  const [fallTime, setFallTime] = useState(DEFAULT_FALL_TIME);
  const [replayNonce, setReplayNonce] = useState(0);

  const curtainRootRef = useRef(null);
  const closeBtnRef = useRef(null);
  const svgRef = useRef(null);
  const fillPathRef = useRef(null);
  const hemPathRef = useRef(null);
  const prevFocusRef = useRef(null);

  const rafRef = useRef(null);
  const closeDelayRef = useRef(null);
  const lastTimeRef = useRef(0);
  const rawProgressRef = useRef(isOpen ? 1 : 0);
  const lagProgressRef = useRef(isOpen ? 1 : 0);
  const targetRef = useRef(isOpen ? 1 : 0);
  const curveDepthRef = useRef(curveDepth);
  const fallTimeRef = useRef(fallTime);
  const revealedRef = useRef(false);

  curveDepthRef.current = curveDepth;
  fallTimeRef.current = fallTime;

  const issueMap = useMemo(() => {
    const map = new Map();
    for (const item of issues) map.set(String(item.id), item);
    return map;
  }, [issues]);

  const counts = useMemo(
    () => ({
      all: notifications.length,
      unread: notifications.filter((n) => n.unread).length,
      action: notifications.filter((n) => n.category === 'action').length,
      status: notifications.filter((n) => n.category === 'status').length,
      community: notifications.filter((n) => n.category === 'community').length,
    }),
    [notifications]
  );

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'unread') return notifications.filter((n) => n.unread);
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const activeAlert = useMemo(() => {
    if (hoveredId != null) {
      const found = filtered.find((n) => String(n.id) === String(hoveredId));
      if (found) return found;
    }
    return filtered[0] || null;
  }, [filtered, hoveredId]);

  const activeIndex = useMemo(() => {
    if (!activeAlert) return 0;
    const idx = filtered.findIndex((n) => String(n.id) === String(activeAlert.id));
    return idx >= 0 ? idx : 0;
  }, [filtered, activeAlert]);

  const activeIssue = activeAlert
    ? issueMap.get(String(activeAlert.issueId)) || null
    : null;
  const activePhoto = getIssuePhoto(activeIssue);
  const cardTilt = CARD_TILTS[activeIndex % CARD_TILTS.length];

  const drawCurtain = (sideNorm, lagNorm) => {
    const svg = svgRef.current;
    const fillPath = fillPathRef.current;
    const hemPath = hemPathRef.current;
    if (!svg || !fillPath || !hemPath) return;

    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const sideY = sideNorm * h;
    // Reference peak velocity lag for easeInOutCubic over ~720ms & tau=55ms
    const refLag = 0.114 * (DEFAULT_FALL_TIME / Math.max(360, fallTimeRef.current));
    const ratio = refLag > 0 ? Math.max(-1.15, Math.min(1.15, (lagNorm - sideNorm) / refLag)) : 0;
    const rawOffset = ratio * curveDepthRef.current;
    // Prevent curve midpoint from escaping above top edge (y < 0)
    const offset = Math.max(-sideY, Math.min(h - sideY + 60, rawOffset));
    const ctrlY = sideY + offset * 2;

    const d = `M 0 0 L ${w} 0 L ${w} ${sideY.toFixed(2)} Q ${(w / 2).toFixed(2)} ${ctrlY.toFixed(2)} 0 ${sideY.toFixed(2)} Z`;
    fillPath.setAttribute('d', d);

    const hemD = `M 0 ${sideY.toFixed(2)} Q ${(w / 2).toFixed(2)} ${ctrlY.toFixed(2)} ${w} ${sideY.toFixed(2)}`;
    hemPath.setAttribute('d', hemD);
    const hemAlpha = Math.min(1, Math.abs(offset) / 18) * 0.34;
    hemPath.setAttribute('stroke-opacity', hemAlpha.toFixed(3));
  };

  const stopLoop = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startLoop = () => {
    if (rafRef.current) return;
    lastTimeRef.current = performance.now();

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const tick = (now) => {
      const dt = Math.min(48, Math.max(1, now - lastTimeRef.current));
      lastTimeRef.current = now;

      const target = targetRef.current;

      if (prefersReduced) {
        rawProgressRef.current = target;
        lagProgressRef.current = target;
        const side = target;
        drawCurtain(side, side);
        revealedRef.current = target === 1;
        setRevealed(target === 1);
        rafRef.current = null;
        if (target === 0) setMounted(false);
        return;
      }

      const step = dt / Math.max(300, fallTimeRef.current);
      if (target === 1) {
        rawProgressRef.current = Math.min(1, rawProgressRef.current + step);
      } else {
        rawProgressRef.current = Math.max(0, rawProgressRef.current - step);
      }

      const sideNorm = easeInOutCubic(rawProgressRef.current);
      const tau = 0.055;
      lagProgressRef.current +=
        (sideNorm - lagProgressRef.current) * (1 - Math.exp(-(dt / 1000) / tau));

      // Reveal links once curtain crosses halfway while opening
      if (target === 1 && sideNorm >= 0.46 && !revealedRef.current) {
        revealedRef.current = true;
        setRevealed(true);
      }

      drawCurtain(sideNorm, lagProgressRef.current);

      const settled =
        Math.abs(rawProgressRef.current - target) < 0.001 &&
        Math.abs(lagProgressRef.current - sideNorm) < 0.002;

      if (settled) {
        rawProgressRef.current = target;
        lagProgressRef.current = target;
        drawCurtain(target, target);
        rafRef.current = null;
        if (target === 0) {
          setMounted(false);
        }
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (closeDelayRef.current) {
      clearTimeout(closeDelayRef.current);
      closeDelayRef.current = null;
    }

    if (isOpen) {
      prevFocusRef.current = triggerRef?.current || document.activeElement;
      setMounted(true);
      targetRef.current = 1;
      requestAnimationFrame(() => {
        drawCurtain(
          easeInOutCubic(rawProgressRef.current),
          lagProgressRef.current
        );
        startLoop();
      });
    } else if (mounted) {
      const wasRevealed = revealedRef.current;
      revealedRef.current = false;
      setRevealed(false);
      setShowMotionControls(false);

      // If links were shown, let them drop back behind masked lines first;
      // if toggled closed mid-drop, reverse immediately from current position.
      if (wasRevealed && rawProgressRef.current > 0.55) {
        closeDelayRef.current = setTimeout(() => {
          closeDelayRef.current = null;
          targetRef.current = 0;
          startLoop();
        }, 210);
      } else {
        targetRef.current = 0;
        startLoop();
      }
    }

    return () => {
      if (closeDelayRef.current) {
        clearTimeout(closeDelayRef.current);
        closeDelayRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, replayNonce]);

  useEffect(() => {
    return () => {
      stopLoop();
      if (closeDelayRef.current) clearTimeout(closeDelayRef.current);
    };
  }, []);

  // Resize redraw so SVG viewBox stays crisp
  useEffect(() => {
    if (!mounted) return;
    const onResize = () => {
      drawCurtain(
        easeInOutCubic(rawProgressRef.current),
        lagProgressRef.current
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Make background #root inert, trap focus, handle Escape, lock body scroll
  useEffect(() => {
    const rootEl = document.getElementById('root');
    const prevOverflow = document.body.style.overflow;

    if (isOpen) {
      if (rootEl) {
        rootEl.inert = true;
        rootEl.setAttribute('aria-hidden', 'true');
      }
      if (triggerRef?.current) {
        triggerRef.current.setAttribute('aria-expanded', 'true');
      }
      document.body.style.overflow = 'hidden';

      const focusTimer = setTimeout(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      }, 160);

      const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose?.();
          return;
        }
        if (e.key === 'Tab' && curtainRootRef.current) {
          const focusables = Array.from(
            curtainRootRef.current.querySelectorAll(
              'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.offsetParent !== null);
          if (focusables.length === 0) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey) {
            if (
              document.activeElement === first ||
              !curtainRootRef.current.contains(document.activeElement)
            ) {
              e.preventDefault();
              last.focus();
            }
          } else if (
            document.activeElement === last ||
            !curtainRootRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        clearTimeout(focusTimer);
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = prevOverflow;
        if (rootEl) {
          rootEl.inert = false;
          rootEl.removeAttribute('aria-hidden');
        }
        if (triggerRef?.current) {
          triggerRef.current.setAttribute('aria-expanded', 'false');
        }
        prevFocusRef.current?.focus?.({ preventScroll: true });
      };
    }

    return () => {
      document.body.style.overflow = prevOverflow;
      if (rootEl) {
        rootEl.inert = false;
        rootEl.removeAttribute('aria-hidden');
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleReplay = () => {
    rawProgressRef.current = 0;
    lagProgressRef.current = 0;
    revealedRef.current = false;
    setRevealed(false);
    drawCurtain(0, 0);
    setReplayNonce((n) => n + 1);
  };

  const handleOpenAlert = (alert) => {
    if (alert.unread) onMarkRead?.(alert.id);
    const linked = issueMap.get(String(alert.issueId));
    if (linked) {
      onSelectIssue?.(linked);
    } else {
      onClose?.();
    }
  };

  const handleQuickConfirm = (e, alert) => {
    e.stopPropagation();
    if (user?.isGuest) {
      onRequireLogin?.();
      return;
    }
    onMarkRead?.(alert.id);
    onConfirmResolved?.(alert.issueId);
  };

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={curtainRootRef}
      role="dialog"
      aria-modal="true"
      aria-label="NagarSetu Alerts"
      className="fixed inset-0 z-[90] flex flex-col overflow-hidden"
    >
      <style>{`
        .nsc-mask {
          overflow: hidden;
        }
        .nsc-mask-inner {
          transform: translateY(108%);
          opacity: 0;
          transition:
            transform 0.52s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.34s ease;
          will-change: transform, opacity;
        }
        .nsc-revealed .nsc-mask-inner {
          transform: translateY(0%);
          opacity: 1;
        }
        .nsc-closing .nsc-mask-inner {
          transform: translateY(108%);
          opacity: 0;
          transition:
            transform 0.24s cubic-bezier(0.4, 0, 1, 1),
            opacity 0.18s ease;
          transition-delay: 0ms !important;
        }
        .nsc-card-swing {
          transform: translateY(46px) rotate(9deg) scale(0.92);
          opacity: 0;
          transition:
            transform 0.68s cubic-bezier(0.22, 1, 0.36, 1),
            opacity 0.4s ease;
        }
        .nsc-revealed .nsc-card-swing {
          opacity: 1;
        }
        .nsc-closing .nsc-card-swing {
          transform: translateY(32px) rotate(7deg) scale(0.93) !important;
          opacity: 0;
          transition:
            transform 0.22s ease-in,
            opacity 0.18s ease;
        }
        .nsc-scroll::-webkit-scrollbar {
          width: 4px;
        }
        .nsc-scroll::-webkit-scrollbar-thumb {
          background: rgba(250, 246, 238, 0.18);
          border-radius: 9999px;
        }
        .nsc-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        @media (prefers-reduced-motion: reduce) {
          .nsc-mask-inner, .nsc-card-swing {
            transition: none !important;
            transform: none !important;
          }
        }
      `}</style>

      {/* Curved SVG Dark Espresso Curtain */}
      <svg
        ref={svgRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-0"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nscWarmGlow" cx="18%" cy="14%" r="72%">
            <stop offset="0%" stopColor="#3B2E24" stopOpacity="0.9" />
            <stop offset="55%" stopColor={CURTAIN_BG} stopOpacity="1" />
            <stop offset="100%" stopColor="#1D1611" stopOpacity="1" />
          </radialGradient>
        </defs>
        <path ref={fillPathRef} fill="url(#nscWarmGlow)" d="M 0 0 L 1 0 Z" />
        <path
          ref={hemPathRef}
          fill="none"
          stroke="#C8B296"
          strokeWidth="1.6"
          strokeOpacity="0"
          d="M 0 0 Q 0 0 1 0"
        />
      </svg>

      {/* Curtain UI Layer */}
      <div
        className={`relative z-10 flex flex-col w-full h-full max-w-[1380px] mx-auto px-6 sm:px-10 lg:px-14 py-6 sm:py-8 ${
          revealed ? 'nsc-revealed' : 'nsc-closing'
        }`}
      >
        {/* Header */}
        <header className="flex items-center justify-between gap-4 shrink-0">
          <div className="nsc-mask">
            <div
              className="nsc-mask-inner flex items-baseline gap-3"
              style={{ transitionDelay: '10ms' }}
            >
              <span className="font-display text-2xl sm:text-[28px] font-extrabold text-[#FAF6EE] tracking-tight leading-none">
                NagarSetu
              </span>
              <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#C8B296]">
                Alerts
              </span>
              <span className="hidden sm:inline-block text-[12px] font-medium text-[#A79581] tabular-nums">
                {counts.unread > 0 ? `${counts.unread} unread` : 'All caught up'}
                {counts.action > 0 ? ` · ${counts.action} action needed` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="nsc-mask hidden sm:block">
              <div
                className="nsc-mask-inner"
                style={{ transitionDelay: '35ms' }}
              >
                <button
                  type="button"
                  disabled={counts.unread === 0}
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#FAF6EE]/18 bg-[#FAF6EE]/8 hover:bg-[#FAF6EE]/16 disabled:opacity-45 text-[#FAF6EE] text-[12px] font-bold transition-colors cursor-pointer disabled:cursor-default"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  {counts.unread === 0 ? 'All read' : 'Mark all read'}
                </button>
              </div>
            </div>

            {/* Round Theatrical Toggle */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-expanded={isOpen}
              aria-label="Close alerts menu"
              className="w-12 h-12 rounded-full bg-[#FAF6EE] hover:bg-[#EFE7DA] text-[#261D17] shadow-[0_10px_28px_-6px_rgba(0,0,0,0.45)] flex items-center justify-center transition-transform duration-300 hover:scale-105 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8BA92]"
            >
              <X className="w-5 h-5" strokeWidth={2.4} />
            </button>
          </div>
        </header>

        {/* Main Split Content */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.82fr)] gap-8 lg:gap-12 pt-6 sm:pt-8 pb-4 items-center">
          {/* Left: Labelled Navigation List */}
          <nav
            aria-label="Civic alerts navigation"
            className="flex flex-col h-full min-h-0"
          >
            {/* Filters */}
            <div className="nsc-mask shrink-0 mb-5">
              <div
                className="nsc-mask-inner flex flex-wrap items-center gap-1.5"
                style={{ transitionDelay: '55ms' }}
              >
                {FILTERS.map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setFilter(item.id);
                        setHoveredId(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#FAF6EE] text-[#261D17]'
                          : 'bg-[#FAF6EE]/8 text-[#CFC1AE] hover:bg-[#FAF6EE]/16 hover:text-[#FAF6EE]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`text-[10.5px] tabular-nums ${
                          active ? 'text-[#6A5746]' : 'text-[#9F8E7B]'
                        }`}
                      >
                        {counts[item.id] ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Alert Rows rising out of Masked Lines */}
            <div className="nsc-scroll flex-1 min-h-0 overflow-y-auto pr-2 space-y-0.5">
              {filtered.length === 0 ? (
                <div className="nsc-mask py-12">
                  <div
                    className="nsc-mask-inner space-y-2.5 max-w-md"
                    style={{ transitionDelay: '100ms' }}
                  >
                    <Bell className="w-6 h-6 text-[#C8B296]" />
                    <p className="font-display text-2xl font-bold text-[#FAF6EE]">
                      {filter === 'unread' ? "You're all caught up" : 'No alerts here'}
                    </p>
                    <p className="text-[13.5px] text-[#B8A794]">
                      Updates from ward officers and community milestones will appear here live.
                    </p>
                    {filter !== 'all' && (
                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className="mt-2 px-4 py-2 rounded-full bg-[#FAF6EE] text-[#261D17] text-[12px] font-bold cursor-pointer"
                      >
                        Show all alerts
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                filtered.map((alert, idx) => {
                  const isActive =
                    activeAlert && String(activeAlert.id) === String(alert.id);
                  const dotColor = TONE_DOT[alert.tone] || TONE_DOT.taupe;
                  const delay = Math.min(80 + idx * 45, 390);
                  const linked = issueMap.get(String(alert.issueId));

                  return (
                    <div
                      key={alert.id}
                      className="nsc-mask border-b border-[#FAF6EE]/10"
                    >
                      <div
                        className="nsc-mask-inner"
                        style={{ transitionDelay: `${delay}ms` }}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onMouseEnter={() => setHoveredId(alert.id)}
                          onFocus={() => setHoveredId(alert.id)}
                          onClick={() => handleOpenAlert(alert)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleOpenAlert(alert);
                            }
                          }}
                          className={`group flex items-center justify-between gap-4 py-4 px-1.5 cursor-pointer transition-all duration-300 focus:outline-none focus-visible:bg-[#FAF6EE]/8 rounded-xl ${
                            isActive
                              ? 'opacity-100'
                              : 'opacity-65 hover:opacity-100'
                          }`}
                        >
                          <div className="min-w-0 flex items-center gap-3.5 transition-transform duration-300 group-hover:translate-x-2">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: alert.unread
                                  ? dotColor
                                  : 'rgba(200,178,150,0.28)',
                              }}
                              aria-label={alert.unread ? 'Unread' : 'Read'}
                            />
                            <div className="min-w-0">
                              <p className="font-display text-[19px] sm:text-[22px] font-bold text-[#FAF6EE] tracking-tight leading-snug truncate">
                                {alert.title}
                              </p>
                              <p className="text-[12.5px] text-[#B8A794] truncate mt-0.5">
                                <span className="font-bold text-[#D8C5AE] tabular-nums">
                                  #{alert.issueId}
                                </span>{' '}
                                · {alert.reportTitle} · {alert.location}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#A89682]">
                              <Clock className="w-3 h-3" />
                              {alert.timeLabel}
                            </span>

                            {alert.canConfirm && linked && (
                              <button
                                type="button"
                                onClick={(e) => handleQuickConfirm(e, alert)}
                                className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#4B8D4B] hover:bg-[#3F793F] text-[#FAF6EE] text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                <Check className="w-3 h-3" strokeWidth={2.8} />
                                Confirm
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleRead?.(alert.id);
                              }}
                              title={alert.unread ? 'Mark as read' : 'Mark as unread'}
                              aria-label={alert.unread ? 'Mark as read' : 'Mark as unread'}
                              className="opacity-65 group-hover:opacity-100 w-7 h-7 rounded-full hover:bg-[#FAF6EE]/14 text-[#C8B296] hover:text-[#FAF6EE] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              {alert.unread ? (
                                <MailOpen className="w-3.5 h-3.5" />
                              ) : (
                                <Mail className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDismiss?.(alert.id);
                              }}
                              title="Dismiss alert"
                              aria-label="Dismiss alert"
                              className="opacity-65 group-hover:opacity-100 w-7 h-7 rounded-full hover:bg-[#C94A38]/28 text-[#C8B296] hover:text-[#F6C8C0] flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>

                            <ArrowUpRight className="w-4 h-4 text-[#D8C5AE] opacity-40 group-hover:opacity-100 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </nav>

          {/* Right: Tilted Preview Card */}
          <aside className="hidden lg:flex items-center justify-center">
            {activeAlert ? (
              <div
                onClick={() => handleOpenAlert(activeAlert)}
                role="button"
                tabIndex={-1}
                style={{
                  transform: revealed
                    ? `translateY(0px) rotate(${cardTilt}deg) scale(1)`
                    : undefined,
                  transitionDelay: revealed ? '120ms' : '0ms',
                }}
                className="nsc-card-swing w-full max-w-[360px] bg-[#FAF9F6] rounded-[28px] p-3.5 shadow-[0_28px_64px_-16px_rgba(0,0,0,0.58)] cursor-pointer hover:scale-[1.02] transition-transform"
              >
                <div className="relative aspect-[4/3] w-full rounded-[20px] overflow-hidden bg-[#E7E0D3]">
                  {activePhoto ? (
                    <img
                      key={activePhoto}
                      src={activePhoto}
                      alt={activeAlert.reportTitle}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <CategoryScene
                      category={activeIssue?.category || 'Public Space'}
                      title={activeAlert.reportTitle}
                    />
                  )}

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold shadow-xs ${
                        TONE_BADGE[activeAlert.tone] || TONE_BADGE.taupe
                      }`}
                    >
                      {(() => {
                        const Icon = KIND_ICON[activeAlert.kind] || Bell;
                        return <Icon className="w-3 h-3" strokeWidth={2.3} />;
                      })()}
                      {activeIssue?.status || 'Update'}
                    </span>

                    <span className="px-2.5 py-1 rounded-full bg-[#261D17]/80 backdrop-blur-xs text-[#FAF6EE] text-[10.5px] font-bold tabular-nums">
                      #{activeAlert.issueId}
                    </span>
                  </div>
                </div>

                <div className="pt-4 px-2 pb-2 space-y-2.5">
                  <div>
                    <h3 className="font-display text-[19px] font-extrabold text-[#2E261F] leading-snug">
                      {activeAlert.reportTitle}
                    </h3>
                    <p className="inline-flex items-center gap-1 text-[12px] font-medium text-[#7A6D60] mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#A38D74]" />
                      {activeAlert.location}
                    </p>
                  </div>

                  <p className="text-[12.5px] text-[#5C4E42] leading-relaxed line-clamp-2">
                    {activeIssue?.description || activeAlert.body}
                  </p>

                  <div className="pt-2 border-t border-[#ECE6DA] flex items-center justify-between text-[11.5px] font-bold text-[#4A3B31]">
                    <span className="inline-flex items-center gap-1 text-[#7A6D60] tabular-nums">
                      <ThumbsUp className="w-3.5 h-3.5 text-[#A38D74]" />
                      {Number(activeIssue?.supports ?? 1)} supports
                    </span>
                    <span className="inline-flex items-center gap-1">
                      Open dossier
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  transform: revealed
                    ? 'translateY(0px) rotate(2deg) scale(1)'
                    : undefined,
                }}
                className="nsc-card-swing w-full max-w-[330px] rounded-[28px] border border-[#FAF6EE]/14 bg-[#FAF6EE]/6 p-8 text-center text-[#C8B296]"
              >
                <Bell className="w-6 h-6 mx-auto mb-2.5 opacity-80" />
                <p className="font-display text-lg font-bold text-[#FAF6EE]">
                  Quiet neighborhood
                </p>
                <p className="text-[12.5px] mt-1">
                  Hover any alert on the left to preview its civic dossier here.
                </p>
              </div>
            )}
          </aside>
        </div>

        {/* Footer + Live Curve Controls */}
        <footer className="relative flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#FAF6EE]/10 shrink-0">
          <div className="nsc-mask">
            <div
              className="nsc-mask-inner flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-[#A89682]"
              style={{ transitionDelay: '160ms' }}
            >
              <span>Esc to close · Click any alert to open its report</span>
              {dismissedCount > 0 && onRestoreDismissed && (
                <button
                  type="button"
                  onClick={onRestoreDismissed}
                  className="inline-flex items-center gap-1 font-bold text-[#E5D3BC] hover:text-[#FAF6EE] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restore ({dismissedCount})
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 font-bold text-[#E5D3BC] hover:text-[#FAF6EE] transition-colors cursor-pointer"
                >
                  <Settings className="w-3 h-3" />
                  Alert preferences
                </button>
              )}
            </div>
          </div>

          <div className="relative nsc-mask">
            <div className="nsc-mask-inner" style={{ transitionDelay: '180ms' }}>
              <button
                type="button"
                onClick={() => setShowMotionControls((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                  showMotionControls
                    ? 'bg-[#FAF6EE] border-[#FAF6EE] text-[#261D17]'
                    : 'bg-[#FAF6EE]/6 border-[#FAF6EE]/15 text-[#D2C1AB] hover:bg-[#FAF6EE]/14'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                Motion
              </button>
            </div>
          </div>

          {showMotionControls && (
            <div className="absolute right-0 bottom-12 w-64 rounded-2xl bg-[#FAF9F6] text-[#2E261F] p-4 shadow-2xl border border-[#E2DACB] space-y-3 z-20">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Curve depth</span>
                  <span className="tabular-nums text-[#7A6D60]">{curveDepth}px</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={280}
                  step={5}
                  value={curveDepth}
                  onChange={(e) => setCurveDepth(Number(e.target.value))}
                  className="w-full accent-[#4A3B31]"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-bold">
                  <span>Fall time</span>
                  <span className="tabular-nums text-[#7A6D60]">{fallTime}ms</span>
                </div>
                <input
                  type="range"
                  min={420}
                  max={1200}
                  step={20}
                  value={fallTime}
                  onChange={(e) => setFallTime(Number(e.target.value))}
                  className="w-full accent-[#4A3B31]"
                />
              </div>

              <button
                type="button"
                onClick={handleReplay}
                className="w-full py-1.5 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[11.5px] font-bold transition-colors cursor-pointer"
              >
                Replay drop
              </button>
            </div>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
}
