// Motion helpers. Every effect is skipped when the visitor asks for reduced motion.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const canAnimate = () =>
  typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/** Counts a number up from zero when it first appears (or from its last value when it changes). */
export function useCountUp(target, duration = 1100) {
  const [value, setValue] = useState(() => (canAnimate() ? 0 : target));
  const from = useRef(0);

  useEffect(() => {
    if (target == null || !Number.isFinite(target)) { setValue(target); return undefined; }
    if (!canAnimate()) { setValue(target); return undefined; }
    const start = performance.now();
    const a = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(a + (target - a) * easeOutExpo(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}

/**
 * Reorders animate: when the order of keyed children changes, each one glides from where it was
 * to where it is now (first, last, invert, play).
 */
export function useFlip(containerRef, orderKey) {
  const positions = useRef(new Map());

  useLayoutEffect(() => {
    const box = containerRef.current;
    if (!box) return;
    const items = box.querySelectorAll('[data-flip]');
    const prev = positions.current;
    const next = new Map();
    items.forEach((el) => {
      const key = el.dataset.flip;
      const top = el.offsetTop;
      next.set(key, top);
      const before = prev.get(key);
      if (before != null && before !== top && canAnimate()) {
        el.animate(
          [{ transform: `translateY(${before - top}px)` }, { transform: 'translateY(0)' }],
          { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    });
    positions.current = next;
  }, [containerRef, orderKey]);
}

// What rises in as it scrolls into view. Siblings are staggered by their position.
const REVEAL = [
  '.section-head', '.table .trow', '.cards .card', '.story', '.feature', '.facts > div', '.plot',
  '.alloc', '.alloc__list li', '.blocks .block', '.posts .post', '.callout', '.stats .stat',
  '.empty', '.note', '.chart', '.about__text', '.steps li',
].join(',');

/** Watches the page for new content and reveals it on scroll. Returns a cleanup. */
export function startReveal(root) {
  if (!root || !canAnimate() || !('IntersectionObserver' in window)) return () => {};
  const timers = new Set();
  // tracked per watcher, so a watcher set up again (React StrictMode, a fast re-render) picks up
  // anything the last one hadn't revealed yet
  const seen = new WeakSet();

  const waiting = new Set();
  const reveal = (el) => {
    if (!waiting.has(el)) return;
    waiting.delete(el);
    io.unobserve(el);
    el.classList.add('is-in');
    // once it has arrived, hand the element back to its normal transitions
    const delay = Number.parseFloat(el.style.getPropertyValue('--d')) || 0;
    const t = setTimeout(() => {
      el.removeAttribute('data-r');
      el.classList.remove('is-in');
      el.dataset.done = '1';
      timers.delete(t);
    }, 1700 + delay);
    timers.add(t);
  };

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) reveal(e.target); });
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 });

  // a fast scroll can carry an element past the viewport between two checks, so anything that
  // is already above the bottom of the screen is revealed too
  let frame = 0;
  const onScroll = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const bottom = window.innerHeight;
      waiting.forEach((el) => { if (el.getBoundingClientRect().top < bottom) reveal(el); });
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  const scan = () => {
    root.querySelectorAll(REVEAL).forEach((el) => {
      if (seen.has(el) || (el.dataset.done && !el.hasAttribute('data-r'))) return;
      seen.add(el);
      // stagger against siblings of the same kind, capped so long lists don't drag
      const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(REVEAL)) : [el];
      const i = Math.min(sibs.indexOf(el), 10);
      el.style.setProperty('--d', `${Math.max(0, i) * 45}ms`);
      el.setAttribute('data-r', '');
      waiting.add(el);
      io.observe(el);
    });
  };

  scan();
  const mo = new MutationObserver(scan);
  mo.observe(root, { childList: true, subtree: true });
  return () => {
    mo.disconnect(); io.disconnect(); timers.forEach(clearTimeout);
    window.removeEventListener('scroll', onScroll);
    cancelAnimationFrame(frame);
  };
}
