const themeKey = 'philosophy-site-theme';

function setSiteTheme(mode) {
  document.documentElement.dataset.theme = mode;
  const button = document.querySelector('#theme-toggle');
  if (button) {
    button.innerHTML = mode === 'dark' ? '<span aria-hidden="true">☀</span>' : '<span aria-hidden="true">☾</span>';
    button.setAttribute('aria-label', mode === 'dark' ? 'Включи светла тема' : 'Включи тъмна тема');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', mode === 'dark' ? '#121519' : '#faf8f3');
  localStorage.setItem(themeKey, mode);
}

const savedTheme = localStorage.getItem(themeKey);
const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
setSiteTheme(savedTheme || (systemDark ? 'dark' : 'light'));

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

async function render() {
  const content = document.querySelector('#site-content');
  try {
    const res = await fetch('../content.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const site = data.site || {};
    const pages = data.pages || [];
    const slug = decodeURIComponent(location.hash.slice(1));
    const page = pages.find(p => p.slug === slug) || pages[0];

    const brandText = document.querySelector('.brand-text');
    if (brandText) brandText.textContent = site.name || 'Философия';

    const footerCopy = document.querySelector('#footer-copy');
    if (footerCopy) footerCopy.textContent = site.description || 'Място за текстове и идеи.';

    const nav = document.querySelector('#site-nav');
    if (nav) {
      nav.innerHTML = pages
        .map(p => {
          const isCurrent = page && p.slug === page.slug;
          return `<a href="#${encodeURIComponent(p.slug)}"${isCurrent ? ' aria-current="page"' : ''}>${esc(p.title)}</a>`;
        })
        .join('');
    }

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
