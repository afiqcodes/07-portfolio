(() => {
  'use strict';

  const root = document.documentElement;
  const hero = document.querySelector('.hero-art');
  const playground = hero?.querySelector('.wordmark-next');
  const wordmark = hero?.querySelector('.os-wordmark');
  if (!playground || !wordmark) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.querySelector('.motion-toggle');
  const storageKey = 'portfolio-motion';
  const animations = new Set();
  let preference = true;

  try {
    preference = localStorage.getItem(storageKey) !== 'off';
  } catch {
    // Motion controls also work without browser storage.
  }

  const motionEnabled = () => preference && !reducedMotion.matches;
  const syncWordmark = initWordmark();

  function animate(element, keyframes, options) {
    if (!motionEnabled() || typeof element.animate !== 'function') return;
    const animation = element.animate(keyframes, options);
    animations.add(animation);
    animation.addEventListener('finish', () => animations.delete(animation), { once: true });
    animation.addEventListener('cancel', () => animations.delete(animation), { once: true });
    return animation;
  }

  function applyMotion() {
    const enabled = motionEnabled();
    root.dataset.motion = enabled ? 'on' : 'off';
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.disabled = reducedMotion.matches;
    toggle.textContent = reducedMotion.matches
      ? 'Reduced motion'
      : `Motion ${enabled ? 'on' : 'off'}`;
    toggle.title = reducedMotion.matches
      ? 'Following your device’s reduced-motion setting'
      : 'Turn optional website animations on or off';
    if (!enabled) {
      animations.forEach((animation) => animation.cancel());
    }
    syncWordmark();
    // Keep the existing horizontal galleries in sync with this control.
    window.dispatchEvent(new Event('portfolio:motionchange'));
  }

  toggle.addEventListener('click', () => {
    preference = !preference;
    try {
      localStorage.setItem(storageKey, preference ? 'on' : 'off');
    } catch {
      // Saving the preference is optional.
    }
    applyMotion();
  });
  reducedMotion.addEventListener('change', applyMotion);
  applyMotion();
  toggle.hidden = false;

  // Every name shares an 81-column, 10-row canvas, preserving the original wordmark.
  function initWordmark() {
    const interval = 4000;
    const font = {
      A: '01110/10001/10001/11111/10001/10001/10001',
      B: '11110/10001/10001/11110/10001/10001/11110',
      D: '11110/10001/10001/10001/10001/10001/11110',
      I: '11111/00100/00100/00100/00100/00100/11111',
      K: '10001/10010/10100/11000/10100/10010/10001',
      L: '10000/10000/10000/10000/10000/10000/11111',
      N: '10001/11001/11001/10101/10011/10011/10001',
      O: '01110/10001/10001/10001/10001/10001/01110',
      P: '11110/10001/10001/11110/10000/10000/10000',
      S: '01111/10000/10000/01110/00001/00001/11110',
      T: '11111/00100/00100/00100/00100/00100/00100',
      U: '10001/10001/10001/10001/10001/10001/01110',
      W: '10001/10001/10001/10101/10101/11011/10001',
      Y: '10001/10001/01010/00100/00100/00100/00100',
    };

    function canvas(text) {
      const lines = text.split('\n');
      const left = Math.max(
        0,
        Math.floor((81 - Math.max(...lines.map((line) => line.length))) / 2),
      );
      const top = Math.floor((10 - lines.length) / 2);
      return Array.from({ length: 10 }, (_, row) =>
        (' '.repeat(left) + (lines[row - top] || '')).padEnd(81),
      ).join('\n');
    }

    function lettering(name) {
      return canvas(
        Array.from({ length: 7 }, (_, row) =>
          [...name.toUpperCase()]
            .map((letter) => {
              const pixels = font[letter].split('/')[row];
              return pixels.replace(/[01]/g, (pixel) => (pixel === '1' ? '██' : '  '));
            })
            .join(' '),
        ).join('\n'),
      );
    }

    const names = [
      { label: 'Omarchy', art: canvas(wordmark.textContent) },
      ...['Ubuntu', 'Kali', 'PuppyOS', 'Windows'].map((label) => ({
        label,
        art: lettering(label),
      })),
    ];
    let selected = 0;
    let timer = 0;
    let hovered = false;
    let keyboardFocus = false;
    let visible = !('IntersectionObserver' in window);
    let transition;

    function render() {
      const name = names[selected];
      wordmark.textContent = name.art;
      hero.dataset.os = name.label.toLowerCase();
      playground.setAttribute(
        'aria-label',
        `${name.label} ASCII wordmark. Show next operating system.`,
      );
    }

    function schedule() {
      clearTimeout(timer);
      if (motionEnabled() && !hovered && !keyboardFocus && visible && !document.hidden) {
        timer = setTimeout(next, interval);
      }
    }

    function sync() {
      if (!motionEnabled()) transition?.cancel();
      render();
      schedule();
    }

    function next() {
      transition?.cancel();
      selected = (selected + 1) % names.length;
      render();
      transition = animate(
        wordmark,
        [
          { opacity: 0.25, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 420, easing: 'ease-out' },
      );
      schedule();
    }

    playground.addEventListener('click', next);
    playground.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = true;
      schedule();
    });
    playground.addEventListener('pointerleave', () => {
      hovered = false;
      schedule();
    });
    playground.addEventListener('focus', () => {
      keyboardFocus = playground.matches(':focus-visible');
      schedule();
    });
    playground.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') keyboardFocus = true;
      schedule();
    });
    playground.addEventListener(
      'pointerdown',
      () => {
        keyboardFocus = false;
        schedule();
      },
      { passive: true },
    );
    playground.addEventListener('blur', () => {
      keyboardFocus = false;
      schedule();
    });
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([entry]) => {
          visible = entry.isIntersecting;
          schedule();
        },
        { threshold: 0 },
      ).observe(hero);
    }
    playground.disabled = false;
    render();
    return sync;
  }

  // Content is visible by default, even without JavaScript or observer support.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          observer.unobserve(entry.target);
          const siblings = [...entry.target.parentElement.children];
          animate(
            entry.target,
            [
              { opacity: 0, transform: 'translateY(20px)' },
              { opacity: 1, transform: 'none' },
            ],
            {
              duration: 650,
              delay: Math.min(siblings.indexOf(entry.target), 3) * 65,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          );
        });
      },
      { threshold: 0.08 },
    );
    document
      .querySelectorAll(
        '.hero-copy > *, .hero-art, .interest-strip > .container, .section-heading, .project-card, .about-visual, .about-copy > *, .tool-group, .contact-box',
      )
      .forEach((element) => observer.observe(element));
  }

  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.querySelector('.site-header').append(progress);
  let progressFrame = 0;
  function updateProgress() {
    cancelAnimationFrame(progressFrame);
    progressFrame = requestAnimationFrame(() => {
      const maximum = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maximum > 0 ? Math.max(0, Math.min(1, window.scrollY / maximum)) : 0;
      progress.style.setProperty('--page-progress', ratio);
    });
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress);
  if ('ResizeObserver' in window) new ResizeObserver(updateProgress).observe(document.body);
  updateProgress();
})();
