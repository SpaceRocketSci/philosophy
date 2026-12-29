const themeKey = 'philosophy-site-theme';
let siteThemeSwitcherEnabled = true;
let activeSiteConfig = { siteBackgroundLight: '#faf8f3', siteBackgroundDark: '#121519' };

const currentSiteBuild = document.documentElement.dataset.buildVersion;
async function checkForSiteUpdate() {
  if (!currentSiteBuild || currentSiteBuild === '__SITE_BUILD_VERSION__') return;
  try {
    const versionUrl = new URL('../version.json', window.location.href);
    versionUrl.searchParams.set('check', String(Date.now()));
    const response = await fetch(versionUrl, { cache: 'no-store' });
    if (!response.ok) return;
    const version = await response.json();
    if (!version.buildId || version.buildId === currentSiteBuild || document.querySelector('.site-update-notice')) return;
    const notice = document.createElement('aside');
    notice.className = 'site-update-notice';
    notice.setAttribute('role', 'status');
    notice.innerHTML = '<span>Има нова версия на сайта.</span><button type="button">Обнови</button><button type="button" class="site-update-dismiss" aria-label="Скрий известието">×</button>';
    notice.querySelector('button:not(.site-update-dismiss)').addEventListener('click', () => window.location.reload());
    notice.querySelector('.site-update-dismiss').addEventListener('click', () => notice.remove());
    document.body.append(notice);
  } catch {}
}
checkForSiteUpdate();
setInterval(checkForSiteUpdate, 60000);

function setSiteTheme(mode, persist = siteThemeSwitcherEnabled) {
  document.documentElement.dataset.theme = mode;
  const siteBackground = mode === 'dark' ? activeSiteConfig.siteBackgroundDark : activeSiteConfig.siteBackgroundLight;
  if (/^#[0-9a-f]{6}$/i.test(siteBackground || '')) document.documentElement.style.setProperty('--paper', siteBackground);
  const button = document.querySelector('#theme-toggle');
  if (button) {
    button.innerHTML = mode === 'dark' ? '<span aria-hidden="true">☀</span>' : '<span aria-hidden="true">☾</span>';
    button.setAttribute('aria-label', mode === 'dark' ? 'Включи светла тема' : 'Включи тъмна тема');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', mode === 'dark' ? '#121519' : '#faf8f3');
  if (persist) localStorage.setItem(themeKey, mode);
}

const savedTheme = localStorage.getItem(themeKey);
const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
setSiteTheme(savedTheme || (systemDark ? 'dark' : 'light'), false);

document.querySelector('#theme-toggle')?.addEventListener('click', () => {
  setSiteTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

window.addEventListener('scroll', () => {
  const bar = document.querySelector('#read-progress');
  if (!bar) return;
  const doc = document.documentElement;
  const scrollable = doc.scrollHeight - doc.clientHeight;
  bar.style.width = scrollable > 0 ? `${Math.min(100, (window.scrollY / scrollable) * 100)}%` : '0%';
}, { passive: true });

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

function renderSiteMenu(menu, pages, currentPage) {
  if (!menu?.length) {
    const groups = new Map();
    for (const page of pages) {
      const key = page.sectionName || '';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(page);
    }
    return [...groups.entries()].map(([sectionName, sectionPages]) => {
      const links = sectionPages.map(page => {
        const active = currentPage?.slug === page.slug;
        return `<a href="#${encodeURIComponent(page.slug)}"${active ? ' aria-current="page"' : ''}>${esc(page.title)}</a>`;
      }).join('');
      return sectionName ? `<details class="site-nav-dropdown"><summary>${esc(sectionName)}</summary><div class="site-nav-dropdown-menu">${links}</div></details>` : links;
    }).join('');
  }
  const publishedSlugs = new Set(pages.map(page => page.slug));
  const items = menu.filter(item => item.kind === 'group' || /^https:\/\//i.test(item.href) || (item.href || '').startsWith('#') && publishedSlugs.has(item.href.slice(1)));
  return items.filter(item => !item.parentId).map(item => {
    if (item.kind === 'group') {
      const links = items.filter(child => child.parentId === item.id).map(child => {
        const external = /^https:\/\//i.test(child.href);
        return `<a href="${esc(child.href)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(child.label)}</a>`;
      }).join('');
      return links ? `<details class="site-nav-dropdown"><summary>${esc(item.label)}</summary><div class="site-nav-dropdown-menu">${links}</div></details>` : '';
    }
    const active = item.href === `#${currentPage?.slug}`;
    const external = /^https:\/\//i.test(item.href);
    return `<a href="${esc(item.href)}"${active ? ' aria-current="page"' : ''}${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(item.label)}</a>`;
  }).join('');
}

function applySiteFonts(fontConfig) {
  const fonts = fontConfig?.families?.length ? fontConfig.families : ['DM Sans', 'Cormorant Garamond', 'Manrope'];
  const body = fonts.includes(fontConfig?.body) ? fontConfig.body : 'DM Sans';
  const heading = fonts.includes(fontConfig?.heading) ? fontConfig.heading : 'Cormorant Garamond';
  document.documentElement.style.setProperty('--sans', `"${body}", sans-serif`);
  document.documentElement.style.setProperty('--serif', `"${heading}", Georgia, serif`);
  document.querySelectorAll('link[data-site-font]').forEach(link => link.remove());
  [...new Set(fonts)].forEach(family => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.siteFont = family;
    const params = new URLSearchParams({ family: `${family}:wght@400;500;600;700`, display: 'swap' });
    link.href = `https://fonts.googleapis.com/css2?${params}`;
    document.head.append(link);
  });
}

function setupSiteSearch(config, pages) {
  const toggle = document.querySelector('#site-search-toggle');
  const panel = document.querySelector('#site-search-panel');
  const form = document.querySelector('#site-search-form');
  const input = document.querySelector('#site-search-input');
  const results = document.querySelector('#site-search-results');
  const enabled = config?.searchEnabled !== false;
  toggle.hidden = !enabled;
  if (!enabled) { panel.hidden = true; return; }
  toggle.setAttribute('aria-expanded', String(!panel.hidden));
  input.placeholder = config?.searchPlaceholder || 'Търси в сайта…';
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) input.focus();
  };
  panel.onkeydown = event => {
    if (event.key === 'Escape') { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); }
  };
  form.onsubmit = event => {
    event.preventDefault();
    const query = input.value.trim().toLocaleLowerCase('bg');
    if (!query) { results.innerHTML = '<p class="site-search-hint">Въведи дума или фраза за търсене.</p>'; return; }
    const matches = pages.map(page => {
      const doc = new DOMParser().parseFromString(page.content || '', 'text/html');
      doc.querySelectorAll('style,script').forEach(node => node.remove());
      const text = `${page.title} ${page.summary || ''} ${doc.body.textContent || ''}`;
      return { page, text: text.toLocaleLowerCase('bg') };
    }).filter(row => row.text.includes(query)).slice(0, 20);
    results.innerHTML = matches.length ? matches.map(({ page }) => `<a class="site-search-result" href="#${encodeURIComponent(page.slug)}"><strong>${esc(page.title)}</strong>${page.summary ? `<span>${esc(page.summary)}</span>` : ''}</a>`).join('') : '<p class="site-search-hint">Няма намерени съвпадения.</p>';
  };
}

async function render() {
  const content = document.querySelector('#site-content');
  try {
    const res = await fetch('../content.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const site = data.site || {};
    const siteConfig = data.siteConfig || {};
    activeSiteConfig = siteConfig;
    siteThemeSwitcherEnabled = siteConfig.themeSwitcher !== false;
    const themeToggle = document.querySelector('#theme-toggle');
    if (themeToggle) themeToggle.hidden = !siteThemeSwitcherEnabled;
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const defaultTheme = siteConfig.defaultTheme === 'light' || siteConfig.defaultTheme === 'dark' ? siteConfig.defaultTheme : systemTheme;
    const savedTheme = siteThemeSwitcherEnabled ? localStorage.getItem(themeKey) : null;
    setSiteTheme(savedTheme || defaultTheme, false);
    const pages = data.pages || [];
    const slug = decodeURIComponent(location.hash.slice(1));
    const page = pages.find(p => p.slug === slug) || pages[0];

    const brandText = document.querySelector('.brand-text');
    if (brandText) brandText.textContent = site.name || 'Философия';
    const logo = document.querySelector('#site-logo');
    const brandGlyph = document.querySelector('.site-brand .brand-glyph');
    if (logo && siteConfig.logoUrl) { logo.src = siteConfig.logoUrl; logo.alt = site.name || 'Лого'; logo.hidden = false; if (brandGlyph) brandGlyph.hidden = true; }
    else { if (logo) { logo.removeAttribute('src'); logo.hidden = true; } if (brandGlyph) brandGlyph.hidden = false; }
    const favicon = document.querySelector('#site-favicon');
    if (favicon) { favicon.href = siteConfig.faviconUrl || 'favicon.svg'; favicon.type = siteConfig.faviconUrl?.toLowerCase().endsWith('.ico') ? 'image/x-icon' : siteConfig.faviconUrl ? 'image/png' : 'image/svg+xml'; }
    const tagline = document.querySelector('#site-tagline');
    if (tagline) { tagline.textContent = siteConfig.headerTagline || ''; tagline.hidden = !siteConfig.headerTagline; }

    const footerCopy = document.querySelector('#footer-copy');
    if (footerCopy) footerCopy.textContent = siteConfig.footerText || site.description || 'Място за текстове и идеи.';

    const nav = document.querySelector('#site-nav');
    if (nav) {
      nav.innerHTML = renderSiteMenu(siteConfig.menu, pages, page);
    }
    setupSiteSearch(siteConfig, pages);
    applySiteFonts(data.fonts);

    let style = document.querySelector('#theme-css');
    if (!style) {
      style = document.createElement('style');
      style.id = 'theme-css';
      document.head.append(style);
    }
    style.textContent = data.themeCss || '';

    if (!page) {
      document.title = site.name || 'Философия · Текстове и идеи';
      content.innerHTML = `
        <section class="site-empty">
          <div class="site-empty-glyph" aria-hidden="true">φ</div>
          <h1>Пространството е готово за първата идея</h1>
          <p>Все още няма публикувани страници. Влез в CMS студиото, за да създадеш и публикуваш първия текст.</p>
          <a class="site-empty-btn" href="../">Отвори CMS студиото →</a>
        </section>
      `;
      return;
    }

    document.title = `${page.title} · ${site.name || 'Философия'}`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && page.summary) metaDesc.setAttribute('content', page.summary);

    const defaultLayout = `
      <article>
        <header class="article-header">
          <div class="article-eyebrow">φ · Публикация</div>
          <h1 class="article-title">{{title}}</h1>
          ${page.summary ? '<p class="article-summary">{{summary}}</p>' : ''}
        </header>
        <div class="article-body">{{content}}</div>
      </article>
    `;

    const customTemplate = (data.templates || []).find(t => t.name === page.template)?.markup;
    const layout = customTemplate || defaultLayout;

    content.innerHTML = layout
      .replaceAll('{{title}}', esc(page.title))
      .replaceAll('{{summary}}', esc(page.summary))
      .replaceAll('{{siteName}}', esc(site.name || 'Философия'))
      .replaceAll('{{logo}}', siteConfig.logoUrl ? `<img src="${esc(siteConfig.logoUrl)}" alt="${esc(site.name || 'Лого')}" class="template-site-logo">` : '')
      .replaceAll('{{content}}', page.content || '');

    window.scrollTo({ top: 0, behavior: 'instant' });
  } catch {
    content.innerHTML = `
      <section class="site-empty">
        <div class="site-empty-glyph" aria-hidden="true">φ</div>
        <h1>Съдържанието временно не е достъпно</h1>
        <p>Опитайте да презаредите страницата след малко.</p>
      </section>
    `;
  }
}

window.addEventListener('hashchange', render);
render();
