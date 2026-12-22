import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import TrackStatus from '../pages/TrackStatus';

export default function ReportDrawer({
  issue,
  user,
  onClose,
  onSupport,
  onConfirmResolved,
  onReopen,
  onRequireLogin,
}) {
  const [renderedIssue, setRenderedIssue] = useState(issue || null);
  const [isOpen, setIsOpen] = useState(false);
  const scrollRef = useRef(null);
  const closeTimerRef = useRef(null);
  const lastIdRef = useRef(issue?.id ?? null);

  useEffect(() => {
    if (issue) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      const switchedReport = lastIdRef.current !== issue.id;
      lastIdRef.current = issue.id;
      setRenderedIssue(issue);

      if (switchedReport && scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }

      const raf1 = requestAnimationFrame(() => {
        const raf2 = requestAnimationFrame(() => {
          setIsOpen(true);
        });
        return () => cancelAnimationFrame(raf2);
      });
      return () => cancelAnimationFrame(raf1);
    }

    if (renderedIssue) {
      setIsOpen(false);
      closeTimerRef.current = setTimeout(() => {
        setRenderedIssue(null);
        lastIdRef.current = null;
      }, 360);
    }

    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [issue]);

  const requestClose = useCallback(() => {
    setIsOpen(false);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      onClose?.();
    }, 320);
  }, [onClose]);

  useEffect(() => {
    if (!renderedIssue) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [renderedIssue, requestClose]);

  if (!renderedIssue || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Report #${renderedIssue.id} details`}
    >
      <div
        onClick={requestClose}
        className="absolute inset-0 transition-all duration-300 ease-out cursor-pointer"
        style={{
          backgroundColor: isOpen
            ? 'rgba(46, 38, 31, 0.30)'
            : 'rgba(46, 38, 31, 0)',
          backdropFilter: isOpen ? 'blur(7px)' : 'blur(0px)',
          WebkitBackdropFilter: isOpen ? 'blur(7px)' : 'blur(0px)',
        }}
      />

      <div
        ref={scrollRef}
        className="relative z-10 h-full w-full sm:w-[92vw] lg:w-[min(960px,82vw)] xl:w-[1000px] max-w-[1040px] bg-[#ECEAE2] sm:rounded-l-[32px] border-l border-[#DED6C8] shadow-[-24px_0_64px_-12px_rgba(46,38,31,0.28)] overflow-y-auto overscroll-contain"
        style={{
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
          transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
        }}
      >
        <TrackStatus
          issue={renderedIssue}
          user={user}
          inDrawer
          onBack={requestClose}
          onSupport={onSupport}
          onConfirmResolved={onConfirmResolved}
          onReopen={onReopen}
          onRequireLogin={() => {
            requestClose();
            onRequireLogin?.();
          }}
        />
      </div>
    </div>,
    document.body
  );
}
