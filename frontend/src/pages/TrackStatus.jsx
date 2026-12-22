import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Construction,
  Droplets,
  Lightbulb,
  MapPin,
  RotateCcw,
  Share2,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import { getDisplayDescription, getDisplayTitle } from '../lib/localReports';
import SitePriorityPanel from '../components/SitePriorityPanel';

const CATEGORY_STYLE = {
  Road: { icon: Construction, bg: 'bg-[#F5E8E4]', fg: 'text-[#B24A38]' },
  Waste: { icon: Trash2, bg: 'bg-[#EAF1E8]', fg: 'text-[#3F703B]' },
  Streetlight: { icon: Lightbulb, bg: 'bg-[#F7EFE0]', fg: 'text-[#A06B22]' },
  'Water / Drain': { icon: Droplets, bg: 'bg-[#E7EFF3]', fg: 'text-[#3A6278]' },
  'Public Space': { icon: Trees, bg: 'bg-[#EEECE4]', fg: 'text-[#665644]' },
};

const SEVERITY_BASE = {
  Road: 26,
  'Water / Drain': 25,
  Streetlight: 23,
  Waste: 22,
  'Public Space': 18,
};

const TIMELINE_STAGES = [
  {
    id: 'submitted',
    short: 'Submitted',
    label: 'Report submitted',
    desc: 'Your issue has been logged with its category, details, and approximate map pin.',
  },
  {
    id: 'verified',
    short: 'Verified',
    label: 'Verified by ward office',
    desc: 'The local authority reviewed and confirmed this report as an active civic issue.',
  },
  {
    id: 'assigned',
    short: 'Assigned',
    label: 'Assigned to team',
    desc: 'Routed to the responsible maintenance crew for scheduling and inspection.',
  },
  {
    id: 'progress',
    short: 'In progress',
    label: 'Work in progress',
    desc: 'Field staff are actively repairing or clearing this issue on-site.',
  },
  {
    id: 'resolved',
    short: 'Awaiting check',
    label: 'Resolved — awaiting confirmation',
    desc: 'The department marked this work complete and is waiting for resident verification.',
  },
  {
    id: 'closed',
    short: 'Closed',
    label: 'Confirmed & closed',
    desc: 'Verified resolved on-site by residents and permanently recorded as closed.',
  },
];

function getStatusMeta(status = '') {
  const s = status.toLowerCase();
  if (s.includes('closed') || s.includes('confirmed')) {
    return {
      step: 5,
      label: 'Closed',
      pill: 'bg-[#EAF2E9] text-[#2F6832]',
      dot: 'bg-[#3F8A3E]',
      accent: '#3F8A3E',
    };
  }
  if (s.includes('awaiting') || s.includes('resolved')) {
    return {
      step: 4,
      label: 'Needs check',
      pill: 'bg-[#FAF0E3] text-[#94531E]',
      dot: 'bg-[#C47A29]',
      accent: '#C47A29',
    };
  }
  if (s.includes('reopen')) {
    return {
      step: 4,
      label: 'Reopened',
      pill: 'bg-[#F9EAE7] text-[#A23626]',
      dot: 'bg-[#C94A38]',
      accent: '#C94A38',
    };
  }
  if (s.includes('progress')) {
    return {
      step: 3,
      label: 'In progress',
      pill: 'bg-[#EDF3EC] text-[#356936]',
      dot: 'bg-[#4E8C4A]',
      accent: '#4E8C4A',
    };
  }
  if (s.includes('assigned')) {
    return {
      step: 2,
      label: 'Assigned',
      pill: 'bg-[#F2EDF6] text-[#604078]',
      dot: 'bg-[#7A5699]',
      accent: '#7A5699',
    };
  }
  if (s.includes('verified')) {
    return {
      step: 1,
      label: 'Verified',
      pill: 'bg-[#EAF0F5] text-[#355A75]',
      dot: 'bg-[#4A6C82]',
      accent: '#4A6C82',
    };
  }
  return {
    step: 0,
    label: 'Submitted',
    pill: 'bg-[#EFEBE2] text-[#5C4B3E]',
    dot: 'bg-[#A38D74]',
    accent: '#A38D74',
  };
}

export default function TrackStatus({
  issue,
  user,
  inDrawer = false,
  onBack,
  onSupport,
  onConfirmResolved,
  onReopen,
  onRequireLogin,
}) {
  const [copied, setCopied] = useState(false);
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenError, setReopenError] = useState('');
  const [justSupported, setJustSupported] = useState(false);
  const [previewStage, setPreviewStage] = useState(null);
  const [journeyReady, setJourneyReady] = useState(false);

  const copyTimerRef = useRef(null);
  const supportTimerRef = useRef(null);

  useEffect(() => {
    setShowReopenBox(false);
    setReopenReason('');
    setReopenError('');
    setCopied(false);
    setJustSupported(false);
    setPreviewStage(null);
  }, [issue?.id, issue?.status]);

  useEffect(() => {
    setJourneyReady(false);
    const t = setTimeout(() => setJourneyReady(true), inDrawer ? 240 : 60);
    return () => clearTimeout(t);
  }, [issue?.id, inDrawer]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (supportTimerRef.current) clearTimeout(supportTimerRef.current);
    };
  }, []);

  const latNum = Number(issue?.lat);
  const lngNum = Number(issue?.lng);
  const hasCoords =
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum !== 0 &&
    lngNum !== 0;

  const statusText = issue?.status || 'Submitted';
  const lowerStatus = statusText.toLowerCase();
  const isClosed =
    lowerStatus.includes('closed') || lowerStatus.includes('confirmed');
  const isReopened = lowerStatus.includes('reopen');
  const needsConfirm =
    !isClosed &&
    !isReopened &&
    (lowerStatus.includes('awaiting') || lowerStatus.includes('resolved'));
  const statusMeta = getStatusMeta(statusText);
  const supports = Number(issue?.supports ?? 1);

  const priority = useMemo(() => {
    const custom = issue?.priorityBreakdown || {};
    const severity = custom.severity ?? (SEVERITY_BASE[issue?.category] || 22);
    const supportScore =
      custom.support ?? Math.min(25, Math.max(1, Math.round(supports * 0.75)));
    const age = custom.age ?? (isClosed ? 6 : 9);
    const sensitive = custom.sensitive ?? 4;
    const hotspot = custom.hotspot ?? 4;
    const total = Math.min(
      100,
      issue?.priorityScore ?? severity + supportScore + age + sensitive + hotspot
    );

    let level = 'Moderate priority';
    let accent = '#B3742B';
    let pill = 'bg-[#FAF0E3] text-[#8F531D]';
    if (total >= 65) {
      level = 'High priority';
      accent = '#C94A38';
      pill = 'bg-[#F9EAE7] text-[#A23626]';
    } else if (total < 40) {
      level = 'Standard priority';
      accent = '#3F8A3E';
      pill = 'bg-[#EAF2E9] text-[#2F6832]';
    }

    return {
      total,
      level,
      accent,
      pill,
      bars: [
        { label: 'Severity', value: severity, max: 35, color: '#C94A38' },
        {
          label: 'Community support',
          value: supportScore,
          max: 25,
          color: '#3F8A3E',
        },
        { label: 'Age / waiting time', value: age, max: 20, color: '#B3742B' },
        {
          label: 'Sensitive location',
          value: sensitive,
          max: 10,
          color: '#4A6C82',
        },
        {
          label: 'Recurring hotspot',
          value: hotspot,
          max: 10,
          color: '#8C765E',
        },
      ],
    };
  }, [issue, supports, isClosed]);

  if (!issue) return null;

  const title = getDisplayTitle(issue);
  const description = getDisplayDescription(issue, title);
  const cat = CATEGORY_STYLE[issue.category] || CATEGORY_STYLE['Public Space'];
  const CatIcon = cat.icon;

  const stageList = isReopened
    ? [
        ...TIMELINE_STAGES.slice(0, 5),
        {
          id: 'reopened',
          short: 'Reopened',
          label: 'Reopened for follow-up',
          desc:
            issue.reopenReason ||
            'A resident reopened this report for follow-up inspection and repair.',
          isReopenNode: true,
        },
      ]
    : TIMELINE_STAGES;

  const activeStageIndex = isReopened ? stageList.length - 1 : statusMeta.step;
  const focusedStageIndex =
    previewStage !== null ? previewStage : activeStageIndex;
  const focusedStage = stageList[focusedStageIndex] || stageList[activeStageIndex];

  const railInset = 100 / (stageList.length * 2);
  const railSpan = 100 - railInset * 2;
  const activeRatio = activeStageIndex / Math.max(1, stageList.length - 1);
  const fillWidth = journeyReady ? railSpan * activeRatio : 0;
  const pointerLeft =
    railInset + railSpan * (focusedStageIndex / Math.max(1, stageList.length - 1));

  const currentBeaconColor = isReopened
    ? 'rgba(201, 74, 56, 0.28)'
    : needsConfirm
    ? 'rgba(196, 122, 41, 0.28)'
    : 'rgba(74, 59, 49, 0.24)';

  const handleShare = async () => {
    const shareText = `NagarSetu Report #${issue.id}: ${title} (${
      issue.location || 'Dhaka'
    }) — Status: ${statusText}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleSupportClick = () => {
    if (user?.isGuest) {
      onRequireLogin?.();
      return;
    }
    onSupport?.(issue.id);
    setJustSupported(true);
    if (supportTimerRef.current) clearTimeout(supportTimerRef.current);
    supportTimerRef.current = setTimeout(() => setJustSupported(false), 1400);
  };

  const handleConfirmClick = () => {
    if (user?.isGuest) {
      onRequireLogin?.();
      return;
    }
    onConfirmResolved?.(issue.id);
  };

  const handleReopenSubmit = (e) => {
    e.preventDefault();
    if (user?.isGuest) {
      onRequireLogin?.();
      return;
    }
    if (reopenReason.trim().length < 5) {
      setReopenError('Write a brief reason (at least 5 characters).');
      return;
    }
    setReopenError('');
    onReopen?.(issue.id, reopenReason.trim());
    setShowReopenBox(false);
    setReopenReason('');
  };

  return (
    <div className={inDrawer ? 'w-full pb-12' : 'min-h-screen w-full bg-[#ECEAE2] pb-24 md:pb-14'}>
      <style>{`
        @keyframes nsjPulseRing {
          0% { transform: scale(1); opacity: 0.72; }
          100% { transform: scale(1.95); opacity: 0; }
        }
        @keyframes nsjCheckDraw {
          from { stroke-dashoffset: 20; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes nsjNodePop {
          0% { transform: scale(0.65); opacity: 0; }
          70% { transform: scale(1.12); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes nsjLineSheen {
          0% { transform: translateX(-100%); opacity: 0; }
          25% { opacity: 0.85; }
          75% { opacity: 0.85; }
          100% { transform: translateX(300%); opacity: 0; }
        }
        @keyframes nsjStageSwap {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nsjInnerBreath {
          0%, 100% { transform: scale(0.88); opacity: 0.9; }
          50% { transform: scale(1.15); opacity: 1; }
        }
        .nsj-pulse-ring {
          animation: nsjPulseRing 2.1s cubic-bezier(0.22, 1, 0.36, 1) infinite;
        }
        .nsj-inner-dot {
          animation: nsjInnerBreath 1.8s ease-in-out infinite;
        }
        .nsj-node-pop {
          animation: nsjNodePop 0.48s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .nsj-check-path {
          stroke-dasharray: 20;
          stroke-dashoffset: 20;
          animation: nsjCheckDraw 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .nsj-sheen {
          animation: nsjLineSheen 2.9s ease-in-out infinite;
        }
        .nsj-stage-swap {
          animation: nsjStageSwap 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .nsj-pulse-ring, .nsj-inner-dot, .nsj-node-pop, .nsj-check-path, .nsj-sheen, .nsj-stage-swap {
            animation: none !important;
          }
          .nsj-check-path {
            stroke-dashoffset: 0;
          }
        }
      `}</style>

      {inDrawer && (
        <div className="sticky top-0 z-30 bg-[#ECEAE2]/90 backdrop-blur-md border-b border-[#DED6C8] px-5 sm:px-7 py-3.5 flex items-center justify-between gap-3 sm:rounded-tl-[32px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[12px] font-bold text-[#7A6D60] shrink-0">
              My Reports
            </span>
            <span className="text-[#C4B9A7]">/</span>
            <span className="text-[13px] font-extrabold text-[#2E261F] tabular-nums truncate">
              #{issue.id} · {issue.category || 'Issue'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAF9F6] border border-[#DFD6C7] hover:border-[#C2B7A6] text-[12px] font-bold text-[#3F3128] transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3F8A3E]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#7A6E61]" />
                  <span className="hidden sm:inline">Share</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onBack}
              aria-label="Close report details"
              className="w-8 h-8 rounded-full bg-[#FAF9F6] hover:bg-[#4A3B31] border border-[#DFD6C7] hover:border-[#4A3B31] text-[#3F3128] hover:text-[#FAF9F6] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div
        className={
          inDrawer
            ? 'px-5 sm:px-7 pt-5 space-y-5'
            : 'max-w-5xl mx-auto px-5 sm:px-8 pt-6 sm:pt-9 space-y-5'
        }
      >
        {!inDrawer && (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-[13px] font-bold text-[#5C4B3E] hover:text-[#2E261F] transition cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#FAF9F6] border border-[#E0D9CC] flex items-center justify-center">
                <ArrowLeft className="w-3.5 h-3.5" />
              </span>
              <span>Back to My Reports</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF9F6] border border-[#E0D9CC] hover:border-[#C2B7A6] text-[12px] font-bold text-[#3F3128] transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3F8A3E]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-[#7A6E61]" />
                  <span>Share</span>
                </>
              )}
            </button>
          </div>
        )}

        <section className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] p-5 sm:p-7 shadow-[0_3px_18px_-8px_rgba(63,49,40,0.08)]">
          <div
            className={`grid gap-6 items-start ${
              issue.photoUrl ? 'lg:grid-cols-[minmax(0,1fr)_250px]' : ''
            }`}
          >
            <div className="min-w-0 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.bg} ${cat.fg}`}
                  >
                    <CatIcon className="w-[18px] h-[18px]" strokeWidth={2} />
                  </span>
                  <div className="leading-tight">
                    <span className="block text-[12px] font-bold text-[#3F3128]">
                      {issue.category || 'Civic issue'}
                    </span>
                    <span className="block text-[11px] font-medium text-[#8A7E70] tabular-nums">
                      Report #{issue.id}
                      {issue.simulated ? ' · Local draft' : ''}
                    </span>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold ${statusMeta.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                  {statusText}
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-[26px] sm:text-[32px] font-extrabold text-[#2E261F] leading-[1.15] tracking-tight">
                  {title}
                </h1>
                {description && (
                  <p className="text-[14.5px] text-[#5F5246] leading-relaxed max-w-2xl">
                    {description}
                  </p>
                )}
              </div>

              {isClosed && (
                <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#EAF2E9] text-[12px] font-bold text-[#2F6832]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Confirmed resolved by citizen sign-off</span>
                </div>
              )}

              {issue.reopenReason && (
                <div className="rounded-2xl bg-[#F9EAE7] px-4 py-3 text-[13px] text-[#8E2F20] max-w-2xl">
                  <span className="block text-[11px] font-bold uppercase tracking-wide opacity-80 mb-0.5">
                    Reopen reason
                  </span>
                  <span className="font-medium leading-relaxed">
                    {issue.reopenReason}
                  </span>
                </div>
              )}

              {needsConfirm && (
                <div className="rounded-2xl bg-[#FAF0E3] border border-[#E7CEB0] p-4 sm:p-5 space-y-3 max-w-2xl">
                  <div>
                    <p className="text-[14px] font-bold text-[#2E261F]">
                      Is this fixed on-site?
                    </p>
                    <p className="text-[12.5px] text-[#7D5836] mt-0.5">
                      The department marked this work done. Confirm once you check it, or reopen immediately.
                    </p>
                  </div>

                  {!showReopenBox ? (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleConfirmClick}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#357238] hover:bg-[#2A5D2C] text-[#FAF9F6] text-[12px] font-bold transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                        Confirm fixed
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReopenBox(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FAF9F6] hover:bg-white border border-[#D8B894] text-[#874B1B] text-[12px] font-bold transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Still not fixed? Reopen
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleReopenSubmit} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[12px] font-bold text-[#5C4B3E]">
                          What still needs fixing?
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setShowReopenBox(false);
                            setReopenError('');
                          }}
                          className="text-[#8A7F72] hover:text-[#2E261F] cursor-pointer"
                          aria-label="Cancel reopen"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={reopenReason}
                        onChange={(e) => {
                          setReopenReason(e.target.value);
                          setReopenError('');
                        }}
                        placeholder="e.g. Garbage piled back up / streetlight still dark..."
                        className="w-full rounded-xl bg-[#FAF9F6] border border-[#D8CBB8] focus:border-[#B86B1F] p-3 text-[13px] font-medium text-[#2E261F] placeholder:text-[#9A9083] focus:outline-none resize-none"
                      />
                      {reopenError && (
                        <p className="text-[11px] font-semibold text-[#C94A38]">
                          {reopenError}
                        </p>
                      )}
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-full bg-[#C94A38] hover:bg-[#AC3C2C] text-white text-[12px] font-bold transition cursor-pointer"
                      >
                        Send back & reopen
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {issue.photoUrl && (
              <figure className="space-y-1.5">
                <div className="rounded-[18px] overflow-hidden border border-[#E6DFD3] bg-[#EAE5D9] h-48 lg:h-52">
                  <img
                    src={issue.photoUrl}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="text-[11px] text-[#8E8173] text-right">
                  Evidence photo · EXIF stripped
                </figcaption>
              </figure>
            )}
          </div>

          <div className="mt-5 rounded-2xl bg-[#F3EFE6] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] font-medium text-[#54463B]">
              {issue.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#C94A38] shrink-0" />
                  <span>{issue.location}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <ThumbsUp className="w-4 h-4 text-[#9B866E] shrink-0" />
                <span>
                  {supports}{' '}
                  {supports === 1 ? 'resident supports' : 'residents support'}
                </span>
              </span>
              {issue.timeLabel && (
                <span className="inline-flex items-center gap-1.5 text-[#7A6D60]">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{issue.timeLabel}</span>
                </span>
              )}
            </div>

            {!isClosed && (
              <button
                type="button"
                onClick={handleSupportClick}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[12px] font-bold transition-colors cursor-pointer shrink-0 active:scale-95 ${
                  justSupported
                    ? 'bg-[#3F8A3E] text-[#FAF9F6]'
                    : 'bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6]'
                }`}
              >
                {justSupported ? (
                  <>
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                    <span>Supported!</span>
                  </>
                ) : (
                  <>
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>Support this issue</span>
                  </>
                )}
              </button>
            )}
          </div>
        </section>

        <section className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] p-5 sm:p-7 shadow-[0_3px_18px_-8px_rgba(63,49,40,0.08)] space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-[#2E261F]">
                Resolution Journey
              </h2>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[10px] font-bold text-[#7A6D60]">
                {!isClosed && (
                  <span
                    className="w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ backgroundColor: statusMeta.accent }}
                  />
                )}
                {isClosed ? 'Complete' : 'Live'}
              </span>
            </div>
            <span className="text-[12px] font-semibold text-[#7A6D60] tabular-nums">
              Stage {isClosed ? stageList.length : activeStageIndex + 1} of{' '}
              {stageList.length}
            </span>
          </div>

          <div className="hidden md:block">
            <div className="relative pt-2 pb-1">
              <div
                className="absolute top-[22px] h-[3px] rounded-full bg-[#E8E2D7]"
                style={{ left: `${railInset}%`, right: `${railInset}%` }}
              />

              <div
                className="absolute top-[22px] h-[3px] rounded-full overflow-hidden"
                style={{
                  left: `${railInset}%`,
                  width: `${fillWidth}%`,
                  backgroundColor: isClosed ? '#3F8A3E' : statusMeta.accent,
                  transition: 'width 760ms cubic-bezier(0.22, 1, 0.36, 1), background-color 300ms ease',
                }}
              >
                {!isClosed && fillWidth > 0 && (
                  <span
                    className="nsj-sheen absolute inset-y-0 w-1/3"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent, rgba(255,255,255,0.75), transparent)',
                    }}
                  />
                )}
              </div>

              <div
                className="relative grid gap-1.5"
                style={{
                  gridTemplateColumns: `repeat(${stageList.length}, minmax(0, 1fr))`,
                }}
              >
                {stageList.map((stage, idx) => {
                  const isDone =
                    idx < activeStageIndex || (isClosed && idx === activeStageIndex);
                  const isCurrent = !isClosed && idx === activeStageIndex;
                  const isFocused = idx === focusedStageIndex;
                  const isReopenNode = Boolean(stage.isReopenNode);
                  const delayMs = idx * 95;

                  return (
                    <button
                      key={`${issue.id}-${stage.id}`}
                      type="button"
                      onClick={() => setPreviewStage(idx)}
                      className="flex flex-col items-center gap-2.5 text-center group cursor-pointer focus:outline-none"
                    >
                      <span className="relative w-8 h-8 flex items-center justify-center">
                        {isCurrent && (
                          <span
                            className="nsj-pulse-ring absolute inset-0 rounded-full pointer-events-none"
                            style={{ backgroundColor: currentBeaconColor }}
                          />
                        )}

                        <span
                          className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center transition-transform duration-200 ${
                            isDone
                              ? 'bg-[#3F8A3E] text-[#FAF9F6] nsj-node-pop shadow-[0_2px_8px_rgba(63,138,62,0.28)]'
                              : isCurrent
                              ? isReopenNode
                                ? 'bg-[#C94A38] text-white nsj-node-pop shadow-[0_3px_10px_rgba(201,74,56,0.34)]'
                                : needsConfirm
                                ? 'bg-[#C47A29] text-white nsj-node-pop shadow-[0_3px_10px_rgba(196,122,41,0.34)]'
                                : 'bg-[#4A3B31] text-[#FAF9F6] nsj-node-pop shadow-[0_3px_10px_rgba(74,59,49,0.32)]'
                              : 'bg-[#FAF9F6] border-2 border-[#D4CCB9] group-hover:border-[#A38D74]'
                          } ${isFocused ? 'scale-110' : 'group-hover:scale-105'}`}
                          style={
                            isDone || isCurrent
                              ? { animationDelay: `${delayMs}ms` }
                              : undefined
                          }
                        >
                          {isDone ? (
                            <svg
                              viewBox="0 0 16 16"
                              className="w-4 h-4"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M3.5 8.5L6.5 11.5L12.5 4.8"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="nsj-check-path"
                                style={{ animationDelay: `${delayMs + 140}ms` }}
                              />
                            </svg>
                          ) : isCurrent && isReopenNode ? (
                            <RotateCcw className="w-3.5 h-3.5" />
                          ) : isCurrent ? (
                            <span className="nsj-inner-dot w-2.5 h-2.5 rounded-full bg-[#FAF9F6]" />
                          ) : null}
                        </span>
                      </span>

                      <span
                        className={`text-[11.5px] leading-tight transition-colors ${
                          isFocused
                            ? 'font-bold text-[#2E261F]'
                            : isDone || isCurrent
                            ? 'font-semibold text-[#54463B]'
                            : 'font-medium text-[#9A8E80] group-hover:text-[#5C4B3E]'
                        }`}
                      >
                        {stage.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative mt-4">
              <span
                className="w-3 h-3 bg-[#F3EFE6] rotate-45 absolute -top-1.5 -ml-1.5 rounded-[2px] pointer-events-none"
                style={{
                  left: `${pointerLeft}%`,
                  transition: 'left 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />

              <div className="relative rounded-2xl bg-[#F3EFE6] px-5 py-4 overflow-hidden">
                <div
                  key={`${issue.id}-${focusedStage.id}`}
                  className="nsj-stage-swap flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-bold text-[#2E261F]">
                        {focusedStage.label}
                      </span>
                      {focusedStageIndex === activeStageIndex && !isClosed && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] text-[10px] font-bold text-[#5C4B3E]">
                          Current
                        </span>
                      )}
                      {(focusedStageIndex < activeStageIndex || isClosed) &&
                        focusedStageIndex <= activeStageIndex && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EAF2E9] text-[10px] font-bold text-[#2F6832]">
                            Done
                          </span>
                        )}
                      {focusedStageIndex > activeStageIndex && !isClosed && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FAF9F6] text-[10px] font-bold text-[#8A7E70]">
                          Upcoming
                        </span>
                      )}
                    </div>
                    <p className="text-[13px] text-[#66594C] mt-0.5">
                      {focusedStage.desc}
                    </p>
                  </div>

                  {previewStage !== null && previewStage !== activeStageIndex && (
                    <button
                      type="button"
                      onClick={() => setPreviewStage(null)}
                      className="text-[12px] font-bold text-[#4A3B31] hover:underline shrink-0 cursor-pointer self-start sm:self-center"
                    >
                      Back to current
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <ol className="md:hidden space-y-1">
            {stageList.map((stage, idx) => {
              const isDone =
                idx < activeStageIndex || (isClosed && idx === activeStageIndex);
              const isCurrent = !isClosed && idx === activeStageIndex;
              const isLast = idx === stageList.length - 1;
              const isReopenNode = Boolean(stage.isReopenNode);

              return (
                <li
                  key={stage.id}
                  className="nsj-stage-swap relative flex gap-3.5 pb-4 last:pb-0"
                  style={{ animationDelay: `${idx * 60}ms` }}
                >
                  {!isLast && (
                    <span
                      className={`w-[2px] absolute left-[11px] top-7 bottom-0 rounded-full transition-colors duration-500 ${
                        isDone ? 'bg-[#3F8A3E]/60' : 'bg-[#E3DDD0]'
                      }`}
                    />
                  )}
                  <span className="relative z-10 w-6 h-6 shrink-0 flex items-center justify-center mt-0.5">
                    {isCurrent && (
                      <span
                        className="nsj-pulse-ring absolute inset-0 rounded-full pointer-events-none"
                        style={{ backgroundColor: currentBeaconColor }}
                      />
                    )}
                    <span
                      className={`relative w-6 h-6 rounded-full flex items-center justify-center ${
                        isDone
                          ? 'bg-[#3F8A3E] text-[#FAF9F6]'
                          : isCurrent
                          ? isReopenNode
                            ? 'bg-[#C94A38] text-white'
                            : 'bg-[#4A3B31] text-[#FAF9F6]'
                          : 'bg-[#FAF9F6] border-2 border-[#D4CCB9]'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                      ) : isCurrent ? (
                        <span className="nsj-inner-dot w-2 h-2 rounded-full bg-[#FAF9F6]" />
                      ) : null}
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-[14px] leading-snug ${
                        isDone || isCurrent
                          ? 'font-bold text-[#2E261F]'
                          : 'font-medium text-[#9A8E80]'
                      }`}
                    >
                      {stage.label}
                    </p>
                    <p
                      className={`text-[12.5px] mt-0.5 leading-snug ${
                        isDone || isCurrent ? 'text-[#6B5E52]' : 'text-[#A89E91]'
                      }`}
                    >
                      {stage.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <SitePriorityPanel
          issue={issue}
          priority={priority}
          supports={supports}
          isClosed={isClosed}
          justSupported={justSupported}
          hasCoords={hasCoords}
          latNum={latNum}
          lngNum={lngNum}
          inDrawer={inDrawer}
          onSupport={handleSupportClick}
        />
      </div>
    </div>
  );
}
