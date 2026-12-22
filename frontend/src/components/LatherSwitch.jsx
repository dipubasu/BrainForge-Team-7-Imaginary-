import { useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { applyTheme } from '../lib/preferences';

const FLOOD_DURATION = 660;
const FLOOD_EASING = 'cubic-bezier(0.32, 0.72, 0, 1)';

function spawnWavefrontRing(cx, cy, maxRadius, nextIsDark) {
  if (typeof document === 'undefined') return;
  const ring = document.createElement('div');
  ring.setAttribute('aria-hidden', 'true');
  const size = maxRadius * 2;
  const stroke = nextIsDark
    ? 'rgba(218, 178, 120, 0.5)'
    : 'rgba(232, 190, 122, 0.62)';

  // Lightweight compositor-only ring (no heavy inset blur shadows)
  Object.assign(ring.style, {
    position: 'fixed',
    left: `${cx}px`,
    top: `${cy}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '9999px',
    transform: 'translate3d(-50%, -50%, 0) scale(0.01)',
    pointerEvents: 'none',
    zIndex: '99998',
    boxSizing: 'border-box',
    border: `2px solid ${stroke}`,
    willChange: 'transform, opacity',
  });

  document.body.appendChild(ring);
  const anim = ring.animate(
    [
      { transform: 'translate3d(-50%, -50%, 0) scale(0.01)', opacity: 0.9 },
      { transform: 'translate3d(-50%, -50%, 0) scale(0.55)', opacity: 0.55, offset: 0.55 },
      { transform: 'translate3d(-50%, -50%, 0) scale(1.03)', opacity: 0 },
    ],
    {
      duration: FLOOD_DURATION + 40,
      easing: FLOOD_EASING,
      fill: 'forwards',
    }
  );
  anim.onfinish = () => ring.remove();
  anim.oncancel = () => ring.remove();
}

function runFallbackFlood(cx, cy, maxRadius, nextTheme, onCommit, onDone) {
  const overlay = document.createElement('div');
  overlay.setAttribute('aria-hidden', 'true');
  const size = maxRadius * 2;

  Object.assign(overlay.style, {
    position: 'fixed',
    left: `${cx}px`,
    top: `${cy}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: '9999px',
    transform: 'translate3d(-50%, -50%, 0) scale(0)',
    background: nextTheme === 'dark' ? '#18130F' : '#ECEAE2',
    pointerEvents: 'none',
    zIndex: '99997',
    willChange: 'transform, opacity',
  });

  document.body.appendChild(overlay);
  const expand = overlay.animate(
    [
      { transform: 'translate3d(-50%, -50%, 0) scale(0)' },
      { transform: 'translate3d(-50%, -50%, 0) scale(1.02)' },
    ],
    {
      duration: 460,
      easing: FLOOD_EASING,
      fill: 'forwards',
    }
  );

  expand.onfinish = () => {
    applyTheme(nextTheme);
    onCommit?.(nextTheme);
    const fade = overlay.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 220, easing: 'ease-out', fill: 'forwards' }
    );
    fade.onfinish = () => {
      overlay.remove();
      onDone?.();
    };
  };
  expand.oncancel = () => {
    overlay.remove();
    onDone?.();
  };
}

export default function LatherSwitch({
  theme = 'light',
  onChange,
  disabled = false,
}) {
  const isDark = theme === 'dark';
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `nsLatherEclipse-${safeId}`;
  const sunGradId = `nsLatherSun-${safeId}`;
  const moonGradId = `nsLatherMoon-${safeId}`;

  const btnRef = useRef(null);
  const bubbleRef = useRef(null);
  const activeTransitionRef = useRef(null);
  const [burstKey, setBurstKey] = useState(0);
  const [isSwelling, setIsSwelling] = useState(false);

  useEffect(() => {
    if (!isSwelling) return;
    const t = setTimeout(() => setIsSwelling(false), 620);
    return () => clearTimeout(t);
  }, [isSwelling]);

  useEffect(() => {
    return () => {
      document.documentElement.classList.remove('ns-theme-flooding');
    };
  }, []);

  const handleToggle = () => {
    if (disabled) return;

    // Allow rapid re-toggling by cancelling any in-flight view transition cleanly
    if (activeTransitionRef.current?.skipTransition) {
      try {
        activeTransitionRef.current.skipTransition();
      } catch {
        // Ignore already finished
      }
      activeTransitionRef.current = null;
    }

    const nextTheme = isDark ? 'light' : 'dark';
    const nextIsDark = nextTheme === 'dark';

    setIsSwelling(true);
    setBurstKey((k) => k + 1);

    const anchorEl = bubbleRef.current || btnRef.current;
    const rect = anchorEl?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const maxRadius =
      Math.hypot(
        Math.max(cx, window.innerWidth - cx),
        Math.max(cy, window.innerHeight - cy)
      ) + 48;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      applyTheme(nextTheme);
      onChange?.(nextTheme);
      return;
    }

    spawnWavefrontRing(cx, cy, maxRadius, nextIsDark);

    if (typeof document.startViewTransition === 'function') {
      const htmlEl = document.documentElement;
      htmlEl.classList.add('ns-theme-flooding');

      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => {
            applyTheme(nextTheme);
            onChange?.(nextTheme);
          });
        });

        activeTransitionRef.current = transition;

        transition.ready
          .then(() => {
            htmlEl.animate(
              {
                clipPath: [
                  `circle(0px at ${cx}px ${cy}px)`,
                  `circle(${maxRadius}px at ${cx}px ${cy}px)`,
                ],
              },
              {
                duration: FLOOD_DURATION,
                easing: FLOOD_EASING,
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            // Safe ignore if interrupted
          });

        transition.finished.finally(() => {
          if (activeTransitionRef.current === transition) {
            activeTransitionRef.current = null;
          }
          htmlEl.classList.remove('ns-theme-flooding');
        });
      } catch {
        htmlEl.classList.remove('ns-theme-flooding');
        runFallbackFlood(cx, cy, maxRadius, nextTheme, onChange, () => {
          activeTransitionRef.current = null;
        });
      }
      return;
    }

    runFallbackFlood(cx, cy, maxRadius, nextTheme, onChange, () => {
      activeTransitionRef.current = null;
    });
  };

  return (
    <div className="ns-lather-root relative inline-flex items-center select-none">
      <style>{`
        .ns-lather-track {
          position: relative;
          width: 82px;
          height: 44px;
          border-radius: 9999px;
          padding: 4px;
          border: 1px solid rgba(130, 102, 72, 0.32);
          background: linear-gradient(135deg, #EDE0C4 0%, #D9BE91 55%, #C09A6A 100%);
          box-shadow:
            inset 0 2px 5px rgba(96, 68, 38, 0.2),
            inset 0 -2px 4px rgba(255, 250, 238, 0.55),
            0 4px 12px -4px rgba(74, 59, 49, 0.22);
          transition:
            background 540ms cubic-bezier(0.32, 0.72, 0, 1),
            border-color 480ms ease,
            box-shadow 480ms ease;
          cursor: pointer;
          overflow: visible;
        }

        .ns-lather-track.is-dark {
          border-color: rgba(214, 184, 140, 0.28);
          background: linear-gradient(135deg, #1B140F 0%, #2B2018 52%, #3D2E22 100%);
          box-shadow:
            inset 0 3px 7px rgba(0, 0, 0, 0.62),
            inset 0 -1px 3px rgba(218, 186, 138, 0.16),
            0 6px 16px -6px rgba(0, 0, 0, 0.55);
        }

        .ns-lather-track:focus-visible {
          outline: none;
          box-shadow:
            0 0 0 3px rgba(201, 152, 92, 0.45),
            inset 0 2px 5px rgba(96, 68, 38, 0.2);
        }

        .ns-lather-spark {
          position: absolute;
          pointer-events: none;
          transition:
            opacity 380ms ease,
            transform 520ms cubic-bezier(0.32, 0.72, 0, 1);
          will-change: opacity, transform;
        }

        .ns-lather-star {
          color: #FAF1DE;
          animation: nsLatherTwinkle 2.8s ease-in-out infinite;
        }

        @keyframes nsLatherTwinkle {
          0%, 100% { opacity: 0.48; transform: scale(0.88); }
          50% { opacity: 1; transform: scale(1.12); }
        }

        /* Pure GPU-composited soap bubble (zero backdrop-filter readback jitter) */
        .ns-lather-bubble {
          position: absolute;
          top: 4px;
          left: 4px;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          transform: translate3d(0px, 0, 0) scale(1, 1);
          background:
            radial-gradient(circle at 28% 24%, rgba(255, 253, 246, 0.72) 0%, rgba(255, 244, 224, 0.2) 38%, rgba(208, 174, 132, 0.2) 72%, rgba(188, 118, 92, 0.34) 100%);
          box-shadow:
            inset 0 0 0 1.4px rgba(255, 248, 232, 0.78),
            inset 3px 4px 7px rgba(255, 252, 244, 0.56),
            inset -4px -4px 9px rgba(201, 114, 86, 0.42),
            inset 4px -3px 8px rgba(162, 186, 152, 0.36),
            0 4px 12px rgba(64, 46, 30, 0.28);
          transition:
            transform 580ms cubic-bezier(0.32, 0.72, 0, 1),
            box-shadow 480ms ease;
          will-change: transform;
        }

        .ns-lather-track.is-dark .ns-lather-bubble {
          transform: translate3d(38px, 0, 0) scale(1, 1);
          background:
            radial-gradient(circle at 28% 24%, rgba(255, 246, 228, 0.38) 0%, rgba(220, 182, 132, 0.12) 44%, rgba(186, 128, 102, 0.22) 76%, rgba(132, 156, 128, 0.28) 100%);
          box-shadow:
            inset 0 0 0 1.5px rgba(246, 224, 186, 0.7),
            inset 3px 3px 7px rgba(255, 244, 220, 0.42),
            inset -4px -4px 10px rgba(201, 98, 76, 0.44),
            inset 4px -3px 9px rgba(142, 176, 136, 0.36),
            0 6px 16px rgba(0, 0, 0, 0.52);
        }

        .ns-lather-film {
          position: absolute;
          inset: -1px;
          border-radius: inherit;
          padding: 1.5px;
          background: conic-gradient(
            from 25deg,
            rgba(255, 246, 224, 0.92),
            rgba(228, 182, 114, 0.72),
            rgba(205, 114, 92, 0.62),
            rgba(164, 186, 154, 0.62),
            rgba(232, 198, 140, 0.78),
            rgba(255, 246, 224, 0.92)
          );
          -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          opacity: 0.92;
          pointer-events: none;
        }

        .ns-lather-track.is-swelling.is-dark .ns-lather-bubble {
          animation: nsBubbleSwellToNight 580ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
        }
        .ns-lather-track.is-swelling:not(.is-dark) .ns-lather-bubble {
          animation: nsBubbleSwellToDay 580ms cubic-bezier(0.32, 0.72, 0, 1) forwards;
        }

        @keyframes nsBubbleSwellToNight {
          0%   { transform: translate3d(0px, 0, 0) scale(1, 1); }
          34%  { transform: translate3d(16px, 0, 0) scale(1.26, 1.12); }
          68%  { transform: translate3d(40px, 0, 0) scale(1.1, 1.16); }
          100% { transform: translate3d(38px, 0, 0) scale(1, 1); }
        }

        @keyframes nsBubbleSwellToDay {
          0%   { transform: translate3d(38px, 0, 0) scale(1, 1); }
          34%  { transform: translate3d(22px, 0, 0) scale(1.26, 1.12); }
          68%  { transform: translate3d(-2px, 0, 0) scale(1.1, 1.16); }
          100% { transform: translate3d(0px, 0, 0) scale(1, 1); }
        }

        .ns-lather-gloss {
          position: absolute;
          top: 5px;
          left: 6px;
          width: 11px;
          height: 6px;
          border-radius: 9999px;
          background: radial-gradient(ellipse at center, rgba(255, 253, 246, 0.92), rgba(255, 253, 246, 0));
          transform: rotate(-28deg);
          pointer-events: none;
        }

        .ns-lather-gloss-dot {
          position: absolute;
          bottom: 6px;
          right: 7px;
          width: 4px;
          height: 4px;
          border-radius: 9999px;
          background: rgba(255, 248, 232, 0.72);
          pointer-events: none;
        }

        .ns-mini-bubble {
          position: absolute;
          border-radius: 9999px;
          pointer-events: none;
          background: radial-gradient(circle at 30% 30%, rgba(255, 252, 244, 0.8), rgba(226, 186, 128, 0.25) 55%, rgba(201, 114, 92, 0.34) 100%);
          box-shadow: inset 0 0 0 1px rgba(255, 246, 224, 0.72);
          transition: opacity 420ms ease, transform 560ms cubic-bezier(0.32, 0.72, 0, 1);
          will-change: transform, opacity;
        }

        @keyframes nsMiniDrift {
          0%, 100% { transform: translate3d(0, 0px, 0) scale(1); }
          50% { transform: translate3d(0, -3px, 0) scale(1.06); }
        }

        @keyframes nsMiniPop {
          0% { transform: translate3d(0, 5px, 0) scale(0.45); opacity: 0; }
          35% { opacity: 0.95; }
          100% { transform: translate3d(0, -10px, 0) scale(1.1); opacity: 0; }
        }

        .ns-mini-float { animation: nsMiniDrift 3.6s ease-in-out infinite; }
        .ns-mini-burst { animation: nsMiniPop 620ms cubic-bezier(0.32, 0.72, 0, 1) forwards; }

        @media (prefers-reduced-motion: reduce) {
          .ns-lather-track,
          .ns-lather-bubble,
          .ns-lather-star,
          .ns-mini-float,
          .ns-mini-burst {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <span
        aria-hidden="true"
        className="ns-mini-bubble ns-mini-float"
        style={{ width: 11, height: 11, top: -8, left: isDark ? -6 : 75, opacity: 0.9 }}
      />
      <span
        aria-hidden="true"
        className="ns-mini-bubble ns-mini-float"
        style={{
          width: 7,
          height: 7,
          top: -15,
          left: isDark ? 4 : 69,
          opacity: 0.78,
          animationDelay: '0.9s',
        }}
      />
      <span
        aria-hidden="true"
        className="ns-mini-bubble ns-mini-float"
        style={{
          width: 6,
          height: 6,
          top: 3,
          left: isDark ? -11 : 84,
          opacity: 0.72,
          animationDelay: '1.6s',
        }}
      />

      {burstKey > 0 && (
        <span key={burstKey} aria-hidden="true" className="pointer-events-none">
          <span
            className="ns-mini-bubble ns-mini-burst"
            style={{ width: 9, height: 9, top: -6, left: isDark ? 20 : 52 }}
          />
          <span
            className="ns-mini-bubble ns-mini-burst"
            style={{ width: 6, height: 6, top: 2, left: 36, animationDelay: '55ms' }}
          />
        </span>
      )}

      <button
        ref={btnRef}
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? 'Switch to day mode' : 'Switch to night mode'}
        title={isDark ? 'Switch to day mode' : 'Switch to night mode'}
        disabled={disabled}
        onClick={handleToggle}
        className={`ns-lather-track ${isDark ? 'is-dark' : ''} ${
          isSwelling ? 'is-swelling' : ''
        }`}
      >
        <svg
          viewBox="0 0 12 12"
          className="ns-lather-spark ns-lather-star w-2.5 h-2.5"
          style={{
            left: 12,
            top: 9,
            opacity: isDark ? 0.92 : 0,
            transform: isDark ? 'scale(1)' : 'scale(0.3)',
          }}
        >
          <path d="M6 0L7.2 4.8L12 6L7.2 7.2L6 12L4.8 7.2L0 6L4.8 4.8Z" fill="currentColor" />
        </svg>
        <svg
          viewBox="0 0 12 12"
          className="ns-lather-spark ns-lather-star w-2 h-2"
          style={{
            left: 26,
            top: 24,
            opacity: isDark ? 0.85 : 0,
            transform: isDark ? 'scale(1)' : 'scale(0.3)',
            animationDelay: '0.8s',
          }}
        >
          <path d="M6 0L7.2 4.8L12 6L7.2 7.2L6 12L4.8 7.2L0 6L4.8 4.8Z" fill="currentColor" />
        </svg>
        <span
          className="ns-lather-spark rounded-full"
          style={{
            left: 16,
            top: 28,
            width: 2.5,
            height: 2.5,
            backgroundColor: '#F3DFB8',
            opacity: isDark ? 0.72 : 0,
          }}
        />

        <svg
          viewBox="0 0 12 12"
          className="ns-lather-spark w-2.5 h-2.5"
          style={{
            right: 13,
            top: 11,
            color: '#FFF8E8',
            opacity: isDark ? 0 : 0.85,
            transform: isDark ? 'scale(0.4)' : 'scale(1)',
          }}
        >
          <path d="M6 0L7.2 4.8L12 6L7.2 7.2L6 12L4.8 7.2L0 6L4.8 4.8Z" fill="currentColor" />
        </svg>
        <span
          className="ns-lather-spark rounded-full"
          style={{
            right: 22,
            bottom: 10,
            width: 3,
            height: 3,
            backgroundColor: '#FFFDF7',
            opacity: isDark ? 0 : 0.72,
          }}
        />

        <span ref={bubbleRef} className="ns-lather-bubble">
          <span className="ns-lather-film" />
          <span className="ns-lather-gloss" />
          <span className="ns-lather-gloss-dot" />

          <svg
            viewBox="0 0 40 40"
            className="relative z-10 w-[26px] h-[26px] overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id={sunGradId} cx="38%" cy="34%" r="68%">
                <stop offset="0%" stopColor="#FFF0B8" />
                <stop offset="48%" stopColor="#F0AE4A" />
                <stop offset="100%" stopColor="#C95E38" />
              </radialGradient>
              <radialGradient id={moonGradId} cx="35%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#FFFBF0" />
                <stop offset="68%" stopColor="#F0DEC0" />
                <stop offset="100%" stopColor="#C9AE82" />
              </radialGradient>
              <mask id={maskId}>
                <rect x="0" y="0" width="40" height="40" fill="black" />
                <circle cx="20" cy="20" r="9" fill="white" />
                {/* Transform-based eclipse runs smoothly on GPU */}
                <circle
                  cx="20"
                  cy="20"
                  r="8.1"
                  fill="black"
                  style={{
                    transform: isDark
                      ? 'translate(4.8px, -4.8px)'
                      : 'translate(15.5px, -11.5px)',
                    transition: 'transform 540ms cubic-bezier(0.32, 0.72, 0, 1)',
                  }}
                />
              </mask>
            </defs>

            <g
              stroke="#E79E42"
              strokeWidth="1.9"
              strokeLinecap="round"
              style={{
                transformOrigin: '20px 20px',
                transform: isDark ? 'scale(0.42) rotate(35deg)' : 'scale(1) rotate(0deg)',
                opacity: isDark ? 0 : 0.85,
                transition:
                  'transform 450ms cubic-bezier(0.32, 0.72, 0, 1), opacity 280ms ease',
              }}
            >
              <line x1="20" y1="5.5" x2="20" y2="8.2" />
              <line x1="20" y1="31.8" x2="20" y2="34.5" />
              <line x1="5.5" y1="20" x2="8.2" y2="20" />
              <line x1="31.8" y1="20" x2="34.5" y2="20" />
              <line x1="9.8" y1="9.8" x2="11.7" y2="11.7" />
              <line x1="28.3" y1="28.3" x2="30.2" y2="30.2" />
              <line x1="30.2" y1="9.8" x2="28.3" y2="11.7" />
              <line x1="11.7" y1="28.3" x2="9.8" y2="30.2" />
            </g>

            <circle
              cx="20"
              cy="20"
              r="9"
              fill={isDark ? `url(#${moonGradId})` : `url(#${sunGradId})`}
              mask={`url(#${maskId})`}
            />

            <circle
              cx="27.5"
              cy="12.5"
              r="1.3"
              fill="#FAF1DE"
              style={{
                opacity: isDark ? 0.92 : 0,
                transformOrigin: '27.5px 12.5px',
                transform: isDark ? 'scale(1)' : 'scale(0.2)',
                transition: 'opacity 420ms ease 120ms, transform 420ms ease 120ms',
              }}
            />
          </svg>
        </span>
      </button>
    </div>
  );
}
