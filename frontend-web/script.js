(() => {
  'use strict';

  // Deferred scripts run after the markup and public configuration are available.
  const profile = window.portfolioProfile || {};

  initNavigation();
  initTheme();
  initProjectGallery();
  initCardGallery(document.getElementById('toolkit-gallery'), '.tool-group');
  initToolkitCards();
  initProjectDialog(profile);
  initContactDialog();
  initContactLinks(profile);
  initSectionNavigation();
  document.getElementById('year').textContent = new Date().getFullYear();

  function initNavigation() {
    const nav = document.querySelector('.nav');
    const menuButton = document.querySelector('.menu-button');

    function setMenu(open) {
      nav.classList.toggle('open', open);
      menuButton.setAttribute('aria-expanded', String(open));
      menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }

    menuButton.addEventListener('click', () =>
      setMenu(menuButton.getAttribute('aria-expanded') !== 'true'),
    );
    nav.addEventListener('click', (event) => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.site-header')) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuButton.focus();
      }
    });
    window.matchMedia('(min-width: 851px)').addEventListener('change', (event) => {
      if (event.matches) setMenu(false);
    });
  }

  function initTheme() {
    const themeButton = document.querySelector('.theme-toggle');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const storageKey = 'portfolio-retro-theme';

    function applyTheme(theme) {
      document.documentElement.dataset.theme = theme;
      const label = `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`;
      themeButton.setAttribute('aria-label', label);
      themeButton.title = label;
      themeColor.content = getComputedStyle(document.documentElement)
        .getPropertyValue('--header-bg')
        .trim();
    }

    let theme = document.documentElement.dataset.theme;
    try {
      const savedTheme = localStorage.getItem(storageKey);
      if (savedTheme === 'dark' || savedTheme === 'light') theme = savedTheme;
    } catch {
      // Theme switching still works when browser storage is unavailable.
    }
    applyTheme(theme);

    themeButton.addEventListener('click', () => {
      const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      try {
        localStorage.setItem(storageKey, nextTheme);
      } catch {
        // Saving the preference is optional.
      }
    });
  }

  // Projects and toolkit share scrolling, keyboard controls, and responsive navigation.
  function initCardGallery(gallery, cardSelector) {
    const cards = Array.from(gallery.querySelectorAll(cardSelector));
    const navigation = gallery.closest('section').querySelector('.gallery-navigation');
    const scrollButtons = navigation.querySelectorAll('[data-gallery-scroll]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scrollBehavior = () =>
      reducedMotion.matches || document.documentElement.dataset.motion === 'off'
        ? 'instant'
        : 'smooth';

    window.addEventListener('portfolio:motionchange', () => {
      if (scrollBehavior() === 'instant') {
        gallery.scrollTo({ left: gallery.scrollLeft, behavior: 'instant' });
      }
    });

    function updateNavigation() {
      // Allow two pixels of rounding for responsive card widths.
      const maximumScroll = Math.max(0, gallery.scrollWidth - gallery.clientWidth);
      navigation.hidden = maximumScroll <= 2;
      navigation.closest('.gallery-footer').hidden = maximumScroll <= 2;
      gallery.tabIndex = maximumScroll > 2 ? 0 : -1;
      scrollButtons.forEach((button) => {
        button.disabled =
          Number(button.dataset.galleryScroll) < 0
            ? gallery.scrollLeft <= 2
            : gallery.scrollLeft >= maximumScroll - 2;
      });
    }

    function scrollCards(direction) {
      const visibleCards = cards.filter((card) => !card.hidden);
      const distance =
        visibleCards.length > 1
          ? visibleCards[1].offsetLeft - visibleCards[0].offsetLeft
          : gallery.clientWidth;
      gallery.scrollBy({ left: direction * distance, behavior: scrollBehavior() });
    }

    scrollButtons.forEach((button) => {
      button.addEventListener('click', () => scrollCards(Number(button.dataset.galleryScroll)));
    });
    gallery.addEventListener('scroll', updateNavigation, { passive: true });
    gallery.addEventListener('keydown', (event) => {
      // Preserve normal keyboard behavior for focused card buttons and links.
      if (event.target !== gallery) return;
      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowRight':
          event.preventDefault();
          scrollCards(event.key === 'ArrowRight' ? 1 : -1);
          break;
        case 'Home':
        case 'End':
          event.preventDefault();
          gallery.scrollTo({
            left: event.key === 'Home' ? 0 : gallery.scrollWidth,
            behavior: scrollBehavior(),
          });
          break;
      }
    });

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(updateNavigation);
      observer.observe(gallery);
    } else {
      window.addEventListener('resize', updateNavigation);
    }
    updateNavigation();
    return { cards, updateNavigation };
  }

  function initToolkitCards() {
    document.querySelectorAll('#toolkit-gallery .tool-group').forEach((card) => {
      const button = card.querySelector('.tool-open');
      const cover = card.querySelector('.tool-cover');
      const details = card.querySelector('.tool-details');
      const heading = cover.querySelector('h3');
      const title = heading.textContent.slice(1, -1);
      details.prepend(heading.cloneNode(true));
      details.tabIndex = 0;
      details.setAttribute('role', 'region');
      details.setAttribute('aria-label', title);

      function setExpanded(expanded) {
        card.dataset.details = expanded ? 'open' : 'closed';
        button.setAttribute('aria-expanded', String(expanded));
        button.textContent = expanded ? 'Close details' : 'View';
        button.setAttribute('aria-label', expanded ? `Close details for ${title}` : `View ${title}`);
        cover.inert = expanded;
        details.inert = !expanded;
      }

      button.addEventListener('click', () => {
        setExpanded(button.getAttribute('aria-expanded') !== 'true');
      });
      setExpanded(false);
      button.hidden = false;
    });
  }

  function initProjectGallery() {
    const gallery = document.getElementById('project-gallery');
    const { cards, updateNavigation } = initCardGallery(gallery, '.project-card');
    const filters = document.querySelectorAll('[data-filter]');
    const status = document.getElementById('filter-status');

    document.querySelector('[data-project-count]').textContent = cards.length;
    status.textContent = `Showing all ${cards.length} projects.`;

    filters.forEach((button) => {
      button.addEventListener('click', () => {
        const filter = button.dataset.filter;
        let visible = 0;
        cards.forEach((card) => {
          card.hidden = filter !== 'all' && card.dataset.category !== filter;
          if (!card.hidden) visible++;
        });
        filters.forEach((item) => {
          item.classList.toggle('active', item === button);
          item.setAttribute('aria-pressed', String(item === button));
        });
        status.textContent = `Showing ${visible} ${visible === 1 ? 'project' : 'projects'}.`;
        gallery.scrollTo({ left: 0, behavior: 'instant' });
        updateNavigation();
      });
    });
  }

  function initProjectDialog(profile) {
    const projects = window.portfolioProjects;
    const dialog = document.querySelector('.project-dialog');
    const title = document.getElementById('dialog-title');
    const category = document.getElementById('dialog-category');
    const description = document.getElementById('dialog-description');
    const tags = document.getElementById('dialog-tags');
    const links = document.getElementById('dialog-links');
    const note = document.getElementById('dialog-note');

    // Use text nodes so project descriptions and tags stay plain text.
    function textElement(tagName, text) {
      const element = document.createElement(tagName);
      element.textContent = text;
      return element;
    }

    document.querySelectorAll('[data-project]').forEach((button) => {
      button.addEventListener('click', () => {
        const key = button.dataset.project;
        const project = projects[key];
        const resources = profile.projects?.[key] || {};
        title.textContent = project.title;
        category.textContent = project.category;
        description.replaceChildren(...project.paragraphs.map((text) => textElement('p', text)));
        tags.replaceChildren(...project.tags.map((text) => textElement('li', text)));
        links.replaceChildren(
          ...[
            externalLink('View source', resources.source),
            externalLink('Visit project', resources.demo),
          ].filter(Boolean),
        );
        note.textContent = project.note;
        dialog.showModal();
        document.body.classList.add('modal-open');
      });
    });

    document.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      document.body.classList.toggle('modal-open', Boolean(document.querySelector('dialog[open]')));
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        dialog.close();
      }
    });
  }

  // Optional links must resolve to HTTP or HTTPS, including relative resume paths.
  function webUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function externalLink(label, value) {
    const href = webUrl(value);
    if (!href) return null;
    const link = document.createElement('a');
    link.textContent = label;
    link.href = href;
    link.className = 'text-link';
    if (new URL(href).origin !== window.location.origin) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', `${label} (opens in a new tab)`);
    }
    return link;
  }

  function initContactDialog() {
    const dialog = document.getElementById('contact-dialog');
    const opener = document.querySelector('.contact-open');
    const form = document.getElementById('contact-form');
    const fields = form.querySelector('fieldset');
    const submit = form.querySelector('.contact-submit');
    const status = document.getElementById('contact-form-status');
    let sending = false;

    opener.addEventListener('click', () => {
      dialog.showModal();
      document.body.classList.add('modal-open');
    });
    dialog.querySelectorAll('.contact-close, .contact-cancel').forEach((button) => {
      button.addEventListener('click', () => dialog.close());
    });
    dialog.addEventListener('close', () => {
      document.body.classList.toggle('modal-open', Boolean(document.querySelector('dialog[open]')));
      if (!document.querySelector('dialog[open]')) opener.focus({ preventScroll: true });
    });
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      )
        dialog.close();
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (sending || !form.reportValidity()) return;
      const inquiry = Object.fromEntries(new FormData(form));
      sending = true;
      fields.disabled = true;
      submit.disabled = true;
      submit.textContent = 'Sending…';
      form.setAttribute('aria-busy', 'true');
      status.dataset.state = 'pending';
      status.textContent = 'Sending your message…';
      try {
        const response = await fetch('/api/public/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(inquiry),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || typeof result?.message !== 'string') {
          throw new Error(
            result?.error || 'Unable to send your message right now. Please try again later.',
          );
        }
        form.reset();
        status.dataset.state = 'success';
        status.textContent = result.message;
      } catch (error) {
        status.dataset.state = 'error';
        status.textContent =
          error instanceof TypeError
            ? 'Could not connect. Check your connection and try again.'
            : error.message;
      } finally {
        sending = false;
        fields.disabled = false;
        submit.disabled = false;
        submit.textContent = 'Send message';
        form.setAttribute('aria-busy', 'false');
      }
    });
  }

  function initContactLinks(profile) {
    const email = typeof profile.email === 'string' ? profile.email.trim() : '';
    if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {
      const emailLink = document.querySelector('.contact-email');
      emailLink.href = `mailto:${encodeURIComponent(email).replace('%40', '@')}`;
      emailLink.hidden = false;

      const copyButton = document.querySelector('.copy-email');
      if (navigator.clipboard?.writeText) {
        copyButton.hidden = false;
        copyButton.addEventListener('click', async () => {
          const status = document.getElementById('copy-status');
          try {
            await navigator.clipboard.writeText(email);
            status.textContent = 'Email address copied.';
          } catch {
            status.textContent = `Copy this address: ${email}`;
          }
        });
      }
    }

    const socialLinks = [
      externalLink('GitHub', profile.github),
      externalLink('LinkedIn', profile.linkedin),
    ].filter(Boolean);
    if (socialLinks.length) {
      const socials = document.querySelector('.social-links');
      socials.replaceChildren(...socialLinks);
      socials.hidden = false;
    }
    const resumeUrl = webUrl(profile.resume);
    if (resumeUrl) {
      const resumeLink = document.querySelector('.resume-link');
      resumeLink.href = resumeUrl;
      resumeLink.hidden = false;
    }
  }

  function initSectionNavigation() {
    if (!('IntersectionObserver' in window)) return;
    const links = document.querySelectorAll('.nav a');
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!current) return;
        links.forEach((link) => {
          if (link.hash === `#${current.target.id}`) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      },
      { rootMargin: '-10% 0px -35% 0px', threshold: [0, 0.2, 0.5] },
    );
    document.querySelectorAll('main section[id]').forEach((section) => observer.observe(section));
  }
})();
