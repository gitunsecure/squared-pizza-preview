import {
  FALLBACK_REVIEWS,
  MENU_CATEGORIES,
  MENU_ITEMS,
  SITE_CONFIG,
} from './data/menu.js';

function formatMoney(amount) {
  const num = Number(amount);
  return Number.isInteger(num) ? `$${num}` : `$${num.toFixed(2)}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------- 1. Real 5-Page Router (Works both live & in sandboxed preview!) ---------- */

const VALID_PAGES = new Set(['home', 'menu', 'assembly', 'catering', 'visit']);
const PAGE_TITLES = {
  home: 'Squared Pizza | Best Detroit Style Pizza in Marin County (Greenbrae)',
  menu: 'Menu | Detroit Style Squares, Wings & Boba in Marin County | Squared Pizza',
  assembly: 'Detroit Assembly Line | Local Family Owned Pizza Shoppe in Marin | Squared Pizza',
  catering: 'Marin County Pizza Catering | Offices, Schools & Sports | Squared Pizza',
  visit: 'Visit Squared Pizza | Greenbrae, Larkspur, Kentfield & Marin County',
};

function isSubpathHosted() {
  const path = window.location.pathname || '/';
  return path.startsWith('/squared-pizza-preview');
}

function switchPage(pageId, pushUrl = true) {
  const target = VALID_PAGES.has(pageId) ? pageId : 'home';
  document.title = PAGE_TITLES[target] || PAGE_TITLES.home;

  document.querySelectorAll('.page-view').forEach((el) => {
    el.classList.toggle('is-active', el.id === `page-${target}`);
  });

  document.querySelectorAll('[data-page]').forEach((btn) => {
    if (btn.classList.contains('nav-tab')) {
      btn.classList.toggle('is-active', btn.dataset.page === target);
    }
  });

  const mobileNav = document.getElementById('mobile-nav');
  if (mobileNav) mobileNav.classList.remove('is-open');

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (pushUrl && window.location.protocol.startsWith('http')) {
    try {
      if (isSubpathHosted()) {
        const newHash = target === 'home' ? '' : `#${target}`;
        if (window.location.hash !== newHash) {
          window.history.pushState({ page: target }, '', newHash || window.location.pathname);
        }
      } else {
        const newPath = target === 'home' ? '/' : `/${target}`;
        if (window.location.pathname !== newPath) {
          window.history.pushState({ page: target }, '', newPath);
        }
      }
    } catch {
      // Ignore in sandboxed contexts
    }
  }
}

function setupRouter() {
  document.querySelectorAll('[data-page]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      switchPage(el.dataset.page, true);
    });
  });

  const mobileToggle = document.getElementById('mobile-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  if (mobileToggle && mobileNav) {
    mobileToggle.addEventListener('click', () => {
      mobileNav.classList.toggle('is-open');
    });
  }

  window.addEventListener('popstate', () => {
    const fromHash = window.location.hash.replace(/^#/, '');
    const fromPath = isSubpathHosted() ? '' : window.location.pathname.replace(/^\/+|\/+$/g, '');
    switchPage(fromHash || fromPath || 'home', false);
  });

  const initialHash = window.location.hash.replace(/^#/, '');
  const initialPath =
    window.location.protocol.startsWith('http') && !isSubpathHosted()
      ? window.location.pathname.replace(/^\/+|\/+$/g, '')
      : '';
  switchPage(initialHash || initialPath || 'home', false);
}

/* ---------- 2. Live Pacific Time Beacon & Automatic Lunch / Dinner Ribbon ---------- */

function updateTelemetry() {
  const dot = document.getElementById('open-dot') || document.getElementById('beacon-dot');
  const text = document.getElementById('open-status-text') || document.getElementById('beacon-text');
  const daypart = document.getElementById('telemetry-special') || document.getElementById('daypart-copy');

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Los_Angeles',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(new Date());

    const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hours = Number(m.hour) + Number(m.minute) / 60;
    const isWeekendLate = m.weekday === 'Fri' || m.weekday === 'Sat';
    const closeHour = isWeekendLate ? 22 : 21;
    const closeLabel = isWeekendLate ? '10 PM' : '9 PM';
    const isOpen = hours >= 11.5 && hours < closeHour;

    if (dot) dot.classList.toggle('beacon-dot--closed', !isOpen);
    if (text) {
      text.textContent = isOpen
        ? `OPEN NOW UNTIL ${closeLabel} · GREENBRAE, MARIN`
        : 'OPENS DAILY AT 11:30 AM PT · GREENBRAE, MARIN';
    }

    const isWeekday = !['Sat', 'Sun'].includes(m.weekday);
    const isLunch = isWeekday && hours >= 11 && hours < 14.5;
    if (daypart) {
      daypart.innerHTML = isLunch
        ? '<strong>WEEKDAY LUNCH:</strong> $10 POP &amp; SQUARE · $15 THE SQUARED HERO'
        : '<strong>TONIGHT:</strong> TWO CUSTOM 9×9 SQUARES FOR $55 · FRESH OFF THE LINE';
    }
  } catch {
    // Keep clean fallback
  }
}

/* ---------- 3. Shared Dish Card Renderer ---------- */

const TAG_LABELS = {
  'vegan-option': 'Vegan Option',
  'gf-option': 'Gluten Friendly',
  'nut-free-pesto': 'Nut Free Pesto',
  vegetarian: 'Vegetarian',
};

function renderDishCard(item) {
  const tags = item.tags
    .filter((t) => TAG_LABELS[t])
    .map((t) => `<span class="diet-pill">${escapeHtml(TAG_LABELS[t])}</span>`)
    .join('');

  return `
    <article class="dish-card">
      <div class="dish-card__media">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
        ${item.badge ? `<span class="dish-badge">${escapeHtml(item.badge)}</span>` : ''}
      </div>
      <div class="dish-card__body">
        <div class="dish-card__top">
          <h3 class="dish-card__title">${escapeHtml(item.name)}</h3>
          <span class="price">${escapeHtml(item.priceNote || formatMoney(item.price))}</span>
        </div>
        <p class="dish-card__desc">${escapeHtml(item.description)}</p>
        <div class="dish-card__foot">
          <div class="diet-row">${tags}</div>
          <a href="${SITE_CONFIG.orderUrl}" target="_blank" rel="noopener" class="dish-order-link">
            Order →
          </a>
        </div>
      </div>
    </article>
  `;
}

function renderHomeBestsellers() {
  const el = document.getElementById('home-bestsellers');
  if (!el) return;
  const picks = MENU_ITEMS.filter((i) => i.bestseller).slice(0, 4);
  el.innerHTML = picks.map(renderDishCard).join('');
}

/* ---------- 4. Interactive Menu Page ---------- */

function setupMenu() {
  const catsEl = document.getElementById('menu-cats');
  const cardsEl = document.getElementById('menu-photo-cards');
  const boardEl = document.getElementById('menu-board');
  const dietBtns = document.querySelectorAll('.diet-btn');
  if (!catsEl || !cardsEl || !boardEl) return;

  let activeCat = 'all';
  const activeDiets = new Set();

  function render() {
    catsEl.innerHTML = MENU_CATEGORIES.map(
      (c) => `
        <button type="button" class="cat-pill ${c.id === activeCat ? 'is-active' : ''}" data-cat="${c.id}">
          ${escapeHtml(c.label)}
        </button>
      `
    ).join('');

    catsEl.querySelectorAll('.cat-pill').forEach((b) => {
      b.addEventListener('click', () => {
        activeCat = b.dataset.cat;
        render();
      });
    });

    const filtered = MENU_ITEMS.filter((it) => {
      const okCat = activeCat === 'all' || it.category === activeCat;
      const okDiet = [...activeDiets].every((d) => it.tags.includes(d));
      return okCat && okDiet;
    });

    const photoItems = filtered.filter((i) => Boolean(i.image));
    const textItems = filtered.filter((i) => !i.image);

    cardsEl.style.display = photoItems.length ? 'grid' : 'none';
    cardsEl.innerHTML = photoItems.map(renderDishCard).join('');

    if (filtered.length === 0) {
      boardEl.style.display = 'block';
      boardEl.innerHTML =
        '<p style="margin:0;text-align:center;">No exact match for that filter. Clear a dietary chip or ask our Pizza Concierge. Any Create Your Own Square can be made Vegan or Gluten Friendly!</p>';
      return;
    }

    boardEl.style.display = textItems.length ? 'grid' : 'none';
    boardEl.innerHTML = textItems
      .map(
        (it) => `
        <div class="menu-line">
          <div class="menu-line__top">
            <h3 class="menu-line__name">${escapeHtml(it.name)}</h3>
            <span class="price">${escapeHtml(it.priceNote || formatMoney(it.price))}</span>
          </div>
          <p class="menu-line__desc">${escapeHtml(it.description)}</p>
        </div>
      `
      )
      .join('');
  }

  dietBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const d = b.dataset.diet;
      if (activeDiets.has(d)) {
        activeDiets.delete(d);
        b.classList.remove('is-active');
      } else {
        activeDiets.add(d);
        b.classList.add('is-active');
      }
      render();
    });
  });

  render();
}

/* ---------- 5. Live Reviews (Avoids noisy CORS errors in file:// preview) ---------- */

async function loadReviews() {
  const el = document.getElementById('home-reviews');
  if (!el) return;

  let reviews = FALLBACK_REVIEWS;
  const isProdHost = window.location.hostname.endsWith('squared-pizza.com');
  if (isProdHost) {
    try {
      const res = await fetch(SITE_CONFIG.reviewsApiUrl);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.highlights) && data.highlights.length > 0) {
          reviews = [...data.highlights, ...FALLBACK_REVIEWS].slice(0, 3);
        }
      }
    } catch {
      // Keep authentic Marin reviews
    }
  }

  el.innerHTML = reviews
    .map(
      (r) => `
      <article class="review-card">
        <div>
          <div class="stars" aria-label="5 out of 5 stars">★★★★★</div>
          <p class="review-text">"${escapeHtml(r.quote)}"</p>
        </div>
        <div class="review-foot">
          <span>${escapeHtml(r.authorName || 'Marin Neighbor')}</span>
          <span>${escapeHtml(String(r.platform || 'google').toUpperCase())}</span>
        </div>
      </article>
    `
    )
    .join('');
}

/* ---------- 6. Interactive Catering Request Builder ---------- */

function setupCatering() {
  const guestsEl = document.getElementById('cat-guests');
  const typeEl = document.getElementById('cat-type');
  const dietEl = document.getElementById('cat-diet');
  const outEl = document.getElementById('cat-brief-preview');
  const mailBtn = document.getElementById('cat-mailto-btn');
  const copyBtn = document.getElementById('cat-copy-btn');
  if (!guestsEl || !outEl) return;

  function buildBrief() {
    const guests = Math.max(8, Number(guestsEl.value) || 20);
    const squares = Math.max(3, Math.ceil(guests / 3.3));
    const wings = Math.max(1, Math.round(guests / 12));
    const pairs = Math.floor(squares / 2);
    const est = pairs * 55 + (squares % 2) * 30 + wings * 20;

    const text = [
      `Event: ${typeEl.value} (${guests} people)`,
      `Recommended Line Order: ${squares} Detroit 9 by 9 Squares + ${wings} orders 100 Year Wisconsin Wings + Homemade Ranch`,
      `Dietary Mix: ${dietEl.value}`,
      `Estimated Budget: ~$${est}`,
      `Preferred Pickup / Drop Off Date & Time: `,
    ].join('\n');

    outEl.textContent = text;
    const subj = encodeURIComponent(`Squared Pizza Catering Inquiry (${guests} People)`);
    const body = encodeURIComponent(`Hi Squared Pizza Greenbrae team!\n\n${text}\n\nBest phone number: `);
    if (mailBtn) mailBtn.href = `mailto:${SITE_CONFIG.email}?subject=${subj}&body=${body}`;
    return text;
  }

  [guestsEl, typeEl, dietEl].forEach((el) => el.addEventListener('input', buildBrief));
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const txt = buildBrief();
      try {
        await navigator.clipboard.writeText(txt);
        copyBtn.textContent = 'Copied to Clipboard!';
        setTimeout(() => (copyBtn.textContent = 'Copy Request Text'), 2200);
      } catch {
        copyBtn.textContent = 'Select & Copy Box Above';
      }
    });
  }
  buildBrief();
}

document.addEventListener('DOMContentLoaded', () => {
  const y = document.getElementById('footer-year');
  if (y) y.textContent = String(new Date().getFullYear());

  setupRouter();
  updateTelemetry();
  setInterval(updateTelemetry, 60_000);
  renderHomeBestsellers();
  setupMenu();
  loadReviews();
  setupCatering();
});
