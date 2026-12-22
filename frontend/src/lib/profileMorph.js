import { flushSync } from 'react-dom';

function findVisible(selector) {
  if (typeof document === 'undefined') return null;
  const nodes = Array.from(document.querySelectorAll(selector));
  return nodes.find((el) => el.getClientRects().length > 0) || nodes[0] || null;
}

function clearMorphNames(elements) {
  elements.forEach((el) => {
    if (el && el.style) {
      el.style.viewTransitionName = '';
    }
  });
}

function spawnFallbackAvatarGhost(fromRect, toRect, avatarUrl, fallbackLetter) {
  const ghost = document.createElement('div');
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed',
    left: `${fromRect.left}px`,
    top: `${fromRect.top}px`,
    width: `${fromRect.width}px`,
    height: `${fromRect.height}px`,
    borderRadius: '9999px',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A3B31',
    color: '#FAF6EE',
    fontWeight: '800',
    fontSize: `${Math.round(fromRect.height * 0.42)}px`,
    boxShadow: '0 14px 36px -12px rgba(46, 38, 31, 0.45)',
    zIndex: '99999',
    pointerEvents: 'none',
    transformOrigin: 'top left',
    willChange: 'transform, opacity',
  });

  if (avatarUrl) {
    const img = document.createElement('img');
    img.src = avatarUrl;
    Object.assign(img.style, { width: '100%', height: '100%', objectFit: 'cover' });
    ghost.appendChild(img);
  } else {
    ghost.textContent = fallbackLetter || 'C';
  }

  document.body.appendChild(ghost);
  const dx = toRect.left - fromRect.left;
  const dy = toRect.top - fromRect.top;
  const sx = toRect.width / Math.max(1, fromRect.width);
  const sy = toRect.height / Math.max(1, fromRect.height);

  const anim = ghost.animate(
    [
      { transform: 'translate3d(0, 0, 0) scale(1, 1)', opacity: 0.96 },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`, opacity: 0.96, offset: 0.85 },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`, opacity: 0 },
    ],
    {
      duration: 420,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }
  );
  anim.onfinish = () => ghost.remove();
  anim.oncancel = () => ghost.remove();
}

export function runProfileMorph(
  direction,
  updateFn,
  { avatarUrl = '', fallbackLetter = 'R' } = {}
) {
  if (typeof document === 'undefined') {
    updateFn?.();
    return;
  }

  const prefersReduced =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    updateFn?.();
    return;
  }

  const startAvatarSel =
    direction === 'to-profile'
      ? '[data-ns-morph-source="avatar"]'
      : '[data-ns-morph-target="avatar"]';
  const endAvatarSel =
    direction === 'to-profile'
      ? '[data-ns-morph-target="avatar"]'
      : '[data-ns-morph-source="avatar"]';

  const startNameSel =
    direction === 'to-profile'
      ? '[data-ns-morph-source="name"]'
      : '[data-ns-morph-target="name"]';
  const endNameSel =
    direction === 'to-profile'
      ? '[data-ns-morph-target="name"]'
      : '[data-ns-morph-source="name"]';

  const startAvatar = findVisible(startAvatarSel);
  const startName = findVisible(startNameSel);
  const fromRect = startAvatar?.getBoundingClientRect() || null;

  if (typeof document.startViewTransition === 'function') {
    const htmlEl = document.documentElement;
    htmlEl.classList.add('ns-profile-morphing');

    if (startAvatar) startAvatar.style.viewTransitionName = 'ns-profile-avatar';
    if (startName) startName.style.viewTransitionName = 'ns-profile-name';

    let endAvatar = null;
    let endName = null;

    try {
      const transition = document.startViewTransition(() => {
        clearMorphNames([startAvatar, startName]);
        flushSync(() => {
          updateFn?.();
        });
        endAvatar = findVisible(endAvatarSel);
        endName = findVisible(endNameSel);
        if (endAvatar) endAvatar.style.viewTransitionName = 'ns-profile-avatar';
        if (endName) endName.style.viewTransitionName = 'ns-profile-name';
      });

      transition.finished.finally(() => {
        clearMorphNames([startAvatar, startName, endAvatar, endName]);
        htmlEl.classList.remove('ns-profile-morphing');
      });
    } catch {
      clearMorphNames([startAvatar, startName, endAvatar, endName]);
      htmlEl.classList.remove('ns-profile-morphing');
      updateFn?.();
    }
    return;
  }

  // Fallback FLIP morph for browsers without View Transitions API
  updateFn?.();
  if (fromRect) {
    requestAnimationFrame(() => {
      const endAvatar = findVisible(endAvatarSel);
      const toRect = endAvatar?.getBoundingClientRect();
      if (toRect && toRect.width > 0 && toRect.height > 0) {
        spawnFallbackAvatarGhost(fromRect, toRect, avatarUrl, fallbackLetter);
      }
    });
  }
}
