(() => {
  'use strict';

  const root = document.documentElement;
  const hero = document.querySelector('.hero-art');
  const logoButton = hero?.querySelector('.os-logo-next');
  const logo = hero?.querySelector('.os-logo');
  if (!logoButton || !logo || !window.portfolioOSLogos?.length) return;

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
  const syncOSLogos = initOSLogos();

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
    syncOSLogos();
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

  // Every ASCII logo shares a 40-column, 24-row frame to prevent layout shifts.
  function initOSLogos() {
    const interval = 4000;
    const systems = window.portfolioOSLogos;
    let selected = 0;
    let timer = 0;
    let hovered = false;
    let keyboardFocus = false;
    let visible = !('IntersectionObserver' in window);
    let transition;

    function render() {
      const system = systems[selected];
      logo.textContent = system.lines.map((line) => line.padEnd(40, ' ')).join('\n');
      hero.dataset.os = system.id;
      logoButton.title = `${system.label} — show next operating system`;
      logoButton.setAttribute(
        'aria-label',
        `${system.label} ASCII logo. Show next operating system.`,
      );
    }

    function schedule() {
      clearTimeout(timer);
      if (
        !logoButton.hidden && motionEnabled() && !hovered && !keyboardFocus && visible && !document.hidden
      ) {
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
      selected = (selected + 1) % systems.length;
      render();
      transition = animate(
        logo,
        [
          { opacity: 0.25 },
          { opacity: 1 },
        ],
        { duration: 420, easing: 'ease-out' },
      );
      schedule();
    }

    logoButton.addEventListener('click', next);
    logoButton.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      hovered = true;
      schedule();
    });
    logoButton.addEventListener('pointerleave', () => {
      hovered = false;
      schedule();
    });
    logoButton.addEventListener('focus', () => {
      keyboardFocus = logoButton.matches(':focus-visible');
      schedule();
    });
    logoButton.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') keyboardFocus = true;
      schedule();
    });
    logoButton.addEventListener(
      'pointerdown',
      () => {
        keyboardFocus = false;
        schedule();
      },
      { passive: true },
    );
    logoButton.addEventListener('blur', () => {
      keyboardFocus = false;
      schedule();
    });
    hero.addEventListener('portfolio:crtmodechange', () => {
      if (logoButton.hidden) {
        hovered = false;
        keyboardFocus = false;
        transition?.cancel();
      }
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
    logoButton.disabled = false;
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
