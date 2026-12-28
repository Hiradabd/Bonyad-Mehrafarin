function setupNavigation() {
  const header = document.getElementById('navbar');
  if (!header) return;

  const menuBtn = document.getElementById('menuBtn');
  const moreBtn = document.getElementById('moreMenuBtn');
  const disclosures = [
    { button: menuBtn, panel: document.getElementById('mobileMenu'), owner: header },
    {
      button: document.getElementById('langSwitchBtn'),
      panel: document.getElementById('langSwitch'),
      owner: document.getElementById('langSwitch'),
    },
    { button: moreBtn, panel: moreBtn?.closest('.site-nav-more'), owner: moreBtn?.closest('.site-nav-more') },
  ].filter(({ button, panel }) => button && panel);

  let current = null;

  function close(restoreFocus = false) {
    if (!current) return;
    current.panel.classList.remove('open');
    current.button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) current.button.focus();
    current = null;
  }

  for (const disclosure of disclosures) {
    const { button, panel } = disclosure;
    button.setAttribute('aria-expanded', 'false');

    button.addEventListener('click', () => {
      const wasOpen = current === disclosure;
      close();
      if (wasOpen) return;

      panel.classList.add('open');
      button.setAttribute('aria-expanded', 'true');
      current = disclosure;
    });

    panel.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link || current !== disclosure) return;
      close();

      if (link.closest('#mobileMenu') && link.hash && link.pathname === location.pathname) {
        const target = document.getElementById(link.hash.slice(1));
        if (target) {
          target.setAttribute('tabindex', '-1');
          target.focus({ preventScroll: true });
        }
      }
    });
  }

  document.addEventListener('click', (event) => {
    if (current && !current.owner.contains(event.target)) close();
  });

  document.addEventListener('focusin', (event) => {
    if (current && !current.owner.contains(event.target)) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && current) {
      event.preventDefault();
      close(true);
    }
  });

  window.matchMedia('(min-width: 54rem)').addEventListener('change', () => close());

  const links = [...header.querySelectorAll('.site-nav a[href^="#"], .site-mobile-grid a[href^="#"]')];
  const sections = [...document.querySelectorAll('section[id]')].filter((section) =>
    links.some((link) => link.hash === '#' + section.id)
  );
  let activeId;
  let scheduled = false;

  function updatePosition() {
    scheduled = false;
    header.classList.toggle('is-scrolled', window.scrollY > 8);

    const line = header.offsetHeight + 64;
    let active = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > line) break;
      active = section;
    }

    if (!active || active.id === activeId) return;
    activeId = active.id;
    for (const link of links) {
      if (link.hash === '#' + activeId) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function schedulePositionUpdate() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updatePosition);
  }

  window.addEventListener('scroll', schedulePositionUpdate, { passive: true });
  window.addEventListener('resize', schedulePositionUpdate);
  updatePosition();
}

function setupReveals() {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -32px' });

  document.querySelectorAll('.fade-up').forEach((element) => observer.observe(element));
}

function setupExecutivePanel() {
  const button = document.getElementById('uorgExpandBtn');
  const panel = document.getElementById('uorgTeamPanel');
  if (!button || !panel) return;

  let closeTimer = null;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function allPieces() {
    return [...panel.querySelectorAll('.org-reveal, .org-dep-col, .org-kid, .org-side-branch')];
  }

  function openPanel() {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }

    const pieces = allPieces();
    pieces.forEach((el) => {
      el.classList.remove('is-shown');
      el.style.transitionDelay = '0s';
    });

    panel.hidden = false;
    // double-rAF for clean first paint before transitions
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        panel.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        button.classList.add('is-active');

        if (reduceMotion) {
          pieces.forEach((el) => el.classList.add('is-shown'));
          return;
        }

        // Wave: CEO → line → mid → line → deps → kids
        const ceo = panel.querySelectorAll('.org-level-ceo, .org-vline-ceo');
        const mid = panel.querySelectorAll('.org-level-mid, .org-side-branch');
        const mainLine = panel.querySelectorAll('.org-vline-main');
        const deps = [...panel.querySelectorAll('.org-dep-col')];
        const kids = [...panel.querySelectorAll('.org-kid')];

        ceo.forEach((el) => { el.style.transitionDelay = '0.06s'; });
        mid.forEach((el) => { el.style.transitionDelay = '0.2s'; });
        mainLine.forEach((el) => { el.style.transitionDelay = '0.34s'; });
        deps.forEach((el, i) => { el.style.transitionDelay = (0.42 + i * 0.05) + 's'; });
        kids.forEach((el, i) => { el.style.transitionDelay = (0.62 + i * 0.045) + 's'; });

        requestAnimationFrame(() => {
          pieces.forEach((el) => el.classList.add('is-shown'));
        });
      });
    });
  }

  function closePanel() {
    button.setAttribute('aria-expanded', 'false');
    button.classList.remove('is-active');
    panel.classList.remove('is-open');
    allPieces().forEach((el) => {
      el.classList.remove('is-shown');
      el.style.transitionDelay = '0s';
    });
    if (reduceMotion) {
      panel.hidden = true;
      return;
    }
    closeTimer = setTimeout(() => {
      if (!panel.classList.contains('is-open')) panel.hidden = true;
      closeTimer = null;
    }, 520);
  }

  button.addEventListener('click', () => {
    if (panel.classList.contains('is-open')) closePanel();
    else openPanel();
  });
}

function setupGallery() {
  const lightbox = document.getElementById('galleryLightbox');
  if (!lightbox) return;

  const content = lightbox.querySelector('.gallery-lb-content');
  const closeButton = lightbox.querySelector('.gallery-lb-close');
  const titleEl = lightbox.querySelector('.gallery-lb-title');
  const captionEl = lightbox.querySelector('.gallery-lb-caption');
  if (!content || !closeButton) return;

  let trigger;
  let previousOverflow;

  function close() {
    if (lightbox.hidden) return;
    lightbox.classList.remove('is-open');
    window.setTimeout(() => {
      if (lightbox.classList.contains('is-open')) return;
      lightbox.hidden = true;
      content.replaceChildren();
      if (titleEl) titleEl.textContent = '';
      if (captionEl) captionEl.textContent = '';
      document.body.style.overflow = previousOverflow || '';
      document.body.classList.remove('gallery-lb-open');
      trigger?.focus({ preventScroll: true });
      trigger = null;
    }, 260);
  }

  function openFrom(item) {
    const type = item.dataset.type || 'image';
    const src = item.dataset.src || '';
    const title = item.dataset.title || '';
    const caption = item.dataset.caption || '';
    if (!src) return;

    let media;
    if (type === 'video') {
      const youtube = src.match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/);
      const aparat = src.match(/aparat\.com\/v\/([\w]+)/);
      if (youtube || aparat) {
        media = document.createElement('iframe');
        media.src = youtube
          ? `https://www.youtube.com/embed/${youtube[1]}?autoplay=1`
          : `https://www.aparat.com/video/video/embed/videohash/${aparat[1]}/vt/frame`;
        media.title = title;
        media.allow = 'autoplay; fullscreen';
        media.allowFullscreen = true;
      } else {
        media = document.createElement('video');
        media.src = src;
        media.controls = true;
        media.autoplay = true;
      }
    } else {
      media = new Image();
      media.src = src;
      media.alt = title;
    }

    trigger = item;
    previousOverflow = document.body.style.overflow;
    content.replaceChildren(media);
    if (titleEl) titleEl.textContent = title;
    if (captionEl) captionEl.textContent = caption;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('gallery-lb-open');
    lightbox.hidden = false;
    requestAnimationFrame(() => {
      lightbox.classList.add('is-open');
      closeButton.focus({ preventScroll: true });
    });
  }

  closeButton.addEventListener('click', (event) => {
    event.preventDefault();
    close();
  });
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) {
      event.preventDefault();
      close();
    }
  });

  document.querySelectorAll('.gallery-item').forEach((item) => {
    item.addEventListener('click', () => openFrom(item));
  });
}

setupNavigation();
setupReveals();
setupExecutivePanel();
setupGallery();

/* Goals/Programs tabs */
(function () {
  const tabs = document.querySelectorAll('[data-gp-tab]');
  if (!tabs.length) return;
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute('data-gp-tab');
      tabs.forEach((t) => {
        t.classList.toggle('is-active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      document.querySelectorAll('[data-gp-panel]').forEach((panel) => {
        const match = panel.getAttribute('data-gp-panel') === key;
        panel.classList.toggle('is-active', match);
        if (match) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', '');
      });
    });
  });
})();

/* Representatives: searchable 31-province chip filter */
(function () {
  const chipsWrap = document.getElementById('repsChips');
  const grid = document.getElementById('repsGrid');
  const empty = document.getElementById('repsEmpty');
  const emptyTitle = document.getElementById('repsEmptyTitle');
  const search = document.getElementById('repsSearch');
  const searchClear = document.getElementById('repsSearchClear');
  const showing = document.getElementById('repsShowing');
  if (!chipsWrap || !grid) return;

  const chips = [...chipsWrap.querySelectorAll('.reps-chip')];
  const cards = [...grid.querySelectorAll('.reps-card')];
  const showingPrefix = (showing && showing.dataset.prefix) || '';

  // i18n fallbacks from visible DOM text
  const allLabel = (chips.find((c) => c.classList.contains('is-all')) || {}).textContent || '';
  const defaultEmpty =
    (emptyTitle && emptyTitle.textContent) || 'هنوز نمایندگی در این استان ثبت نشده است.';

  let activeProvince = '';

  function norm(s) {
    return (s || '')
      .replace(/\u200c/g, '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function setActiveChip(province) {
    activeProvince = province || '';
    chips.forEach((chip) => {
      const match = (chip.getAttribute('data-province') || '') === activeProvince;
      chip.classList.toggle('is-active', match);
      chip.setAttribute('aria-selected', match ? 'true' : 'false');
    });
  }

  function applyFilter(opts) {
    const fromUser = !!(opts && opts.fromUser);
    let visible = 0;
    cards.forEach((card) => {
      const prov = card.getAttribute('data-province') || '';
      const show = !activeProvince || prov === activeProvince;
      card.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });

    if (empty) {
      const showEmpty = visible === 0;
      empty.hidden = !showEmpty;
      if (showEmpty && emptyTitle && activeProvince) {
        emptyTitle.textContent = defaultEmpty;
      }
    }

    if (showing) {
      if (activeProvince && visible > 0) {
        showing.hidden = false;
        const activeChip = chips.find((c) => (c.getAttribute('data-province') || '') === activeProvince);
        const label = activeChip ? (activeChip.getAttribute('data-label') || activeChip.textContent.trim()) : activeProvince;
        showing.textContent = (showing.dataset.prefix || '') + label;
      } else {
        showing.hidden = true;
      }
    }

    // Only when the user picks a chip — never on first paint (that was jumping the page to #representatives).
    if (fromUser) {
      const activeChip = chips.find((c) => c.classList.contains('is-active'));
      if (activeChip && typeof activeChip.scrollIntoView === 'function') {
        try {
          activeChip.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        } catch (_) {}
      }
    }
  }

  chipsWrap.addEventListener('click', (e) => {
    const chip = e.target.closest('.reps-chip');
    if (!chip || !chipsWrap.contains(chip)) return;
    setActiveChip(chip.getAttribute('data-province') || '');
    applyFilter({ fromUser: true });
  });

  // Keyboard: arrow keys across chips
  chipsWrap.addEventListener('keydown', (e) => {
    const current = document.activeElement;
    if (!current || !current.classList.contains('reps-chip')) return;
    const idx = chips.indexOf(current);
    if (idx < 0) return;
    let next = -1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // RTL: Left moves forward visually
      const dir = e.key === 'ArrowLeft' ? 1 : -1;
      next = idx + dir;
    } else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = chips.length - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActiveChip(current.getAttribute('data-province') || '');
      applyFilter({ fromUser: true });
      return;
    }
    if (next >= 0 && next < chips.length) {
      e.preventDefault();
      chips[next].focus();
    }
  });

  function filterChipsBySearch() {
    const q = norm(search ? search.value : '');
    if (searchClear) searchClear.hidden = !q;
    chips.forEach((chip) => {
      if (chip.classList.contains('is-all')) {
        chip.hidden = false;
        return;
      }
      const label = norm(chip.getAttribute('data-province') || chip.textContent);
      const match = !q || label.includes(q);
      chip.hidden = !match;
    });
  }

  if (search) {
    search.addEventListener('input', filterChipsBySearch);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        search.value = '';
        filterChipsBySearch();
        search.blur();
      }
    });
  }
  if (searchClear) {
    searchClear.addEventListener('click', () => {
      if (search) search.value = '';
      filterChipsBySearch();
      if (search) search.focus();
    });
  }

  // Make chips focusable
  chips.forEach((c) => {
    if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '0');
  });

  applyFilter();
})();


/* Solar system: pause orbit on hover, enlarge planet via CSS */
(function () {
  const stage = document.querySelector('.solar-stage');
  if (!stage) return;

  const pause = () => stage.classList.add('is-paused');
  const resume = () => stage.classList.remove('is-paused');

  // Pause when pointer enters the solar system; resume only when it leaves entirely
  stage.addEventListener('pointerenter', pause);
  stage.addEventListener('pointerleave', resume);

  // Also pause specifically when a planet is focused via keyboard
  stage.querySelectorAll('.solar-planet').forEach((planet) => {
    planet.setAttribute('tabindex', '0');
    planet.addEventListener('focus', pause);
    planet.addEventListener('blur', () => {
      if (!stage.matches(':hover') && !stage.querySelector('.solar-planet:focus')) {
        resume();
      }
    });
  });
})();



/* Departments: glass panel + search */
(function () {
  const grid = document.getElementById('deptGrid');
  const search = document.getElementById('deptSearch');
  const empty = document.getElementById('deptEmpty');
  const countEl = document.getElementById('deptVisibleCount');
  const panel = document.getElementById('deptPanel');
  if (!grid) return;

  const titleEl = panel && panel.querySelector('#deptPanelTitle');
  const numEl = panel && panel.querySelector('#deptPanelNum');
  const subEl = panel && panel.querySelector('#deptPanelSub');
  const listEl = panel && panel.querySelector('#deptPanelList');
  const emptyPanel = panel && panel.querySelector('#deptPanelEmpty');
  const glass = panel && panel.querySelector('.dept-panel-glass');

  function closePanel() {
    if (!panel) return;
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('dept-panel-open');
    window.setTimeout(() => {
      if (!panel.classList.contains('is-open')) panel.hidden = true;
    }, 320);
  }

  function openPanel(card) {
    if (!panel || !listEl) return;
    const title = card.getAttribute('data-title') || card.getAttribute('data-name') || '';
    const num = card.getAttribute('data-num') || '';
    const accent = (card.style.getPropertyValue('--dept-accent') || '#00A99B').trim();
    let specs = [];
    try {
      specs = JSON.parse(card.getAttribute('data-specs') || '[]');
    } catch (e) {
      specs = [];
    }
    if (!Array.isArray(specs)) specs = [];

    if (titleEl) titleEl.textContent = title;
    if (numEl) numEl.textContent = num;
    if (subEl) {
      subEl.textContent = specs.length
        ? specs.length + ' تخصص در این دپارتمان'
        : 'تخصص‌های این دپارتمان';
    }
    if (glass) glass.style.setProperty('--dept-panel-accent', accent || '#00A99B');

    listEl.innerHTML = '';
    if (specs.length) {
      if (emptyPanel) emptyPanel.hidden = true;
      specs.forEach((s) => {
        const li = document.createElement('li');
        const dash = document.createElement('span');
        dash.className = 'dept-panel-dash';
        dash.setAttribute('aria-hidden', 'true');
        const text = document.createElement('span');
        text.textContent = s;
        li.appendChild(dash);
        li.appendChild(text);
        listEl.appendChild(li);
      });
    } else {
      if (emptyPanel) emptyPanel.hidden = false;
    }

    panel.hidden = false;
    panel.setAttribute('aria-hidden', 'false');
    document.body.classList.add('dept-panel-open');
    requestAnimationFrame(() => {
      panel.classList.add('is-open');
    });
    const closeBtn = panel.querySelector('.dept-panel-close');
    if (closeBtn) closeBtn.focus();
  }

  grid.addEventListener('click', (event) => {
    const card = event.target.closest('.dept-card');
    if (!card || !grid.contains(card)) return;
    openPanel(card);
  });

  if (panel) {
    panel.addEventListener('click', (event) => {
      if (event.target.closest('[data-dept-close]')) closePanel();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && panel.classList.contains('is-open')) closePanel();
    });
  }

  if (!search) return;
  search.addEventListener('input', () => {
    const q = (search.value || '').trim().toLowerCase();
    let visible = 0;
    grid.querySelectorAll('.dept-card').forEach((card) => {
      const hay = (card.getAttribute('data-search') || card.getAttribute('data-name') || '').toLowerCase();
      const show = !q || hay.includes(q);
      card.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });
    if (countEl) countEl.textContent = String(visible);
    if (empty) empty.hidden = visible > 0;
  });
})();



/* Fade-up stagger polish */
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.fade-up').forEach((el, i) => {
    // light stagger within same parent grids
    const parent = el.parentElement;
    if (!parent) return;
    const siblings = [...parent.children].filter((c) => c.classList && c.classList.contains('fade-up'));
    const idx = siblings.indexOf(el);
    if (idx > 0) el.style.transitionDelay = Math.min(idx * 0.06, 0.36) + 's';
  });
})();


/* About section: cinematic expand / collapse / switch */
(function setupAboutCards() {
  const container = document.getElementById('aboutCards');
  if (!container) return;

  const cards = [...container.querySelectorAll('.about-card')];
  if (!cards.length) return;

  let activeCard = null;
  let busy = false;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Text fade-out first, then width morph back
  const CLOSE_TEXT_MS = reduceMotion ? 0 : 320;
  const CLOSE_MORPH_MS = reduceMotion ? 0 : 480;
  const OPEN_MS = reduceMotion ? 0 : 620;

  function sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function clearCard(card) {
    card.classList.remove('is-expanded', 'is-closing');
    card.setAttribute('aria-expanded', 'false');
  }

  async function collapse() {
    const current = activeCard;
    if (!current) {
      container.classList.remove('has-expanded');
      return;
    }

    // Phase 1: keep expanded layout, fade text out
    current.classList.add('is-closing');
    current.setAttribute('aria-expanded', 'false');
    await sleep(CLOSE_TEXT_MS);

    // Phase 2: release layout — flex morphs closed
    clearCard(current);
    activeCard = null;
    container.classList.remove('has-expanded');
    await sleep(CLOSE_MORPH_MS);
  }

  async function expand(target) {
    // If another card is open, close it with animation first
    if (activeCard && activeCard !== target) {
      const prev = activeCard;
      prev.classList.add('is-closing');
      prev.setAttribute('aria-expanded', 'false');
      await sleep(CLOSE_TEXT_MS);
      clearCard(prev);
      activeCard = null;
    }

    cards.forEach((card) => {
      if (card !== target) clearCard(card);
    });

    container.classList.add('has-expanded');
    target.classList.remove('is-closing');
    target.classList.add('is-expanded');
    target.setAttribute('aria-expanded', 'true');
    activeCard = target;
    await sleep(OPEN_MS);
  }

  async function toggle(target) {
    if (busy) return;
    busy = true;
    try {
      if (activeCard === target) await collapse();
      else await expand(target);
    } finally {
      busy = false;
    }
  }

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      toggle(card);
    });
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggle(card);
      } else if (event.key === 'Escape' && activeCard) {
        event.preventDefault();
        if (!busy) {
          busy = true;
          collapse().finally(() => {
            busy = false;
            card.focus({ preventScroll: true });
          });
        }
      }
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeCard && !busy) {
      busy = true;
      collapse().finally(() => {
        busy = false;
      });
    }
  });
})();

/* Ambassador portrait lightbox — open/close without page refresh */
(function setupPortraitLightbox() {
  const lightbox = document.getElementById('ambassadorLightbox');
  if (!lightbox) return;

  const img = lightbox.querySelector('.amb-lightbox-img');
  const nameEl = lightbox.querySelector('.amb-lightbox-name');
  const subEl = lightbox.querySelector('.amb-lightbox-sub');
  const closeBtn = lightbox.querySelector('.amb-lightbox-close');
  if (!img || !nameEl || !subEl || !closeBtn) return;

  let lastTrigger = null;
  let previousOverflow = '';

  function openFrom(button) {
    const src =
      button.getAttribute('data-portrait-src') ||
      button.getAttribute('data-amb-src');
    if (!src) return;

    lastTrigger = button;
    img.src = src;
    const name =
      button.getAttribute('data-portrait-name') ||
      button.getAttribute('data-amb-name') ||
      '';
    img.alt = name;
    nameEl.textContent = name;

    const role = (button.getAttribute('data-portrait-role') || '').trim();
    const title = (button.getAttribute('data-amb-title') || '').trim();
    const field = (button.getAttribute('data-amb-field') || '').trim();
    subEl.textContent = role || [title, field].filter(Boolean).join(' · ');

    previousOverflow = document.body.style.overflow;
    document.body.classList.add('amb-lightbox-open');
    document.body.style.overflow = 'hidden';

    lightbox.hidden = false;
    lightbox.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      lightbox.classList.add('is-open');
      closeBtn.focus({ preventScroll: true });
    });
  }

  function close() {
    if (lightbox.hidden) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');

    window.setTimeout(() => {
      if (lightbox.classList.contains('is-open')) return;
      lightbox.hidden = true;
      img.removeAttribute('src');
      img.alt = '';
      nameEl.textContent = '';
      subEl.textContent = '';
      document.body.classList.remove('amb-lightbox-open');
      document.body.style.overflow = previousOverflow || '';
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus({ preventScroll: true });
      }
      lastTrigger = null;
    }, 280);
  }

  document.addEventListener('click', (event) => {
    const boardBtn = event.target.closest('.js-portrait-open');
    if (boardBtn) {
      event.preventDefault();
      openFrom(boardBtn);
      return;
    }
    const ambBtn = event.target.closest('.ambassador-frame.is-clickable');
    if (ambBtn) {
      event.preventDefault();
      openFrom(ambBtn);
    }
  });

  closeBtn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    close();
  });

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) close();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) {
      event.preventDefault();
      close();
    }
  });
})();
