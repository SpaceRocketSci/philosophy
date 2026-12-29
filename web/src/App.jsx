import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { onAuthStateChanged, createUserWithEmailAndPassword, deleteUser, getAuth, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { deleteApp, initializeApp } from 'firebase/app';
import { firebaseApp, firebaseAuth } from './firebase.js';
import { api, day, defaultEditorConfig, initials, roles } from './api.js';
import PageEditorModal from './components/PageEditorModal.jsx';
import VsCodeIde, { DEFAULT_THEME_PREVIEW_HTML, DEFAULT_THEME_PREVIEW_JS } from './components/VsCodeIde.jsx';
import StudioEditor from './components/StudioEditor.jsx';

function Field({ label, ...props }) {
  return (
    <div className="field">
      <label>{label}</label>
      <input {...props} />
    </div>
  );
}

function ErrorText({ children }) {
  return children ? <p className="error">{children}</p> : null;
}

function Heading({ title, desc, action }) {
  return (
    <div className="heading-row">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}

function Empty({ title, text }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <i className="fa-solid fa-sparkles" />
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function PageRows({ pages, open, comments, remove, isAdmin, withdrawReview }) {
  return pages.length ? (
    <div className="page-list">
      {pages.map((p) => (
        <div className="page-row" key={p.id}>
          <div className="doc-icon">
            <i className="fa-regular fa-file-lines" />
          </div>
          <div className="page-info">
            <strong>{p.title}</strong>
            <small>
              /{p.slug}{p.section_name ? ` · ${p.section_name}` : ''} · {p.author || '—'} · {day(p.updated_at)}
              {p.review_note ? ` · ${p.review_note}` : ''}
            </small>
          </div>
          {p.review_status === 'pending' && <span className="badge draft">Чака одобрение</span>}
          {p.review_status === 'withdrawn' && <span className="badge">Оттеглена</span>}
          <span className={`badge ${p.status}`}>
            {p.status === 'published' ? 'Публикувана' : 'Чернова'}
          </span>
          <button className="icon-button" title="Коментари" onClick={() => comments(p)}>
            <i className="fa-regular fa-comment" />
          </button>
          <button className="icon-button" title="Редактирай" onClick={() => open(p)}>
            <i className="fa-solid fa-pen" />
          </button>
          {p.review_status === 'pending' && withdrawReview && <button className="btn btn-light btn-small" onClick={() => withdrawReview(p)}>Оттегли заявката</button>}
          {isAdmin && (
            <button className="icon-button" title="Изтрий" onClick={() => remove(p.id)}>
              <i className="fa-solid fa-trash" />
            </button>
          )}
        </div>
      ))}
    </div>
  ) : (
    <Empty
      title="Още няма страници"
      text="Създай първата си страница в студиото или изчакай съдържание от екипа."
    />
  );
}

const DEFAULT_PAGE_TEMPLATE = `<article class="page-layout"><header class="page-layout-header"><p class="page-layout-site">{{siteName}}</p>{{logo}}<h1>{{title}}</h1><p class="page-layout-summary">{{summary}}</p></header><main class="page-layout-content">{{content}}</main></article>`;
const TEMPLATE_PRESETS = [
  { name: 'Есе и цитат', description: 'Елегантна рамка за философско есе с акцент върху заглавието и цитатите.', markup: `<article class="essay-layout"><header class="article-header"><p class="article-eyebrow">{{siteName}} · Есе</p>{{logo}}<h1 class="article-title">{{title}}</h1><p class="article-summary">{{summary}}</p></header><main class="article-body">{{content}}</main><footer><p style="text-align:center;color:#73766c;font-size:13px;margin-top:48px">Край на есето · {{siteName}}</p></footer></article>` },
  { name: 'Тематичен обзор', description: 'Подреден шаблон за обзор или анализ с ясно въведение и секции.', markup: `<article class="review-layout"><header class="article-header"><p class="article-eyebrow">Тематичен обзор</p>{{logo}}<h1 class="article-title">{{title}}</h1><p class="article-summary">{{summary}}</p><p style="font-size:13px;color:#73766c">Публикувано в {{siteName}}</p></header><section class="article-body"><h2>Въведение</h2><p>{{summary}}</p><hr>{{content}}</section></article>` },
  { name: 'Визуален обзор', description: 'Голямо заглавие и спокойно, широко оформление за есе или статия.', markup: `<article class="visual-overview"><header class="article-header"><p class="article-eyebrow">{{siteName}}</p>{{logo}}<h1 class="article-title">{{title}}</h1><p class="article-summary">{{summary}}</p></header><main class="article-body">{{content}}</main></article>` },
  { name: 'Карти за идеи', description: 'Подрежда абзаци и цитати в отделни карти за по-лесно сканиране.', markup: `<article class="idea-cards"><header class="article-header"><p class="article-eyebrow">{{siteName}} · Идеи</p><h1 class="article-title">{{title}}</h1><p class="article-summary">{{summary}}</p></header><main class="article-body">{{content}}</main></article>` },
];

const DEFAULT_SITE_FONTS = { families: ['DM Sans', 'Cormorant Garamond', 'Manrope'], body: 'DM Sans', heading: 'Cormorant Garamond' };

function googleFontHref(family) {
  const params = new URLSearchParams({ family: `${family}:wght@400;500;600;700`, display: 'swap' });
  return `https://fonts.googleapis.com/css2?${params}`;
}

const THEME_DOCS = {
  overview: { title: 'Как работи темата', body: 'Темата е CSS, който се добавя към общия stylesheet на сайта. Достатъчно е да зададеш една палитра в :root; тя ще се използва и в двата режима. Добави отделни стойности под :root[data-theme="dark"] само ако сайтът позволява светла и тъмна тема. Когато в Сайт билдър е изключено „Позволи на посетителите да сменят темата“, прегледът показва само избрания начален режим.' },
  html: { title: 'HTML класове', body: 'Класове на сайта: .site-header, .site-header-inner, .site-header-actions, .site-brand, .site-brand-copy, .site-brand-logo, .brand-glyph, .small, .site-nav-dropdown, .site-nav-dropdown-menu, .theme-toggle, .site-search-panel, .site-search-submit, .site-search-result, .site-search-hint, .site-skeleton, .skeleton-line, .w-40, .w-60, .w-80, .h-lg, .article-header, .article-eyebrow, .article-title, .article-summary, .article-body, .site-empty, .site-empty-glyph, .site-empty-btn, .template-site-logo, .site-footer, .site-footer-inner, .footer-brand и .footer-cms-link. ID куки за JS са #site-content, #site-nav, #site-tagline, #site-search-toggle, #site-search-results, #theme-toggle, #read-progress и #footer-copy. Съдържанието поддържа и семантични h2–h4, p, a, blockquote, ul/ol, table, pre и code.' },
  css: { title: 'CSS токени и селектори', body: 'Токени: --paper (фон), --paper-elevated (повърхности), --ink (основен текст), --ink-soft (текст в статия), --muted (вторичен текст), --line (рамки), --accent (акцент), --accent-soft (мек акцент), --sage (зелен акцент), --serif, --display, --sans, --shadow-sm и --shadow-md. Една палитра е достатъчна: задавай я в :root. За два режима задай допълнителни стойности в :root[data-theme="dark"]. Прегледът следва настройката за превключване в Сайт билдър.' },
  fonts: { title: 'Шрифтове', body: '--serif е за заглавия и цитати (Cormorant Garamond с Georgia fallback), --display е за показни заглавия (Manrope), а --sans е за навигация и основния текст (DM Sans). Пример: .article-title { font-family: var(--serif); }' },
  js: { title: 'JavaScript и теми', body: 'Темите се изпълняват като CSS и не добавят собствен JavaScript. Сайтът вече управлява режима чрез html[data-theme="light"|"dark"] и data-theme атрибута; бутонът #theme-toggle сменя режима. JS за навигация, търсене, лого и публикувано съдържание е в site.js. Не променяй тези механизми от CSS.' },
};

function ThemeDocs({ onInsert }) {
  const [tab, setTab] = useState('overview');
  const [copied, setCopied] = useState(false);
  const current = THEME_DOCS[tab];
  const snippet = tab === 'css' ? `:root {\n  --accent: #9c4a31;\n  --paper: #faf8f3;\n  --serif: 'Cormorant Garamond', Georgia, serif;\n}\n\n:root[data-theme="dark"] {\n  --accent: #df9476;\n  --paper: #121519;\n}\n\n.article-title { font-family: var(--serif); color: var(--ink); }\n` : tab === 'html' ? `<header class="article-header">\n  <p class="article-eyebrow">Тема</p>\n  <h1 class="article-title">Заглавие</h1>\n  <p class="article-summary">Кратко описание</p>\n</header>\n<main class="article-body">Съдържание…</main>\n` : '';
  return <section className="theme-docs" aria-label="Документация на темите">
    <div className="theme-docs-tabs">{Object.entries(THEME_DOCS).map(([id, doc]) => <button type="button" className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}>{doc.title}</button>)}</div>
    <div className="theme-docs-content"><div><h3>{current.title}</h3><p>{current.body}</p></div>{snippet && <pre><code>{snippet}</code></pre>}</div>
    {snippet && <div className="theme-docs-actions"><button type="button" className="btn btn-light btn-small" onClick={() => { onInsert(snippet); }}>Вмъкни пример в редактора</button><button type="button" className="btn btn-light btn-small" onClick={async () => { try { await navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}>{copied ? 'Копирано' : 'Копирай пример'}</button></div>}
  </section>;
}

function EntityPanel({ type, title, desc, flash, actor }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(false);
  const [code, setCode] = useState('');
  const [editing, setEditing] = useState(null);
  const [editorMode, setEditorMode] = useState('visual');
  const [themeDocsOpen, setThemeDocsOpen] = useState(false);
  const [siteFonts, setSiteFonts] = useState(DEFAULT_SITE_FONTS);
  const [themeSiteConfig, setThemeSiteConfig] = useState(null);
  const [themeEditorMode, setThemeEditorMode] = useState('code');
  const [themeSources, setThemeSources] = useState({ html: DEFAULT_THEME_PREVIEW_HTML, js: DEFAULT_THEME_PREVIEW_JS });
  const [previewTheme, setPreviewTheme] = useState('light');

  useEffect(() => {
    api(`/${type}`).then(setItems).catch((e) => flash(e.message));
  }, [type]);

  useEffect(() => {
    if (type !== 'themes') return;
    api('/fonts').then((fonts) => setSiteFonts({ ...DEFAULT_SITE_FONTS, ...fonts })).catch(() => {});
    api('/site-config').then((config) => {
      setThemeSiteConfig(config);
      if (config.themeSwitcher === false) {
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        setPreviewTheme(config.defaultTheme === 'dark' || (config.defaultTheme === 'system' && prefersDark) ? 'dark' : 'light');
      }
    }).catch(() => {});
  }, [type]);

  useEffect(() => {
    if (type !== 'themes' || !form) return;
    try { localStorage.setItem(`cms-theme-preview-${editing?.id || 'new'}`, JSON.stringify(themeSources)); } catch {}
  }, [type, form, editing?.id, themeSources]);

  async function save(e) {
    e.preventDefault();
    const body = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      [type === 'themes' ? 'styles' : 'markup']: code,
    };
    try {
      await api(editing ? `/${type}/${editing.id}` : `/${type}`, {
        method: editing ? 'PUT' : 'POST',
        body,
      });
      setForm(false);
      setCode('');
      setEditing(null);
      setItems(await api(`/${type}`));
      flash('Запазено.');
    } catch (err) {
      flash(err.message);
    }
  }

  function edit(item) {
    setEditing(item);
    setCode(type === 'themes' ? item.styles || '' : item.markup || DEFAULT_PAGE_TEMPLATE);
    if (type === 'themes') {
      try { setThemeSources({ html: DEFAULT_THEME_PREVIEW_HTML, js: DEFAULT_THEME_PREVIEW_JS, ...JSON.parse(localStorage.getItem(`cms-theme-preview-${item.id}`) || '{}') }); } catch { setThemeSources({ html: DEFAULT_THEME_PREVIEW_HTML, js: DEFAULT_THEME_PREVIEW_JS }); }
      setThemeEditorMode('code');
    }
    setEditorMode('visual');
    setForm(true);
  }

  async function duplicate(item) {
    try {
      await api(`/${type}`, { method: 'POST', body: { name: `${item.name} (копие)`, description: item.description || '', [type === 'themes' ? 'styles' : 'markup']: type === 'themes' ? item.styles || '' : item.markup || '' } });
      setItems(await api(`/${type}`));
      flash('Шаблонът е дублиран.');
    } catch (error) { flash(error.message); }
  }

  async function remove(item) {
    if (!confirm(`Да изтрия ли ${type === 'themes' ? 'темата' : 'шаблона'} „${item.name}“?`)) return;
    try {
      await api(`/${type}/${item.id}`, { method: 'DELETE' });
      setItems(await api(`/${type}`));
      flash(type === 'themes' ? 'Темата е изтрита.' : 'Шаблонът е изтрит.');
    } catch (error) { flash(error.message); }
  }

  const themeSitePanel = <section className="theme-site-panel"><h3>Общи елементи на сайта</h3><p>Header, навигацията и footer са общи за всички страници. Тук виждаш настройките, които ще се използват с темата.</p><dl><div><dt>Име в header</dt><dd>{themeSiteConfig?.headerTagline || 'Име и лого от Сайт билдър'}</dd></div><div><dt>Навигация</dt><dd>{themeSiteConfig?.menu?.length ? `${themeSiteConfig.menu.filter(item => !item.parentId).length} основни връзки` : 'Автоматично от публикуваните страници'}</dd></div><div><dt>Footer</dt><dd>{themeSiteConfig?.footerText || 'Описание на сайта от настройките'}</dd></div><div><dt>Цветови режим</dt><dd>{themeSiteConfig?.themeSwitcher === false ? `Само ${previewTheme === 'dark' ? 'тъмната' : 'светлата'} тема` : 'Светла и тъмна тема'}</dd></div></dl><p className="theme-site-note">Промени логото, менюто и текста на header/footer в „Сайт билдър“. Цветовете и шрифтовете се управляват от тази тема.</p></section>;

  return (
    <>
      <Heading
        title={title}
        desc={desc}
        action={
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setCode(type === 'templates' ? DEFAULT_PAGE_TEMPLATE : '');
              if (type === 'themes') { setThemeSources({ html: DEFAULT_THEME_PREVIEW_HTML, js: DEFAULT_THEME_PREVIEW_JS }); setThemeEditorMode('code'); setPreviewTheme('light'); }
              setEditorMode('visual');
              setForm(true);
            }}
          >
            ＋ Ново
          </button>
        }
      />
      <section className="panel">
        {items.length ? (
          items.map((x) => (
            <div className="template-card" key={x.id}>
              <div>
                <h3>
                  {x.name} {x.active ? '· Активна' : ''}
                </h3>
                <p>{x.description || 'Описание не е добавено.'}</p>
              </div>
              <div className="row-actions">
                <button className="btn btn-light btn-small" onClick={() => edit(x)}>
                  {type === 'themes' ? 'Редактирай CSS' : 'Редактирай оформление'}
                </button>
                {type === 'templates' && <button className="btn btn-light btn-small" onClick={() => duplicate(x)}>Дублирай</button>}
                {type === 'templates' && ['owner','admin'].includes(actor?.role) && <button className="btn btn-light btn-small" onClick={() => remove(x)}>Изтрий</button>}
                {type === 'themes' && x.active === 0 && (
                  <button
                    className="btn btn-light btn-small"
                    onClick={async () => {
                      await api(`/themes/${x.id}/activate`, { method: 'PATCH' });
                      setItems(await api('/themes'));
                    }}
                  >
                    Активирай
                  </button>
                )}
                {type === 'themes' && x.active === 1 && actor?.role === 'owner' && <button className="btn btn-light btn-small" onClick={async () => { try { await api(`/themes/${x.id}/deactivate`, { method: 'PATCH' }); setItems(await api('/themes')); flash('Темата е деактивирана.'); } catch (error) { flash(error.message); } }}>Деактивирай</button>}
                {type === 'themes' && ['owner', 'admin'].includes(actor?.role) && <button className="btn btn-light btn-small" onClick={() => remove(x)}>Изтрий</button>}
              </div>
            </div>
          ))
        ) : (
          <Empty
            title={`Още няма ${title.toLowerCase()}`}
            text="Добави име и кратко описание. HTML и CSS се редактират директно във вграденото VS Code IDE."
          />
        )}
      </section>

      {form && (
        <div className="modal-backdrop entity-editor-backdrop">
          <section className="modal code-modal entity-editor-modal">
            <form onSubmit={save}>
              <h2>
                {editing ? 'Редактирай' : 'Нов'} {type === 'themes' ? 'тема' : 'шаблон'}
              </h2>
              <div className="two-col">
                <Field label="Име" name="name" required defaultValue={editing?.name} />
                <Field label="Описание" name="description" defaultValue={editing?.description || ''} />
              </div>
              <div className="field">
                <label>{type === 'themes' ? 'CSS стилове (VS Code IDE)' : 'HTML структура (VS Code IDE)'}</label>
                {type === 'themes' && <div className="theme-studio-tools"><span><i className="fa-solid fa-eye" /> Редактируема HTML/CSS/JS страница и WYSIWYG</span><div className="theme-studio-actions">{themeSiteConfig?.themeSwitcher !== false && <div className="theme-preview-mode" role="group" aria-label="Режим на прегледа"><button type="button" className={previewTheme === 'light' ? 'active' : ''} onClick={() => setPreviewTheme('light')}><i className="fa-solid fa-sun" /> Светла</button><button type="button" className={previewTheme === 'dark' ? 'active' : ''} onClick={() => setPreviewTheme('dark')}><i className="fa-solid fa-moon" /> Тъмна</button></div>}{themeSiteConfig?.themeSwitcher === false && <small className="theme-single-mode">Преглед: само {previewTheme === 'dark' ? 'тъмна' : 'светла'} тема</small>}<button type="button" className="btn btn-light btn-small" onClick={() => setThemeDocsOpen((open) => !open)}><i className="fa-regular fa-circle-question" /> {themeDocsOpen ? 'Скрий документацията' : 'Документация и справочник'}</button></div></div>}
                {type === 'themes' && themeDocsOpen && <ThemeDocs onInsert={(snippet) => setCode((current) => `${current}${current.trim() ? '\n\n' : ''}${snippet}`)} />}
                {type === 'templates' && <p className="sub template-token-help">Шаблонът оформя една страница. Използвай {'{{title}}'}, {'{{summary}}'}, {'{{content}}'}, {'{{siteName}}'} и {'{{logo}}'}. Можеш да го редактираш визуално или с HTML/CSS.</p>}
                {type === 'templates' && <div className="template-editor-modes"><button type="button" className={`btn btn-small ${editorMode === 'visual' ? 'btn-primary' : 'btn-light'}`} onClick={() => setEditorMode('visual')}><i className="fa-solid fa-wand-magic-sparkles" /> Визуално</button><button type="button" className={`btn btn-small ${editorMode === 'code' ? 'btn-primary' : 'btn-light'}`} onClick={() => setEditorMode('code')}><i className="fa-solid fa-code" /> HTML/CSS код</button></div>}
                {type === 'themes' && <div className="template-editor-modes theme-editor-modes"><button type="button" className={`btn btn-small ${themeEditorMode === 'code' ? 'btn-primary' : 'btn-light'}`} onClick={() => setThemeEditorMode('code')}><i className="fa-solid fa-code" /> Код: CSS / HTML / JS</button><button type="button" className={`btn btn-small ${themeEditorMode === 'visual' ? 'btn-primary' : 'btn-light'}`} onClick={() => setThemeEditorMode('visual')}><i className="fa-solid fa-wand-magic-sparkles" /> WYSIWYG</button><small>HTML и JS настройват локалния preview; CSS се записва в темата.</small></div>}
                {type === 'templates' && <div className="template-presets"><span>Готови оформления:</span>{TEMPLATE_PRESETS.map((preset) => <button key={preset.name} type="button" className="btn btn-light btn-small" onClick={(event) => { setCode(preset.markup); const form = event.currentTarget.closest('form'); if (form?.elements.name) form.elements.name.value = preset.name; if (form?.elements.description) form.elements.description.value = preset.description; }}><i className="fa-solid fa-wand-magic-sparkles" /> {preset.name}</button>)}</div>}
                {type === 'templates' && editorMode === 'visual' ? <div className="template-visual-editor"><StudioEditor value={code || DEFAULT_PAGE_TEMPLATE} onChange={setCode} siteTheme="light" /></div> : type === 'themes' && themeEditorMode === 'visual' ? <div className="template-visual-editor"><StudioEditor value={`<style data-cms-style>${code || ''}</style>${themeSources.html || ''}`} onChange={(next) => { const match = next.match(/<style(?:\s+data-cms-style)?[^>]*>([\s\S]*?)<\/style>/i); const html = next.replace(/<style(?:\s+data-cms-style)?[^>]*>[\s\S]*?<\/style>/gi, '').trim(); setCode(match?.[1] || ''); setThemeSources((current) => ({ ...current, html })); }} siteTheme={previewTheme} onSiteThemeChange={setPreviewTheme} fonts={siteFonts.families} sidebarContent={themeSitePanel} pageTabLabel="Сайт" /></div> : <VsCodeIde mode={type === 'themes' ? 'theme' : 'template'} value={code} onChange={setCode} height="calc(100vh - 250px)" fontConfig={siteFonts} siteTheme={previewTheme} onSiteThemeChange={setPreviewTheme} themeSources={themeSources} onThemeSourcesChange={setThemeSources} />}
                <input type="hidden" name={type === 'themes' ? 'styles' : 'markup'} value={code} readOnly />
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setForm(false);
                    setEditing(null);
                  }}
                >
                  Отказ
                </button>
                <button className="btn btn-primary">{editing ? 'Запази' : 'Създай'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function UsersPanel({ flash, actor }) {
  const [users, setUsers] = useState([]);
  const [presence, setPresence] = useState([]);
  const [presenceRoles, setPresenceRoles] = useState({ editor: false, admin: false });
  const [presenceSaving, setPresenceSaving] = useState(false);
  const [form, setForm] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [rightsUser, setRightsUser] = useState(null);
  const [rightsRole, setRightsRole] = useState('editor');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [rightValues, setRightValues] = useState({ actions: {}, restrictPages: false, visiblePageIds: [] });
  const [availablePages, setAvailablePages] = useState([]);
  const rightsList = [['dashboard.view','Табло'],['pages.view','Виждане на страници'],['pages.create','Създаване на страници'],['pages.edit','Редакция на страници'],['pages.rename','Преименуване на страници'],['pages.delete','Изтриване на страници'],['comments.view','Преглед на коментари'],['comments.create','Добавяне на коментари'],['reviews.view','Заявки за одобрение'],['reviews.submit','Изпращане за одобрение'],['reviews.decide','Одобряване и публикуване'],['chat.view','Преглед на чата'],['chat.send','Изпращане в чата'],['chat.create','Създаване на канали/форум'],['media.view','Медийна библиотека'],['media.upload','Качване на файлове'],['media.delete','Изтриване на файлове'],['fonts.view','Преглед на шрифтове'],['fonts.edit','Промяна на шрифтове'],['site-config.view','Преглед на структурата'],['site-config.edit','Промяна на структурата'],['themes.view','Преглед на теми'],['themes.create','Създаване на теми'],['themes.edit','Редакция на теми'],['themes.delete','Изтриване на теми'],['templates.view','Преглед на шаблони'],['templates.create','Създаване на шаблони'],['templates.edit','Редакция на шаблони'],['settings.view','Преглед на настройки'],['settings.edit','Промяна на настройки'],['users.view','Преглед на потребители'],['users.create','Създаване на потребители'],['users.edit','Управление на потребители'],['users.delete','Изтриване на потребители'],['users.permissions','Управление на права'],['teams.view','Преглед на екипи'],['teams.create','Създаване на екипи'],['teams.edit','Редакция на екипи'],['teams.delete','Изтриване на екипи'],['sections.view','Преглед на секции'],['sections.create','Създаване на секции'],['sections.edit','Редакция на секции'],['sections.rename','Преименуване на секции'],['sections.delete','Изтриване на секции'],['sections.move-pages','Преместване на страници между секции']];

  useEffect(() => {
    api('/users').then(setUsers).catch((e) => flash(e.message));
  }, []);

  useEffect(() => {
    let active = true;
    const refresh = () => api('/presence').then((items) => { if (active) setPresence(items); }).catch(() => {});
    if (actor.role === 'owner') api('/presence/settings').then((value) => { if (active) setPresenceRoles(value); }).catch(() => {});
    if (actor.role === 'owner' || actor.permissions?.actions?.['users.presence'] !== false) {
      refresh(); const timer = setInterval(refresh, 15000);
      return () => { active = false; clearInterval(timer); };
    }
    return () => { active = false; };
  }, [actor]);

  async function savePresenceRoles(next) {
    setPresenceRoles(next); setPresenceSaving(true);
    try { setPresenceRoles(await api('/presence/settings', { method: 'PUT', body: next })); flash('Правото за преглед на присъствието е запазено.'); }
    catch (error) { flash(error.message); }
    finally { setPresenceSaving(false); }
  }

  async function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    const secondaryApp = initializeApp(firebaseApp.options, `cms-provision-${crypto.randomUUID()}`);
    const provisionAuth = getAuth(secondaryApp);
    let newlyCreatedAuthUser = null;
    try {
      try {
        const credential = await createUserWithEmailAndPassword(provisionAuth, body.email, `${crypto.randomUUID()}Aa1!`);
        newlyCreatedAuthUser = credential.user;
      } catch (authError) {
        if (authError.code !== 'auth/email-already-in-use') throw authError;
      }
      try { await api('/users', { method: 'POST', body }); }
      catch (cmsError) { if (newlyCreatedAuthUser) await deleteUser(newlyCreatedAuthUser).catch(() => {}); throw cmsError; }
      setForm(false);
      api('/users').then(setUsers).catch((refreshError) => flash(refreshError.message));
      try { await sendPasswordResetEmail(firebaseAuth, body.email); flash('Създадохме профила във Firebase и CMS. Изпратихме имейл за задаване на парола.'); }
      catch (mailError) { flash(`Профилът е създаден, но имейлът не беше изпратен: ${mailError.message}`); }
    } catch (err) {
      flash(err.message);
    } finally {
      await signOut(provisionAuth).catch(() => {});
      await deleteApp(secondaryApp).catch(() => {});
    }
  }

  async function toggle(u) {
    try {
      await api(`/users/${u.id}`, { method: 'PATCH', body: { active: !u.active } });
      setUsers(await api('/users'));
    } catch (err) {
      flash(err.message);
    }
  }

  async function saveUserName(event) {
    event.preventDefault();
    const name = editingName.trim();
    if (!editingUser || !name) return;
    try {
      await api(`/users/${editingUser.id}`, { method: 'PUT', body: { name } });
      setUsers(await api('/users'));
      setEditingUser(null);
      flash('Името на потребителя е променено.');
    } catch (error) { flash(error.message); }
  }

  async function resetPassword(u) {
    try { await sendPasswordResetEmail(firebaseAuth, u.email); flash(`Изпратихме линк за смяна на паролата до ${u.email}.`); }
    catch (err) { flash(`Профилът в CMS е запазен, но имейлът не беше изпратен: ${err.message}`); }
  }
  async function manageRights(u) {
    try {
      const [result, pages] = await Promise.all([api(`/users/${u.id}/permissions`), api('/pages')]);
      setRightValues({ actions: result.permissions.actions || {}, restrictPages: !!result.permissions.restrictPages, visiblePageIds: result.permissions.visiblePageIds || [] });
      setRightsRole(result.role || u.role);
      setAvailablePages(pages); setRightsUser(u);
    } catch (err) { flash(err.message); }
  }
  async function saveRights(e) {
    e.preventDefault();
    try { await api(`/users/${rightsUser.id}/permissions`, { method: 'PUT', body: { ...rightValues, role: rightsRole } }); setUsers(await api('/users')); setRightsUser(null); flash('Ролята и правата са запазени.'); }
    catch (err) { flash(err.message); }
  }
  const manageableUsers = users.filter((u) => u.role !== 'owner' && (actor.role === 'owner' || u.role === 'editor'));
  function toggleSelectedUser(id) {
    setSelectedUserIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }
  async function openBulkEditor() {
    try {
      setAvailablePages(await api('/pages'));
      setRightsRole('editor');
      setRightValues({ actions: {}, restrictPages: false, visiblePageIds: [] });
      setBulkOpen(true);
    } catch (error) { flash(error.message); }
  }
  async function saveBulkRights(event) {
    event.preventDefault();
    try {
      const { actions, restrictPages, visiblePageIds } = rightValues;
      await api('/users/bulk-permissions', { method: 'POST', body: { userIds: selectedUserIds, role: rightsRole, permissions: { actions, restrictPages, visiblePageIds } } });
      setUsers(await api('/users'));
      setSelectedUserIds([]);
      setBulkOpen(false);
      flash(`Ролята и правата са зададени за ${selectedUserIds.length} потребители.`);
    } catch (error) { flash(error.message); }
  }
  async function removeUser(u) {
    if (!confirm(`Да изтрия ли профила на ${u.name}? Това ще премахне CMS достъпа и свързаната му история.`)) return;
    try { await api(`/users/${u.id}`, { method: 'DELETE' }); setUsers(await api('/users')); flash('Потребителят е изтрит от CMS.'); }
    catch (err) { flash(err.message); }
  }

  return (
    <>
      <Heading
        title="Потребители"
        desc="Управлявай ролите и достъпа."
        action={
          <button className="btn btn-primary" onClick={() => setForm(true)}>
            ＋ Нов потребител
          </button>
        }
      />
      {actor.role === 'owner' && <section className="panel presence-settings"><h3>Видимост на присъствието</h3><p className="sub">Собственикът вижда екипа винаги. Разреши на роли да виждат кой е онлайн и върху коя секция работи.</p><div className="presence-role-options">{[['editor','Редактори'],['admin','Администратори']].map(([role,label]) => <label className="team-choice" key={role}><input type="checkbox" checked={!!presenceRoles[role]} disabled={presenceSaving} onChange={(event) => savePresenceRoles({ ...presenceRoles, [role]: event.target.checked })} />{label}</label>)}</div></section>}
      {(actor.role === 'owner' || actor.permissions?.actions?.['users.presence'] !== false) && <section className="panel presence-panel"><div className="presence-heading"><h3>Екипът онлайн</h3><span>{presence.length} онлайн</span></div>{presence.length ? <div className="presence-list">{presence.map((person) => <div className="presence-person" key={person.id}><span className="presence-dot" /><strong>{person.name}</strong><span className="role-chip">{roles[person.role]}</span><small>{person.activity}</small></div>)}</div> : <p className="sub">Няма активни потребители в момента.</p>}</section>}
      {manageableUsers.length > 0 && <div className="user-bulk-toolbar"><label><input type="checkbox" checked={manageableUsers.length > 0 && manageableUsers.every((u) => selectedUserIds.includes(u.id))} onChange={(event) => setSelectedUserIds(event.target.checked ? manageableUsers.map((u) => u.id) : [])} />Избери всички достъпни профили</label><span>{selectedUserIds.length ? `Избрани: ${selectedUserIds.length}` : 'Маркирай няколко профила, за да зададеш роля и права наведнъж.'}</span>{selectedUserIds.length > 0 && <button className="btn btn-primary btn-small" onClick={openBulkEditor}>Роля и права за избраните</button>}</div>}
      <section className="panel">
        {users.map((u) => (
          <div className="template-card" key={u.id}>
            {u.role !== 'owner' && (actor.role === 'owner' || u.role === 'editor') && <label className="user-select-check" title={`Избери ${u.name}`}><input type="checkbox" checked={selectedUserIds.includes(u.id)} onChange={() => toggleSelectedUser(u.id)} /></label>}
            <div>
              <h3>{u.name}</h3>
              <p>
                {u.email} · {roles[u.role]} · {u.active ? 'Активен' : 'Деактивиран'}
              </p>
            </div>
            {u.role !== 'owner' && (actor.role === 'owner' || u.role === 'editor') && <div className="row-actions">
              <button className="btn btn-light btn-small" onClick={() => { setEditingUser(u); setEditingName(u.name); }}><i className="fa-solid fa-pen" /> Име</button>
              <button className="btn btn-light btn-small" onClick={() => manageRights(u)}>Роля и права</button>
              <button className="btn btn-light btn-small" onClick={() => resetPassword(u)}>Смени парола</button>
              <button className="btn btn-light btn-small" onClick={() => toggle(u)}>{u.active ? 'Деактивирай' : 'Активирай'}</button>
              <button className="btn btn-light btn-small" onClick={() => removeUser(u)}>Изтрий</button>
            </div>}
          </div>
        ))}
      </section>
      {editingUser && <div className="modal-backdrop"><section className="modal"><form onSubmit={saveUserName}><h2>Промени име</h2><p className="sub">Промяната важи за „{editingUser.email}“ в CMS.</p><Field label="Име" value={editingName} onChange={(event) => setEditingName(event.target.value)} required maxLength={100} /><div className="modal-actions"><button type="button" className="btn btn-light" onClick={() => setEditingUser(null)}>Отказ</button><button className="btn btn-primary">Запази</button></div></form></section></div>}
      {form && (
        <div className="modal-backdrop">
          <section className="modal">
            <form onSubmit={save}>
              <h2>Добави редактор</h2>
              <p className="sub">Панелът ще създаде акаунта във Firebase Authentication и CMS, след което ще изпрати линк, с който потребителят сам ще зададе паролата си.</p>
              <Field label="Име" name="name" required />
              <Field label="Имейл" name="email" type="email" required />
              <div className="field">
                <label>Роля</label>
                <select name="role">
                  <option value="editor">Редактор</option>
                  {actor.role === 'owner' && <option value="admin">Администратор</option>}
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-light" onClick={() => setForm(false)}>
                  Отказ
                </button>
                <button className="btn btn-primary">Добави роля</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {rightsUser && <div className="modal-backdrop"><section className="modal code-modal"><form onSubmit={saveRights}>
        <h2>Профил: {rightsUser.name}</h2><div className="field"><label>Роля</label><select value={rightsRole} onChange={(event) => setRightsRole(event.target.value)}><option value="editor">Редактор</option>{actor.role === 'owner' && <option value="admin">Администратор</option>}</select></div><p className="sub">Ролята задава основния профил, а отметките по-долу настройват индивидуалните права на този потребител.</p>
        <div className="rights-grid">{rightsList.map(([key,label]) => <label className="team-choice" key={key}><input type="checkbox" checked={rightValues.actions[key] !== false} onChange={(e) => setRightValues((v) => ({ ...v, actions: { ...v.actions, [key]: e.target.checked } }))} />{label}</label>)}</div>
        <label className="team-choice"><input type="checkbox" checked={rightValues.actions['templates.delete'] !== false} onChange={(e) => setRightValues((v) => ({ ...v, actions: { ...v.actions, 'templates.delete': e.target.checked } }))} />Изтриване на шаблони</label>
        <div className="field"><label className="team-choice"><input type="checkbox" checked={rightValues.restrictPages} onChange={(e) => setRightValues((v) => ({ ...v, restrictPages: e.target.checked }))} />Ограничи до избрани страници</label></div>
        {rightValues.restrictPages && <div className="team-choice-list">{availablePages.map((page) => <label className="team-choice" key={page.id}><input type="checkbox" checked={rightValues.visiblePageIds.includes(page.id)} onChange={(e) => setRightValues((v) => ({ ...v, visiblePageIds: e.target.checked ? [...v.visiblePageIds, page.id] : v.visiblePageIds.filter((id) => id !== page.id) }))} />{page.title}</label>)}</div>}
        <div className="modal-actions"><button type="button" className="btn btn-light" onClick={() => setRightsUser(null)}>Отказ</button><button className="btn btn-primary">Запази правата</button></div>
      </form></section></div>}
      {bulkOpen && <div className="modal-backdrop"><section className="modal code-modal"><form onSubmit={saveBulkRights}><h2>Профил за {selectedUserIds.length} потребители</h2><p className="sub">Една роля и един набор от права ще се приложат към всички маркирани профили.</p><div className="field"><label>Роля</label><select value={rightsRole} onChange={(event) => setRightsRole(event.target.value)}><option value="editor">Редактор</option>{actor.role === 'owner' && <option value="admin">Администратор</option>}</select></div><div className="rights-grid">{rightsList.map(([key,label]) => <label className="team-choice" key={key}><input type="checkbox" checked={rightValues.actions[key] !== false} onChange={(event) => setRightValues((value) => ({ ...value, actions: { ...value.actions, [key]: event.target.checked } }))} />{label}</label>)}</div><div className="field"><label className="team-choice"><input type="checkbox" checked={rightValues.restrictPages} onChange={(event) => setRightValues((value) => ({ ...value, restrictPages: event.target.checked }))} />Ограничи до избрани страници</label></div>{rightValues.restrictPages && <div className="team-choice-list">{availablePages.map((page) => <label className="team-choice" key={page.id}><input type="checkbox" checked={rightValues.visiblePageIds.includes(page.id)} onChange={(event) => setRightValues((value) => ({ ...value, visiblePageIds: event.target.checked ? [...value.visiblePageIds, page.id] : value.visiblePageIds.filter((id) => id !== page.id) }))} />{page.title}</label>)}</div>}<div className="modal-actions"><button type="button" className="btn btn-light" onClick={() => setBulkOpen(false)}>Отказ</button><button className="btn btn-primary">Приложи към {selectedUserIds.length}</button></div></form></section></div>}
    </>
  );
}

function PresenceOnlyPanel() {
  const [people, setPeople] = useState([]);
  useEffect(() => {
    let active = true;
    const refresh = () => api('/presence').then((items) => { if (active) setPeople(items); }).catch(() => {});
    refresh(); const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return <><Heading title="Потребители онлайн" desc="Кой е активен и върху какво работи." /><section className="panel presence-panel"><div className="presence-heading"><h3>Екипът онлайн</h3><span>{people.length} онлайн</span></div>{people.length ? <div className="presence-list">{people.map((person) => <div className="presence-person" key={person.id}><span className="presence-dot" /><strong>{person.name}</strong><span className="role-chip">{roles[person.role]}</span><small>{person.activity}</small></div>)}</div> : <p className="sub">Няма активни потребители в момента.</p>}</section></>;
}

function ChatPanel({ flash, user }) {
  const [data, setData] = useState({ conversations: [], users: [] });
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [threads, setThreads] = useState([]);
  const [threadId, setThreadId] = useState(null);
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dialog, setDialog] = useState('');
  const [conversationName, setConversationName] = useState('');
  const [peerId, setPeerId] = useState('');
  const [threadTitle, setThreadTitle] = useState('');
  const [threadBody, setThreadBody] = useState('');
  const [threadComposer, setThreadComposer] = useState(false);
  const [accessSettings, setAccessSettings] = useState(null);
  const [accessSaving, setAccessSaving] = useState(false);
  const [onlinePeople, setOnlinePeople] = useState([]);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [notifications, setNotifications] = useState(() => localStorage.getItem(`cms-chat-notifications:${user.id}`) === 'on');
  const lastMessages = useRef(new Map());
  const conversation = data.conversations.find((item) => item.id === activeId) || null;
  const canSend = !conversation || conversation.can_send !== 0;
  const canManageConversations = user.role === 'owner' || (user.role === 'admin' && user.permissions?.actions?.['chat.create'] !== false);

  useEffect(() => {
    let active = true;
    const refresh = async (notify = false) => {
      try {
        const next = await api('/chat/conversations');
        if (!active) return;
        const prior = lastMessages.current;
        if (notify && notifications && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          for (const item of next.conversations) {
            const oldId = prior.get(item.id);
            if (prior.has(item.id) && item.last_message_id && oldId !== item.last_message_id && item.last_author_id !== user.id) {
              const notice = new Notification(item.displayName || item.name, { body: item.last_message || 'Ново съобщение', icon: '../site/favicon.svg', tag: `cms-chat-${item.id}` });
              notice.onclick = () => { window.focus(); setActiveId(item.id); };
            }
          }
        }
        lastMessages.current = new Map(next.conversations.map((item) => [item.id, item.last_message_id || null]));
        setData(next);
        setActiveId((current) => current && next.conversations.some((item) => item.id === current) ? current : (next.conversations[0]?.id || null));
      } catch (error) { if (active) flash(error.message); }
    };
    refresh(false);
    const timer = setInterval(() => refresh(true), 5000);
    return () => { active = false; clearInterval(timer); };
  }, [notifications, user.id]);

  useEffect(() => {
    setThreadId(null);
    setThreadComposer(false);
    if (conversation?.type === 'forum') api(`/chat/conversations/${conversation.id}/threads`).then(setThreads).catch((error) => flash(error.message));
    else setThreads([]);
  }, [activeId]);

  useEffect(() => {
    let active = true;
    if (!conversation || (conversation.type === 'forum' && !threadId)) { setMessages([]); return () => { active = false; }; }
    const refresh = () => api(`/chat/messages?conversationId=${conversation.id}${threadId ? `&threadId=${threadId}` : ''}`).then((next) => { if (active) setMessages(next); }).catch((error) => { if (active) flash(error.message); });
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => { active = false; clearInterval(timer); };
  }, [activeId, threadId]);

  useEffect(() => {
    let active = true;
    const refresh = () => api('/presence').then((people) => { if (active) setOnlinePeople(people); }).catch(() => { if (active) setOnlinePeople([]); });
    refresh(); const timer = setInterval(refresh, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [activeId]);

  async function createConversation(event) {
    event.preventDefault();
    try {
      const created = dialog === 'dm'
        ? await api('/chat/conversations', { method: 'POST', body: { type: 'dm', userId: Number(peerId) } })
        : await api('/chat/conversations', { method: 'POST', body: { type: dialog, name: conversationName } });
      const next = await api('/chat/conversations');
      setData(next); setActiveId(created.id); setDialog(''); setConversationName(''); setPeerId('');
    } catch (error) { flash(error.message); }
  }

  async function uploadFiles(event) {
    const input = event.currentTarget;
    const files = [...(input.files || [])];
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, 5 - attachments.length)) {
        const form = new FormData(); form.append('file', file);
        uploaded.push(await api('/media', { method: 'POST', body: form }));
      }
      setAttachments((current) => [...current, ...uploaded]);
      if (files.length > uploaded.length) flash('Към едно съобщение можеш да добавиш до 5 файла.');
    } catch (error) { flash(error.message); }
    finally { setUploading(false); input.value = ''; }
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!conversation || (!body.trim() && !attachments.length)) return;
    try {
      await api('/chat/messages', { method: 'POST', body: { conversationId: conversation.id, threadId, body: body.trim(), attachments: attachments.map((file) => file.id) } });
      setBody(''); setAttachments([]);
      const next = await api(`/chat/messages?conversationId=${conversation.id}${threadId ? `&threadId=${threadId}` : ''}`); setMessages(next);
    } catch (error) { flash(error.message); }
  }

  async function createThread(event) {
    event.preventDefault();
    if (!conversation) return;
    try {
      const thread = await api(`/chat/conversations/${conversation.id}/threads`, { method: 'POST', body: { title: threadTitle, body: threadBody } });
      setThreadTitle(''); setThreadBody(''); setThreadComposer(false); setThreads(await api(`/chat/conversations/${conversation.id}/threads`)); setThreadId(thread.id);
    } catch (error) { flash(error.message); }
  }

  async function toggleNotifications() {
    if (typeof Notification === 'undefined') { flash('Този браузър не поддържа известия.'); return; }
    const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
    const enabled = permission === 'granted'; setNotifications(enabled); localStorage.setItem(`cms-chat-notifications:${user.id}`, enabled ? 'on' : 'off');
    flash(enabled ? 'Известията в браузъра са включени.' : 'Браузърът не разреши известията.');
  }

  async function openAccessSettings() {
    if (!conversation || conversation.type === 'dm') return;
    try { setAccessSettings({ ...(await api(`/chat/conversations/${conversation.id}/access`)), conversationId: conversation.id }); }
    catch (error) { flash(error.message); }
  }

  function updateAccessRule(subjectType, subjectId, field, checked) {
    setAccessSettings((current) => {
      if (!current) return current;
      const key = `${subjectType}:${subjectId}`;
      const rules = new Map(current.rules.map((rule) => [`${rule.subject_type}:${rule.subject_id}`, { ...rule }]));
      const rule = rules.get(key) || { subject_type: subjectType, subject_id: subjectId, can_view: 0, can_send: 0 };
      if (field === 'access') {
        if (!checked) rules.delete(key);
        else rules.set(key, { ...rule, can_view: 1, can_send: 1 });
      } else if (field === 'can_send') rules.set(key, { ...rule, can_view: 1, can_send: checked ? 1 : 0 });
      else if (field === 'can_view') {
        if (!checked) rules.delete(key);
        else rules.set(key, { ...rule, can_view: 1 });
      }
      return { ...current, rules: [...rules.values()] };
    });
  }

  async function saveAccessSettings(event) {
    event.preventDefault();
    if (!accessSettings || accessSaving) return;
    try {
      setAccessSaving(true);
      await api(`/chat/conversations/${accessSettings.conversationId}/access`, { method: 'PUT', body: { mode: accessSettings.mode, rules: accessSettings.rules.map((rule) => ({ subjectType: rule.subject_type, subjectId: rule.subject_id, canView: Boolean(rule.can_view), canSend: Boolean(rule.can_send) })) } });
      const next = await api('/chat/conversations'); setData(next); setAccessSettings(null); flash('Достъпът до канала е обновен.');
    } catch (error) { flash(error.message); }
    finally { setAccessSaving(false); }
  }

  async function deleteConversation() {
    if (!conversation || user.role !== 'owner') return;
    if (!confirm(`Да изтрия ли „${conversation.displayName || conversation.name}“ и всички съобщения и теми в него?`)) return;
    try {
      await api(`/chat/conversations/${conversation.id}`, { method:'DELETE' });
      const next = await api('/chat/conversations');
      setData(next); setActiveId(next.conversations[0]?.id || null); setDetailsOpen(false); setFullscreen(false);
      flash('Разговорът и съдържанието му са изтрити.');
    } catch (error) { flash(error.message); }
  }

  return <section className={`conversation-panel ${fullscreen ? 'is-fullscreen' : ''}`}>
    <aside className="conversation-sidebar">
      <header><strong>Разговори</strong><div><button className="icon-button" type="button" title="Нов личен чат" onClick={() => setDialog('dm')}><i className="fa-solid fa-user-plus" /></button>{canManageConversations && <button className="icon-button" type="button" title="Нов канал или форум" onClick={() => setDialog('channel')}><i className="fa-solid fa-plus" /></button>}</div></header>
      <div className="conversation-nav-list">
        {data.conversations.map((item) => <button key={item.id} className={item.id === activeId ? 'active' : ''} onClick={() => setActiveId(item.id)}><i className={`fa-solid ${item.type === 'forum' ? 'fa-comments' : item.type === 'dm' ? 'fa-user' : 'fa-hashtag'}`} /><span>{item.displayName || item.name}</span>{item.type === 'dm' && onlinePeople.some((person) => person.id === item.peerId) && <i className="chat-online-dot" title="Активен" />}{item.last_author_id && item.last_author_id !== user.id && lastMessages.current.get(item.id) !== item.last_message_id && <i className="conversation-unread" />}</button>)}
      </div>
      <button className={`conversation-notifications ${notifications ? 'enabled' : ''}`} onClick={toggleNotifications}><i className={`fa-solid ${notifications ? 'fa-bell' : 'fa-bell-slash'}`} />{notifications ? 'Известията са включени' : 'Включи известията'}</button>
    </aside>
    <div className="conversation-main">
      {conversation ? <>
        <header className="conversation-header"><div><h2>{threadId ? threads.find((thread) => thread.id === threadId)?.title : (conversation.displayName || conversation.name)}</h2><small>{threadId ? `Тема във форум · ${conversation.displayName}` : conversation.type === 'forum' ? 'Форум · избери тема или започни нова' : conversation.type === 'dm' ? 'Личен чат' : 'Канал'}{conversation.type !== 'dm' ? ` · ${conversation.access_mode === 'restricted' ? 'ограничен достъп' : 'достъп за всички'}` : ''}</small></div><div className="conversation-header-actions">
          {conversation.id === 1 && <button type="button" className="icon-button" title={fullscreen ? 'Изход от цял екран' : 'На цял екран'} onClick={() => setFullscreen((value) => !value)}><i className={`fa-solid ${fullscreen ? 'fa-compress' : 'fa-expand'}`} /></button>}
          {conversation.type !== 'dm' && <button type="button" className={`icon-button ${detailsOpen ? 'active' : ''}`} title="Детайли и активни потребители" onClick={() => setDetailsOpen((value) => !value)}><i className="fa-solid fa-bars" /></button>}
          {user.role === 'owner' && <button type="button" className="icon-button danger" title="Изтрий разговора" onClick={deleteConversation}><i className="fa-regular fa-trash-can" /></button>}
          {conversation.type !== 'dm' && canManageConversations && <button type="button" className="btn btn-light btn-small" onClick={openAccessSettings}><i className="fa-solid fa-lock" /> Достъп</button>}
          {conversation.type === 'forum' && threadId && <button className="btn btn-light btn-small" onClick={() => setThreadId(null)}>← Всички теми</button>}
          {conversation.type === 'forum' && !threadId && canSend && <button className="btn btn-primary btn-small" onClick={() => setThreadComposer((open) => !open)}>＋ Нова тема</button>}
        </div></header>
        {conversation.type === 'forum' && !threadId ? <div className="forum-content">
          {threadComposer && <form className="forum-compose" onSubmit={createThread}><input value={threadTitle} onChange={(event) => setThreadTitle(event.target.value)} placeholder="Заглавие на темата" maxLength={160} required /><textarea value={threadBody} onChange={(event) => setThreadBody(event.target.value)} placeholder="Започни разговора…" maxLength={3000} required /><button className="btn btn-primary btn-small">Публикувай тема</button></form>}
          {threads.length ? threads.map((thread) => <button className="forum-thread-card" key={thread.id} onClick={() => setThreadId(thread.id)}><span><strong>{thread.title}</strong><small>{thread.author} · {day(thread.created_at)}</small><p>{thread.body}</p></span><b>{thread.reply_count} отг.</b></button>) : <Empty title="Форумът е празен" text="Започни първата тема за дискусия." />}
        </div> : <>
          <div className="conversation-messages" aria-live="polite">{threadId && threads.find((thread) => thread.id === threadId) && <article className="conversation-message forum-opening-post"><div className="avatar">{initials(threads.find((thread) => thread.id === threadId).author)}</div><div className="conversation-message-body"><header><strong>{threads.find((thread) => thread.id === threadId).author}</strong><small>{day(threads.find((thread) => thread.id === threadId).created_at)} · начал/а темата</small></header><p>{threads.find((thread) => thread.id === threadId).body}</p></div></article>}{messages.map((message) => <article className={`conversation-message ${message.user_id === user.id ? 'mine' : ''}`} key={message.id}><div className="avatar">{initials(message.author)}</div><div className="conversation-message-body"><header><strong>{message.author}{onlinePeople.some((person) => person.id === message.user_id) && <i className="chat-online-dot" title="Активен" />}</strong><small>{day(message.created_at)}</small></header>{message.body && <p>{message.body}</p>}{message.attachments?.length > 0 && <div className="chat-attachments">{message.attachments.map((file) => <a key={file.id} href={file.url} target="_blank" rel="noreferrer"><i className="fa-solid fa-paperclip" />{file.name}</a>)}</div>}</div></article>)}</div>
          {canSend ? <form className="conversation-compose" onSubmit={sendMessage}><div className="chat-staged-files">{attachments.map((file) => <span key={file.id}><i className="fa-solid fa-paperclip" />{file.name}<button type="button" aria-label={`Премахни ${file.name}`} onClick={() => setAttachments((current) => current.filter((entry) => entry.id !== file.id))}>×</button></span>)}</div><div className="conversation-compose-row"><label className={`chat-upload-btn ${uploading ? 'disabled' : ''}`} title="Прикачи файл"><i className={`fa-solid ${uploading ? 'fa-spinner fa-spin' : 'fa-paperclip'}`} /><input type="file" multiple hidden disabled={uploading || attachments.length >= 5} onChange={uploadFiles} /></label><textarea value={body} onChange={(event) => setBody(event.target.value)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Напиши съобщение… · Ctrl+Enter за изпращане" maxLength={3000} rows={2} /><button className="btn btn-primary" disabled={uploading || (!body.trim() && !attachments.length)}>Изпрати</button></div></form> : <p className="conversation-readonly-note">Имаш достъп за преглед, но нямаш право да изпращаш съобщения.</p>}
        </>}
      </> : <Empty title="Няма разговори" text="Създай личен чат или помоли собственик/администратор да добави канал." />}
    </div>
    {detailsOpen && conversation && conversation.type !== 'dm' && <aside className="conversation-details"><header><div><h3>Детайли</h3><small>{conversation.displayName || conversation.name}</small></div><button className="icon-button" type="button" aria-label="Затвори менюто" onClick={() => setDetailsOpen(false)}><i className="fa-solid fa-xmark" /></button></header><div className="conversation-details-content"><h4>Активни потребители <span>{onlinePeople.length}</span></h4>{onlinePeople.length ? onlinePeople.map((person) => <div className="conversation-person" key={person.id}><span className="presence-dot" /><strong>{person.name}</strong><small>{person.activity}</small></div>) : <p className="sub">Няма активни потребители.</p>}{conversation.access_mode === 'restricted' && <p className="conversation-details-note"><i className="fa-solid fa-lock" /> Разговорът е с ограничен достъп.</p>}{user.role === 'owner' && <button type="button" className="btn btn-light conversation-delete-action" onClick={deleteConversation}><i className="fa-regular fa-trash-can" /> Изтрий разговора</button>}</div></aside>}
    {dialog && <div className="modal-backdrop"><section className="modal"><form onSubmit={createConversation}><h2>{dialog === 'dm' ? 'Нов личен чат' : dialog === 'forum' ? 'Нов форум' : 'Нов канал'}</h2>{dialog === 'dm' ? <div className="field"><label>Потребител</label><select value={peerId} onChange={(event) => setPeerId(event.target.value)} required><option value="">Избери потребител</option>{data.users.map((person) => <option value={person.id} key={person.id}>{person.name} · {person.email}</option>)}</select></div> : <><div className="field"><label>Тип</label><select value={dialog} onChange={(event) => setDialog(event.target.value)}><option value="channel">Канал за разговори</option><option value="forum">Форум с теми</option></select></div><div className="field"><label>Име</label><input value={conversationName} onChange={(event) => setConversationName(event.target.value)} maxLength={100} required placeholder={dialog === 'forum' ? 'Например: Идеи за дискусия' : 'Например: редакторски екип'} /></div></>}<div className="modal-actions"><button type="button" className="btn btn-light" onClick={() => setDialog('')}>Отказ</button><button className="btn btn-primary">Създай</button></div></form></section></div>}
    {accessSettings && <div className="modal-backdrop"><section className="modal conversation-access-modal"><form onSubmit={saveAccessSettings}><h2>Достъп: {data.conversations.find((item) => item.id === accessSettings.conversationId)?.name}</h2><p className="sub">Избери дали каналът е видим за всички или само за конкретни екипи и потребители. Собственикът и администраторът запазват достъп за управление.</p><div className="field"><label>Кой има достъп?</label><select value={accessSettings.mode} onChange={(event) => setAccessSettings((current) => ({ ...current, mode: event.target.value }))}><option value="all">Всички активни потребители</option><option value="restricted">Само избрани екипи и потребители</option></select></div><div className="conversation-access-list"><div className="conversation-access-heading"><span>Екипи</span><small>Отбележи преглед и изпращане за всеки екип</small></div>{accessSettings.teams.map((team) => { const rule = accessSettings.rules.find((item) => item.subject_type === 'team' && item.subject_id === team.id); return <div className="conversation-access-row" key={`team-${team.id}`}><strong><i className="fa-solid fa-people-group" />{team.name}</strong><label><input type="checkbox" checked={Boolean(rule?.can_view)} disabled={accessSettings.mode === 'all'} onChange={(event) => updateAccessRule('team', team.id, 'can_view', event.target.checked)} />Преглед</label><label><input type="checkbox" checked={Boolean(rule?.can_send)} disabled={accessSettings.mode === 'all' || !rule?.can_view} onChange={(event) => updateAccessRule('team', team.id, 'can_send', event.target.checked)} />Изпращане</label></div>; })}<div className="conversation-access-heading"><span>Потребители</span><small>Индивидуалните права се добавят към достъпа от екипите</small></div>{accessSettings.users.map((person) => { const rule = accessSettings.rules.find((item) => item.subject_type === 'user' && item.subject_id === person.id); return <div className="conversation-access-row" key={`user-${person.id}`}><strong><i className="fa-solid fa-user" />{person.name}<small>{person.email}</small></strong><label><input type="checkbox" checked={Boolean(rule?.can_view)} disabled={accessSettings.mode === 'all'} onChange={(event) => updateAccessRule('user', person.id, 'can_view', event.target.checked)} />Преглед</label><label><input type="checkbox" checked={Boolean(rule?.can_send)} disabled={accessSettings.mode === 'all' || !rule?.can_view} onChange={(event) => updateAccessRule('user', person.id, 'can_send', event.target.checked)} />Изпращане</label></div>; })}</div><div className="modal-actions"><button type="button" className="btn btn-light" disabled={accessSaving} onClick={() => setAccessSettings(null)}>Отказ</button><button className="btn btn-primary" disabled={accessSaving}>{accessSaving ? 'Запазване…' : 'Запази достъпа'}</button></div></form></section></div>}
  </section>;
}

function SectionsPanel({ flash, actor }) {
  const [data, setData] = useState({ sections: [], pages: [] });
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [movingPage, setMovingPage] = useState(null);
  const isOwner = actor.role === 'owner';
  const canCreate = isOwner || (actor.role === 'admin' && actor.permissions?.actions?.['sections.create'] !== false);
  const canDelete = isOwner || (actor.role === 'admin' && actor.permissions?.actions?.['sections.delete'] !== false);
  const canMove = isOwner || (actor.role === 'admin' && actor.permissions?.actions?.['sections.move-pages'] !== false);
  const canRename = isOwner || actor.permissions?.actions?.['sections.rename'] !== false;
  const canEditDescription = isOwner || (actor.role === 'admin' && actor.permissions?.actions?.['sections.edit'] !== false);
  const refresh = () => api('/sections').then(setData).catch((error) => flash(error.message)).finally(() => setLoading(false));
  useEffect(() => { refresh(); }, []);

  function open(section = null) {
    setEditing(section);
    setName(section?.name || '');
    setDescription(section?.description || '');
    setDialogOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    if (saving) return;
    try {
      setSaving(true);
      await api(editing ? `/sections/${editing.id}` : '/sections', { method: editing ? 'PUT' : 'POST', body: { name, description } });
      setDialogOpen(false);
      setEditing(null);
      await refresh();
      flash(editing ? 'Секцията е запазена.' : 'Секцията е създадена.');
    } catch (error) { flash(error.message); }
    finally { setSaving(false); }
  }

  async function movePage(page, value) {
    const sectionId = value ? Number(value) : null;
    try {
      setMovingPage(page.id);
      await api(`/pages/${page.id}/section`, { method: 'PATCH', body: { sectionId } });
      await refresh();
      flash(`„${page.title}“ е преместена.`);
    } catch (error) { flash(error.message); }
    finally { setMovingPage(null); }
  }

  async function remove(section) {
    if (!confirm(`Да изтрия ли секцията „${section.name}“? Страниците ще останат и ще се преместят в „Без секция“.`)) return;
    try { await api(`/sections/${section.id}`, { method: 'DELETE' }); await refresh(); flash('Секцията е изтрита.'); }
    catch (error) { flash(error.message); }
  }

  const sectionCard = (section, sectionId) => {
    const sectionPages = data.pages.filter((page) => (page.section_id || null) === sectionId);
    return <article className="section-manager-card" key={section?.id || 'unassigned'}>
      <header><div><h3>{section?.name || 'Без секция'}</h3><p>{section?.description || (section ? 'Описание не е добавено.' : 'Страници, които още не са подредени в секция.')}</p></div>
        {section && <div className="row-actions">{canRename && <button className="btn btn-light btn-small" onClick={() => open(section)}>Преименувай / редактирай</button>}{canDelete && <button className="btn btn-light btn-small" onClick={() => remove(section)}>Изтрий</button>}</div>}
      </header>
      <div className="section-page-list">{sectionPages.length ? sectionPages.map((page) => <div className="section-page-row" key={page.id}>
        <span><strong>{page.title}</strong><small>/{page.slug} · {page.status === 'published' ? 'Публикувана' : 'Чернова'}</small></span>
        {canMove && <label>Секция<select aria-label={`Секция за ${page.title}`} value={page.section_id || ''} disabled={movingPage === page.id} onChange={(event) => movePage(page, event.target.value)}><option value="">Без секция</option>{data.sections.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>}
      </div>) : <p className="section-no-pages">Няма страници в тази секция.</p>}</div>
    </article>;
  };

  return <>
    <Heading title="Секции" desc="Подреждай страниците в секции. Собственикът и администраторът могат да местят страници между тях." action={canCreate && <button className="btn btn-primary" onClick={() => open()}>＋ Нова секция</button>} />
    {loading ? <section className="panel"><p>Зареждане…</p></section> : <div className="section-manager-list">{data.sections.map((section) => sectionCard(section, section.id))}{sectionCard(null, null)}</div>}
    {dialogOpen && <div className="modal-backdrop"><section className="modal"><form onSubmit={save}>
      <h2>{editing ? 'Настройки на секцията' : 'Нова секция'}</h2>
      <Field label="Име" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
      {canEditDescription && <Field label="Описание" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} />}
      <div className="modal-actions"><button type="button" className="btn btn-light" disabled={saving} onClick={() => setDialogOpen(false)}>Отказ</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Запазване…' : 'Запази секцията'}</button></div>
    </form></section></div>}
  </>;
}

function TeamsPanel({ flash, actor }) {
  const [data, setData] = useState({ teams: [], users: [], pages: [], sections: [] });
  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [pageAccess, setPageAccess] = useState({});
  const [sectionAccess, setSectionAccess] = useState({});
  const [teamActions, setTeamActions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const refresh = () => api('/teams').then(setData).catch((e) => flash(e.message)).finally(() => setLoading(false));
  useEffect(() => { refresh(); }, []);

  function open(team = null) {
    setEditing(team);
    setDialogOpen(true);
    setMemberSearch('');
    setName(team?.name || '');
    setDescription(team?.description || '');
    setMemberIds((team?.members || []).filter((member) => member.role === 'editor' && member.active === 1).map((member) => member.id));
    setPageAccess(Object.fromEntries((team?.pages || []).map((p) => [p.id, { canView: !!p.can_view, canEdit: !!p.can_edit, canComment: !!p.can_comment }])));
    setSectionAccess(Object.fromEntries((team?.sections || []).map((section) => [section.id, { canView: !!section.can_view, canEdit: !!section.can_edit, canComment: !!section.can_comment }])));
    setTeamActions(team?.permissions?.actions || {});
  }
  function duplicate(team) {
    setEditing(null);
    setDialogOpen(true);
    setMemberSearch('');
    setName(`${team.name} (копие)`);
    setDescription(team.description || '');
    setMemberIds((team.members || []).filter((member) => member.role === 'editor' && member.active === 1).map((member) => member.id));
    setPageAccess(Object.fromEntries((team.pages || []).map((page) => [page.id, { canView: !!page.can_view, canEdit: !!page.can_edit, canComment: !!page.can_comment }])));
    setSectionAccess(Object.fromEntries((team.sections || []).map((section) => [section.id, { canView: !!section.can_view, canEdit: !!section.can_edit, canComment: !!section.can_comment }])));
    setTeamActions(team.permissions?.actions || {});
  }
  function setPageFlag(pageId, key, value) {
    setPageAccess((current) => ({ ...current, [pageId]: { canView: true, canEdit: true, canComment: true, ...current[pageId], [key]: value } }));
  }
  function setSectionFlag(sectionId, key, value) {
    setSectionAccess((current) => ({ ...current, [sectionId]: { canView: true, canEdit: true, canComment: true, ...current[sectionId], [key]: value } }));
  }
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    try {
      setSaving(true);
      let id = editing?.id;
      if (!id) id = (await api('/teams', { method: 'POST', body: { name, description } })).id;
      await api(`/teams/${id}`, { method: 'PUT', body: { name, description, memberIds, permissions: { actions: teamActions }, pages: Object.entries(pageAccess).filter(([, p]) => p.canView).map(([pageId, p]) => ({ pageId: Number(pageId), ...p })), sections: Object.entries(sectionAccess).filter(([, access]) => access.canView).map(([sectionId, access]) => ({ sectionId: Number(sectionId), ...access })) } });
      setDialogOpen(false); setEditing(null); await refresh(); flash('Екипът и достъпът са запазени.');
    } catch (e) { flash(e.message); }
    finally { setSaving(false); }
  }
  async function remove(team) {
    if (!confirm(`Да изтрия ли екипа „${team.name}“?`)) return;
    try { await api(`/teams/${team.id}`, { method: 'DELETE' }); await refresh(); flash('Екипът е изтрит.'); } catch (e) { flash(e.message); }
  }

  return <>
    <Heading title="Екипи и достъп" desc="Събирай редакторите в екипи и настройвай достъпа им за всяка страница."
      action={<button className="btn btn-primary" onClick={() => open()}>＋ Нов екип</button>} />
    <section className="panel">
      {loading ? <p>Зареждане…</p> : data.teams.length ? data.teams.map((team) => <div className="template-card" key={team.id}>
        <div><h3>{team.name}</h3><p>{team.description || 'Без описание'} · {team.members.length} редактори · {team.pages.length} страници · {(team.sections || []).length} секции</p>
          {(team.pages.length > 0 || team.sections?.length > 0) && <small>Достъп: {[...(team.sections || []).map((section) => section.name), ...team.pages.map((page) => page.title)].join(', ')}</small>}
        </div><div className="row-actions"><button className="btn btn-light btn-small" onClick={() => open(team)}>Настройки</button><button className="btn btn-light btn-small" onClick={() => duplicate(team)}><i className="fa-regular fa-copy" /> Дублирай</button><button className="btn btn-light btn-small" onClick={() => remove(team)}>Изтрий</button></div>
      </div>) : <Empty title="Няма екипи" text="Създай екип, избери редакторите и посочи страниците, до които имат достъп." />}
    </section>
    {dialogOpen && <div className="modal-backdrop"><section className="modal code-modal"><form onSubmit={save}>
      <h2>{editing?.id ? 'Настройки на екипа' : 'Нов екип'}</h2>
      <Field label="Име" value={name} onChange={(e) => setName(e.target.value)} required />
      <Field label="Описание" value={description} onChange={(e) => setDescription(e.target.value)} />
      <div className="field"><label>Редактори</label><input className="team-member-search" type="search" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Търси по име или имейл…" /><div className="team-choice-list">{data.users.filter((u) => u.role === 'editor' && `${u.name} ${u.email}`.toLocaleLowerCase('bg-BG').includes(memberSearch.trim().toLocaleLowerCase('bg-BG'))).map((u) => <label key={u.id} className="team-choice"><input type="checkbox" checked={memberIds.includes(u.id)} onChange={(e) => setMemberIds((ids) => e.target.checked ? [...ids, u.id] : ids.filter((id) => id !== u.id))} /><span>{u.name}<small>{u.email}</small></span></label>)}{!data.users.some((u) => u.role === 'editor' && `${u.name} ${u.email}`.toLocaleLowerCase('bg-BG').includes(memberSearch.trim().toLocaleLowerCase('bg-BG'))) && <p className="section-no-pages">Няма съвпадащи активни редактори.</p>}</div><small className="sub">Екипите включват активни редактори. Администраторските права се управляват индивидуално в профила.</small></div>
      <div className="field"><label>Страници и права</label><div className="team-page-list">{data.pages.map((page) => { const flags = pageAccess[page.id] || {}; return <div className="team-page-row" key={page.id}><strong>{page.title}</strong><label><input type="checkbox" checked={!!flags.canView} onChange={(e) => setPageFlag(page.id, 'canView', e.target.checked)} /> Преглед</label><label><input type="checkbox" checked={!!flags.canEdit} disabled={!flags.canView} onChange={(e) => setPageFlag(page.id, 'canEdit', e.target.checked)} /> Редакция</label><label><input type="checkbox" checked={!!flags.canComment} disabled={!flags.canView} onChange={(e) => setPageFlag(page.id, 'canComment', e.target.checked)} /> Коментари</label></div>; })}</div></div>
      <div className="field"><label>Секции и права за всички страници в тях</label><div className="team-page-list">{data.sections.map((section) => { const flags = sectionAccess[section.id] || {}; return <div className="team-page-row" key={section.id}><strong>{section.name}</strong><label><input type="checkbox" checked={!!flags.canView} onChange={(e) => setSectionFlag(section.id, 'canView', e.target.checked)} /> Преглед</label><label><input type="checkbox" checked={!!flags.canEdit} disabled={!flags.canView} onChange={(e) => setSectionFlag(section.id, 'canEdit', e.target.checked)} /> Редакция</label><label><input type="checkbox" checked={!!flags.canComment} disabled={!flags.canView} onChange={(e) => setSectionFlag(section.id, 'canComment', e.target.checked)} /> Коментари</label></div>; })}{!data.sections.length && <p className="section-no-pages">Първо създай секция в „Секции“.</p>}</div></div>
      <div className="field"><label>Права за екипа</label><div className="rights-grid">{[['pages.create','Създаване на страници'],['pages.delete','Изтриване на страници'],['pages.rename','Преименуване на страници'],['reviews.view','Заявки за одобрение'],['reviews.submit','Изпращане за одобрение'],['reviews.decide','Одобряване и публикуване'],['chat.view','Общ чат'],['chat.send','Изпращане в чата'],['chat.create','Създаване на канали/форум'],['media.view','Медийна библиотека'],['media.upload','Качване на файлове'],['themes.view','Теми'],['templates.view','Шаблони'],['templates.create','Създаване на шаблони'],['templates.edit','Редакция на шаблони'],['templates.delete','Изтриване на шаблони'],['settings.view','Настройки'],['users.view','Потребители'],['teams.view','Екипи'],['sections.view','Преглед на секции'],['sections.create','Създаване на секции'],['sections.edit','Редакция на секции'],['sections.rename','Преименуване на секции'],['sections.delete','Изтриване на секции'],['sections.move-pages','Преместване на страници между секции']].map(([key,label]) => <label className="team-choice" key={key}><input type="checkbox" checked={teamActions[key] !== false} onChange={(e) => setTeamActions((v) => ({ ...v, [key]: e.target.checked }))} />{label}</label>)}</div></div>
      <div className="modal-actions"><button type="button" className="btn btn-light" disabled={saving} onClick={() => { setDialogOpen(false); setEditing(null); }}>Отказ</button><button className="btn btn-primary" disabled={saving}>{saving ? 'Запазване…' : 'Запази екипа'}</button></div>
    </form></section></div>}
  </>;
}

function SettingsPanel({ flash, canConfigure, config, onConfig }) {
  const [form, setForm] = useState({});
  const [deployBusy, setDeployBusy] = useState(false);

  useEffect(() => {
    api('/settings').then(setForm).catch((e) => flash(e.message));
  }, []);

  async function save(e) {
    e.preventDefault();
    try {
      await api('/settings', {
        method: 'PUT',
        body: {
          siteName: form.siteName || '',
          siteDescription: form.siteDescription || '',
          siteUrl: form.siteUrl || '',
          editorConfig: config,
        },
      });
      flash('Настройките са запазени.');
    } catch (err) {
      flash(err.message);
    }
  }

  async function createTestingBranch() {
    setDeployBusy(true);
    try { const result = await api('/deploy/testing-branch', { method:'POST' }); flash(result.message || 'Тестовият клон е готов.'); }
    catch (error) { flash(error.message); }
    finally { setDeployBusy(false); }
  }

  async function promoteTesting() {
    if (!confirm('Да прехвърля ли промените от testing към основния клон? Това ще задейства публикуването на нормалния сайт.')) return;
    setDeployBusy(true);
    try { const result = await api('/deploy/promote-testing', { method:'POST' }); flash(result.message || 'Тестовите промени са прехвърлени.'); }
    catch (error) { flash(error.message); }
    finally { setDeployBusy(false); }
  }

  const labels = {
    bold: 'Удебелен текст',
    italic: 'Курсив',
    underline: 'Подчертаване',
    strike: 'Зачеркване',
    headings: 'Заглавия',
    lists: 'Списъци',
    links: 'Връзки',
    images: 'Качване на изображения',
    tables: 'Таблици',
    code: 'Inline и блоков код',
    alignment: 'Подравняване',
    blockquote: 'Цитати',
    taskLists: 'Чеклистове',
    highlight: 'Маркер',
    textColor: 'Цвят на текста',
    scriptText: 'Горен и долен индекс',
    animations: 'Анимации на блокове',
  };

  return (
    <>
      <Heading title="Настройки" desc="Основна информация и конфигурация на редактора." />
      <form className="panel settings-form" onSubmit={save}>
        <Field
          label="Име на сайта"
          name="siteName"
          value={form.siteName || ''}
          onChange={(e) => setForm({ ...form, siteName: e.target.value })}
        />
        <Field
          label="Описание"
          name="siteDescription"
          value={form.siteDescription || ''}
          onChange={(e) => setForm({ ...form, siteDescription: e.target.value })}
        />
        <Field
          label="Адрес"
          name="siteUrl"
          value={form.siteUrl || ''}
          onChange={(e) => setForm({ ...form, siteUrl: e.target.value })}
        />
        {canConfigure && (
          <section className="editor-config">
            <h3>WYSIWYG инструменти</h3>
            <p>Избери кои бутони и формати да са налични в редактора за съдържание.</p>
            <div className="config-grid">
              {Object.entries(labels).map(([key, label]) => (
                <label className="config-toggle" key={key}>
                  <input
                    type="checkbox"
                    checked={!!config[key]}
                    onChange={(e) => onConfig({ ...config, [key]: e.target.checked })}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </section>
        )}
        {canConfigure && <button className="btn btn-primary">Запази промените</button>}
      </form>
      {canConfigure && <section className="panel deploy-settings"><h3>Тестова версия</h3><p>Клонът <strong>testing</strong> се публикува под основния сайт на <code>/testing</code>. Това е отделна версия на интерфейса в същия GitHub Pages сайт и използва съществуващия CMS сървър, база и съдържание.</p><p className="deploy-shared-api-note">Промените в данните и съдържанието са общи за двата адреса. Само собственикът може да прехвърли кода от testing към основния клон; действието задейства нормалното публикуване.</p><div className="row-actions"><button type="button" className="btn btn-light" disabled={deployBusy} onClick={createTestingBranch}><i className="fa-solid fa-code-branch" /> Създай testing клон</button><button type="button" className="btn btn-primary" disabled={deployBusy} onClick={promoteTesting}><i className="fa-solid fa-arrow-up-from-bracket" /> Прехвърли testing към основния</button><a className="btn btn-light" href={new URL('testing/', document.baseURI).href} target="_blank" rel="noreferrer">Отвори /testing</a></div></section>}
    </>
  );
}

function MediaPanel({ flash }) {
  const [files, setFiles] = useState([]);
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const acceptedTypes = '.png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.md,.csv,.docx,.xlsx,.pptx,.zip';

  useEffect(() => {
    api('/media').then(setFiles).catch((e) => flash(e.message));
  }, []);

  async function upload(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      flash('Файлът надвишава ограничението от 10 MB.');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    try {
      setUploading(true);
      await api('/media', { method: 'POST', body });
      setFiles(await api('/media'));
      flash(`„${file.name}“ е качен успешно.`);
    } catch (err) {
      flash(err.message);
    } finally {
      setUploading(false);
    }
  }

  const visibleFiles = files.filter((file) => file.name.toLowerCase().includes(query.trim().toLowerCase()));
  const isImage = (name) => /\.(png|jpe?g|gif|webp)$/i.test(name);
  const extension = (name) => name.split('.').pop()?.toUpperCase() || 'FILE';
  const formatSize = (size) => size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`;

  return (
    <>
      <Heading
        title="Медийна библиотека"
        desc="Изображения, документи и архиви до 10 MB. Активни формати като SVG, HTML и изпълними файлове не се приемат."
        action={
          <label className={`btn btn-primary ${uploading ? 'disabled' : ''}`}>
            <i className={`fa-solid ${uploading ? 'fa-spinner fa-spin' : 'fa-upload'}`} /> {uploading ? 'Качва се…' : 'Качи файл'}
            <input type="file" hidden accept={acceptedTypes} disabled={uploading} onChange={upload} />
          </label>
        }
      />
      <section className="panel">
        <div className="media-toolbar">
          <div><strong>{files.length}</strong> {files.length === 1 ? 'файл' : 'файла'}</div>
          <label className="media-search"><i className="fa-solid fa-magnifying-glass" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Търси по име…" /></label>
        </div>
        {visibleFiles.length ? (
          <div className="media-grid">
            {visibleFiles.map((f) => (
              <article className="media-card" key={f.id || f.name}>
                <a className="media-thumb" href={f.url} target="_blank" rel="noreferrer" aria-label={`Отвори ${f.name}`}>
                  {isImage(f.name) ? <img src={f.url} alt={f.name} loading="lazy" /> : <><i className={`fa-solid ${extension(f.name) === 'PDF' ? 'fa-file-pdf' : extension(f.name) === 'ZIP' ? 'fa-file-zipper' : 'fa-file-lines'}`} /><span>{extension(f.name)}</span></>}
                </a>
                <div className="media-card-meta">
                  <strong className="media-caption" title={f.name}>{f.name}</strong>
                  <small>{formatSize(f.size || 0)}</small>
                </div>
                <a className="media-open-link" href={f.url} download={f.name}><i className="fa-solid fa-download" /> Изтегли</a>
              </article>
            ))}
          </div>
        ) : files.length ? (
          <Empty title="Няма намерени файлове" text="Променете търсенето или изчистете полето." />
        ) : (
          <Empty title="Няма качени файлове" text="Добавете изображения, документи или архиви. После ги намирате и вмъквате от панела „Елементи“ в редактора." />
        )}
      </section>
    </>
  );
}

function FontsPanel({ flash }) {
  const [config, setConfig] = useState(DEFAULT_SITE_FONTS);
  const [newFamily, setNewFamily] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { api('/fonts').then(setConfig).catch((error) => flash(error.message)); }, []);

  useEffect(() => {
    const links = config.families.map((family) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = googleFontHref(family);
      link.dataset.fontPreview = family;
      document.head.append(link);
      return link;
    });
    return () => links.forEach((link) => link.remove());
  }, [config.families]);

  function addFont(event) {
    event.preventDefault();
    const family = newFamily.trim();
    if (!family || config.families.includes(family)) return;
    const families = [...config.families, family].slice(0, 20);
    setConfig({ ...config, families, body: config.body || family, heading: config.heading || family });
    setNewFamily('');
  }

  async function save(event) {
    event.preventDefault();
    try {
      setSaving(true);
      const saved = await api('/fonts', { method: 'PUT', body: config });
      setConfig(saved);
      flash('Библиотеката с шрифтове е запазена и публикувана.');
    } catch (error) { flash(error.message); }
    finally { setSaving(false); }
  }

  return <>
    <Heading title="Шрифтове" desc="Обща библиотека за сайта. Всички CMS потребители могат да добавят шрифтове и да задават основния и заглавния шрифт." />
    <form className="panel font-manager" onSubmit={save}>
      <div className="font-defaults">
        <div className="field"><label>Основен шрифт</label><select value={config.body} onChange={(e) => setConfig({ ...config, body: e.target.value })}>{config.families.map((font) => <option key={font}>{font}</option>)}</select></div>
        <div className="field"><label>Шрифт за заглавия</label><select value={config.heading} onChange={(e) => setConfig({ ...config, heading: e.target.value })}>{config.families.map((font) => <option key={font}>{font}</option>)}</select></div>
      </div>
      <div className="font-family-list">
        {config.families.map((font) => <div className="font-family-row" key={font}>
          <span><strong>{font}</strong><small style={{ fontFamily: `'${font}', sans-serif` }}>Философия · Мъдростта започва с учудването.</small></span>
          <button type="button" className="btn btn-light btn-small" aria-label={`Премахни ${font}`} disabled={config.families.length <= 1} onClick={() => {
            const families = config.families.filter((item) => item !== font);
            setConfig({ ...config, families, body: config.body === font ? families[0] : config.body, heading: config.heading === font ? families[0] : config.heading });
          }}><i className="fa-solid fa-trash" /></button>
        </div>)}
      </div>
      <div className="font-add-row">
        <input value={newFamily} onChange={(e) => setNewFamily(e.target.value)} placeholder="Например: Lora" aria-label="Име на Google Font" />
        <button type="button" className="btn btn-light" onClick={addFont}><i className="fa-solid fa-plus" /> Добави шрифт</button>
      </div>
      <p className="font-help">Използват се Google Fonts. Името трябва да съвпада с наличен шрифт; на публичния сайт се зареждат само избраните тук семейства.</p>
      <button className="btn btn-primary" disabled={saving}>{saving ? 'Запазване…' : 'Запази шрифтовете'}</button>
    </form>
  </>;
}

const DEFAULT_SITE_CONFIG = { headerTagline: '', footerText: '', searchEnabled: true, searchPlaceholder: 'Търси в сайта…', themeSwitcher: true, defaultTheme: 'system', siteBackgroundLight: '#faf8f3', siteBackgroundDark: '#121519', logoUrl: '', faviconUrl: '', menu: [] };

function SiteStructurePanel({ flash, pages, navigate }) {
  const [config, setConfig] = useState(DEFAULT_SITE_CONFIG);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState('');
  const pageOptions = pages.filter((page) => page.status === 'published');
  const groups = config.menu.filter((item) => item.kind === 'group');

  useEffect(() => { api('/site-config').then((value) => setConfig({ ...DEFAULT_SITE_CONFIG, ...value, siteBackgroundLight: value.siteBackgroundLight || DEFAULT_SITE_CONFIG.siteBackgroundLight, siteBackgroundDark: value.siteBackgroundDark || DEFAULT_SITE_CONFIG.siteBackgroundDark })).catch((error) => flash(error.message)); }, []);

  function updateMenu(id, patch) {
    setConfig((current) => ({ ...current, menu: current.menu.map((item) => item.id === id ? { ...item, ...patch } : item) }));
  }

  function addMenuItem(kind) {
    const id = `menu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setConfig((current) => ({ ...current, menu: [...current.menu, { id, kind, label: kind === 'group' ? 'Ново меню' : 'Нова връзка', href: kind === 'link' && pageOptions[0] ? `#${pageOptions[0].slug}` : '', parentId: null }] }));
  }

  function moveItem(index, direction) {
    setConfig((current) => {
      const menu = [...current.menu];
      const target = index + direction;
      if (target < 0 || target >= menu.length) return current;
      [menu[index], menu[target]] = [menu[target], menu[index]];
      return { ...current, menu };
    });
  }

  async function uploadBrandAsset(key, event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    setUploadingAsset(key);
    try {
      const uploaded = await api('/media', { method: 'POST', body: form });
      setConfig((current) => ({ ...current, [key]: uploaded.url }));
      flash(key === 'logoUrl' ? 'Логото е качено. Запази структурата, за да го публикуваш.' : 'Favicon е качен. Запази структурата, за да го публикуваш.');
    } catch (error) { flash(error.message); }
    finally { setUploadingAsset(''); input.value = ''; }
  }

  async function save(event) {
    event.preventDefault();
    try {
      setSaving(true);
      const saved = await api('/site-config', { method: 'PUT', body: config });
      setConfig(saved);
      flash('Общата структура е публикувана за всички страници.');
    } catch (error) { flash(error.message); }
    finally { setSaving(false); }
  }

  return <>
    <Heading title="Сайт билдър" desc="Настрой общия сайт: менюта, лого, favicon, теми и оформление на страниците." action={<div className="site-builder-shortcuts"><button type="button" className="btn btn-light btn-small" onClick={() => document.getElementById('site-builder-menus')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><i className="fa-solid fa-bars" /> Менюта</button><button type="button" className="btn btn-light btn-small" onClick={() => navigate('themes')}><i className="fa-solid fa-palette" /> Теми</button><button type="button" className="btn btn-light btn-small" onClick={() => navigate('templates')}><i className="fa-solid fa-layer-group" /> Шаблони</button></div>} />
    <form className="panel site-structure-form" onSubmit={save}>
      <section className="structure-section">
        <div className="structure-heading"><i className="fa-solid fa-image" /><div><h3>Лого и favicon</h3><p>Общи визуални ресурси за header-а и всички страници. Качените файлове се използват и в шаблоните.</p></div></div>
        <div className="brand-assets-grid">
          <div className="brand-asset-card"><strong>Лого</strong>{config.logoUrl && <img className="brand-asset-preview logo-preview" src={config.logoUrl} alt="Преглед на логото" />}<label className="btn btn-light btn-small">{uploadingAsset === 'logoUrl' ? 'Качване…' : 'Качи лого'}<input hidden type="file" accept="image/png,image/jpeg,image/gif,image/webp" disabled={!!uploadingAsset} onChange={(event) => uploadBrandAsset('logoUrl', event)} /></label>{config.logoUrl && <button type="button" className="btn btn-light btn-small" onClick={() => setConfig({ ...config, logoUrl: '' })}>Премахни</button>}</div>
          <div className="brand-asset-card"><strong>Favicon</strong>{config.faviconUrl && <img className="brand-asset-preview favicon-preview" src={config.faviconUrl} alt="Преглед на favicon" />}<label className="btn btn-light btn-small">{uploadingAsset === 'faviconUrl' ? 'Качване…' : 'Качи favicon'}<input hidden type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/x-icon,image/vnd.microsoft.icon" disabled={!!uploadingAsset} onChange={(event) => uploadBrandAsset('faviconUrl', event)} /></label>{config.faviconUrl && <button type="button" className="btn btn-light btn-small" onClick={() => setConfig({ ...config, faviconUrl: '' })}>Премахни</button>}</div>
        </div>
      </section>
      <section className="structure-section">
        <div className="structure-heading"><i className="fa-solid fa-heading" /><div><h3>Header</h3><p>Общо подзаглавие до името на сайта.</p></div></div>
        <div className="field"><label>Кратък текст в header</label><input maxLength={120} value={config.headerTagline} onChange={(e) => setConfig({ ...config, headerTagline: e.target.value })} placeholder="Например: Идеи за смисъла на живота" /></div>
      </section>
      <section className="structure-section" id="site-builder-menus">
        <div className="structure-heading"><i className="fa-solid fa-bars" /><div><h3>Навигационно меню</h3><p>Подреждай връзки и създавай dropdown менюта. Менюто се използва на всяка страница.</p></div></div>
        <div className="managed-menu-list">
          {config.menu.map((item, index) => <div className={`managed-menu-item ${item.parentId ? 'child' : ''}`} key={item.id}>
            <div className="managed-menu-symbol"><i className={`fa-solid ${item.kind === 'group' ? 'fa-folder-tree' : 'fa-link'}`} /></div>
            <div className="managed-menu-fields">
              <input aria-label="Текст на менюто" value={item.label} maxLength={80} onChange={(e) => updateMenu(item.id, { label: e.target.value })} placeholder="Надпис" />
              {item.kind === 'group' ? <small>Dropdown родител</small> : <>
                <select aria-label="Страница в менюто" value={item.href.startsWith('#') ? item.href : '__external'} onChange={(e) => updateMenu(item.id, { href: e.target.value === '__external' ? 'https://' : e.target.value })}>
                  <optgroup label="Публикувани страници">{pageOptions.map((page) => <option key={page.slug} value={`#${page.slug}`}>{page.title}</option>)}</optgroup>
                  <option value="__external">Външен HTTPS адрес</option>
                </select>
                {!item.href.startsWith('#') && <input aria-label="HTTPS адрес" type="url" value={item.href} onChange={(e) => updateMenu(item.id, { href: e.target.value })} placeholder="https://example.com" />}
                <select aria-label="Dropdown родител" value={item.parentId || ''} onChange={(e) => updateMenu(item.id, { parentId: e.target.value || null })}>
                  <option value="">Основно ниво</option>{groups.map((group) => <option key={group.id} value={group.id}>В dropdown: {group.label}</option>)}
                </select>
              </>}
            </div>
            <div className="managed-menu-actions">
              <button type="button" title="Нагоре" disabled={index === 0} onClick={() => moveItem(index, -1)}><i className="fa-solid fa-chevron-up" /></button>
              <button type="button" title="Надолу" disabled={index === config.menu.length - 1} onClick={() => moveItem(index, 1)}><i className="fa-solid fa-chevron-down" /></button>
              <button type="button" title="Изтрий" onClick={() => setConfig({ ...config, menu: config.menu.filter((entry) => entry.id !== item.id && entry.parentId !== item.id) })}><i className="fa-solid fa-trash" /></button>
            </div>
          </div>)}
          {!config.menu.length && <div className="structure-empty">Менюто показва всички публикувани страници по подразбиране. Добави елементи, за да го персонализираш.</div>}
        </div>
        <div className="structure-add-actions"><button type="button" className="btn btn-light btn-small" onClick={() => addMenuItem('link')}><i className="fa-solid fa-link" /> Добави връзка</button><button type="button" className="btn btn-light btn-small" onClick={() => addMenuItem('group')}><i className="fa-solid fa-folder-plus" /> Добави dropdown</button></div>
      </section>
      <section className="structure-section">
        <div className="structure-heading"><i className="fa-solid fa-circle-half-stroke" /><div><h3>Светла и тъмна тема</h3><p>Една обща настройка за превюто в WYSIWYG и IDE и за всички публикувани страници.</p></div></div>
        <label className="structure-switch"><input type="checkbox" checked={config.themeSwitcher} onChange={(e) => setConfig({ ...config, themeSwitcher: e.target.checked })} /><span>Позволи на посетителите да сменят темата</span></label>
        <div className="field"><label>Начална тема на сайта</label><select value={config.defaultTheme} onChange={(e) => setConfig({ ...config, defaultTheme: e.target.value })}><option value="system">Според устройството</option><option value="light">Светла</option><option value="dark">Тъмна</option></select></div>
        <div className="site-background-colors">
          <label><span>Фон · светла тема</span><input type="color" value={config.siteBackgroundLight} onChange={(e) => setConfig({ ...config, siteBackgroundLight: e.target.value })} /></label>
          <label><span>Фон · тъмна тема</span><input type="color" value={config.siteBackgroundDark} onChange={(e) => setConfig({ ...config, siteBackgroundDark: e.target.value })} /></label>
        </div>
      </section>
      <section className="structure-section">
        <div className="structure-heading"><i className="fa-solid fa-magnifying-glass" /><div><h3>Търсене в сайта</h3><p>Търси по заглавие, резюме и текст във всички публикувани страници.</p></div></div>
        <label className="structure-switch"><input type="checkbox" checked={config.searchEnabled} onChange={(e) => setConfig({ ...config, searchEnabled: e.target.checked })} /><span>Покажи търсачка в header</span></label>
        <div className="field"><label>Подсказка в полето</label><input maxLength={80} value={config.searchPlaceholder} onChange={(e) => setConfig({ ...config, searchPlaceholder: e.target.value })} /></div>
      </section>
      <section className="structure-section">
        <div className="structure-heading"><i className="fa-solid fa-shoe-prints" /><div><h3>Footer</h3><p>Общ текст във footer-а на всички страници.</p></div></div>
        <div className="field"><label>Текст на footer</label><textarea rows={3} maxLength={500} value={config.footerText} onChange={(e) => setConfig({ ...config, footerText: e.target.value })} placeholder="Кратко описание или информация за сайта" /></div>
      </section>
      <button className="btn btn-primary" disabled={saving}>{saving ? 'Публикуване…' : <><i className="fa-solid fa-cloud-arrow-up" /> Запази и публикувай структурата</>}</button>
    </form>
  </>;
}

export default function App() {
  const isStandaloneIde =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('ide') === '1';

  const [standaloneCode, setStandaloneCode] = useState(
    () => localStorage.getItem('philosophy-standalone-ide') || '<h1>Нов документ</h1>\n<p>Редактирай свободно във VS Code Web.</p>'
  );

  if (isStandaloneIde) {
    return (
      <VsCodeIde
        mode="page"
        value={standaloneCode}
        onChange={(next) => {
          setStandaloneCode(next);
          try {
            localStorage.setItem('philosophy-standalone-ide', next);
          } catch {}
        }}
        height="100vh"
        isStandalone
      />
    );
  }

  const [user, setUser] = useState(null);
  const [view, setView] = useState('home');
  const [adminTheme, setAdminTheme] = useState(() => localStorage.getItem('cms-admin-theme') === 'dark' ? 'dark' : 'light');
  const [siteUpdateAvailable, setSiteUpdateAvailable] = useState(false);
  const [siteUpdateDismissed, setSiteUpdateDismissed] = useState(false);
  const [toast, setToast] = useState('');
  const [pages, setPages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [comments, setComments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState('');
  const [editorRoute, setEditorRoute] = useState(() => new URLSearchParams(window.location.search).get('editor'));
  const [editorConfig, setEditorConfig] = useState(defaultEditorConfig);

  const isAdmin = user && user.role !== 'editor';
  const isOwner = user?.role === 'owner';
  const buildVersion = import.meta.env.VITE_BUILD_VERSION || '';

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 2600);
  };

  const loadPages = () => api('/pages').then(setPages).catch((e) => flash(e.message));

  useEffect(() => {
    if (!buildVersion) return undefined;
    let active = true;
    const check = async () => {
      try {
        const url = new URL(`${import.meta.env.BASE_URL}version.json`, document.baseURI);
        url.searchParams.set('check', String(Date.now()));
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) return;
        const latest = await response.json();
        if (active && latest.buildId && latest.buildId !== buildVersion) setSiteUpdateAvailable(true);
      } catch {}
    };
    check(); const timer = setInterval(check, 60000);
    return () => { active = false; clearInterval(timer); };
  }, [buildVersion]);

  function openEditor(page = null) {
    setModal('');
    setSelected(page);
    const key = page?.id ? String(page.id) : 'new';
    const url = new URL(window.location.href);
    url.searchParams.set('editor', key);
    window.history.pushState({ editor: key }, '', url);
    setEditorRoute(key);
  }

  function closeEditorRoute() {
    const url = new URL(window.location.href);
    url.searchParams.delete('editor');
    window.history.replaceState({}, '', url);
    setEditorRoute(null);
  }

  useEffect(() => {
    const onPopState = () => setEditorRoute(new URLSearchParams(window.location.search).get('editor'));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(
    () =>
      onAuthStateChanged(firebaseAuth, async (account) => {
        if (!account) {
          setUser(null);
          return;
        }
        try {
          const session = await api('/session');
          if (session.user) {
            setUser(session.user);
            loadPages();
          } else {
            await signOut(firebaseAuth);
            flash('Акаунтът няма CMS роля. Помоли администратора да го добави.');
          }
        } catch (e) {
          setUser(null);
          flash(e.message);
        }
      }),
    []
  );

  useEffect(() => {
    if (user) {
      api('/editor-config')
        .then((c) => setEditorConfig({ ...defaultEditorConfig, ...c }))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const actions = user.permissions?.actions || {};
    const actionByView = { home:'dashboard.view', pages:'pages.view', review:'reviews.view', chat:'chat.view', media:'media.view', fonts:'fonts.view', structure:'site-config.view', themes:'themes.view', templates:'templates.view', sections:'sections.view', users:user.role==='editor'?'users.presence':'users.view', teams:'teams.view', settings:'settings.view' };
    if (actions[actionByView[view]] === false) {
      const next = Object.entries(actionByView).find(([, action]) => actions[action] !== false)?.[0] || 'pages';
      setView(next);
    }
  }, [user, view]);

  useEffect(() => {
    if (!user) return;
    const labels = { home:'Табло', pages:'Страници', review:'Заявки за одобрение', chat:'Общ чат', media:'Медийна библиотека', fonts:'Шрифтове', structure:'Структура на сайта', themes:'Теми', templates:'Шаблони', sections:'Секции', users:'Потребители', teams:'Екипи', settings:'Настройки' };
    const editorLabel = editorRoute ? (editorRoute === 'new' ? 'Нова страница' : `Редактира страница ${pages.find((page) => page.id === Number(editorRoute))?.title || ''}`) : '';
    const activity = editorLabel || labels[view] || 'В CMS';
    const send = () => api('/presence', { method:'POST', body:{ activity } }).catch(() => {});
    send(); const timer = setInterval(send, 20000);
    return () => clearInterval(timer);
  }, [user, view, editorRoute, pages]);

  useEffect(() => {
    if (!user) return;
    if (view === 'review' && isAdmin) {
      api('/reviews').then(setReviews).catch((e) => flash(e.message));
    }
  }, [view, user]);

  function Login() {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function submit(e) {
      e.preventDefault();
      setError('');
      setBusy(true);
      const form = Object.fromEntries(new FormData(e.currentTarget));
      try {
        await signInWithEmailAndPassword(firebaseAuth, form.email, form.password);
        const session = await api('/session');
        if (!session.user) {
          throw Error('Акаунтът няма CMS роля. Помоли администратора да го добави в CMS.');
        }
        setUser(session.user);
        loadPages();
      } catch (err) {
        await signOut(firebaseAuth).catch(() => {});
        setError(
          err.code === 'auth/invalid-credential' ? 'Имейлът или паролата са грешни.' : err.message
        );
      } finally {
        setBusy(false);
      }
    }

    return (
      <div className="login-screen">
        <section className="login-art">
          <div className="brand">
            <span className="brand-mark">φ</span>Philosophy CMS
          </div>
          <div className="art-copy">
            <h1>Идеите ти заслужават добро място.</h1>
            <p>
              Визуално студио (Figma + WordPress + Google Sites) и вградено VS Code IDE за твоите
              философски текстове.
            </p>
          </div>
          <div className="art-note">Защитен вход чрез Firebase · Публикуване в GitHub Pages</div>
        </section>
        <section className="login-side">
          <form className="login-card" onSubmit={submit}>
            <div className="eyebrow">Работно пространство</div>
            <h2>Добре дошли</h2>
            <p className="sub">Влезте с имейла и паролата на редакторския си профил.</p>
            <Field label="Имейл" name="email" type="email" required autoComplete="username" />
            <Field label="Парола" name="password" type="password" required autoComplete="current-password" />
            <ErrorText>{error}</ErrorText>
            <button className="btn btn-primary" disabled={busy}>
              {busy ? 'Влизане…' : 'Вход'}
            </button>
            <div className="login-foot">
              <a href="./site/" className="link-button">
                Към публичния сайт →
              </a>
            </div>
          </form>
        </section>
      </div>
    );
  }

  function Comments({ page }) {
    useEffect(() => {
      api(`/pages/${page.id}/comments`).then(setComments).catch((e) => flash(e.message));
    }, [page.id]);

    async function post(e) {
      e.preventDefault();
      const body = e.currentTarget.body.value.trim();
      if (!body) return;
      try {
        await api(`/pages/${page.id}/comments`, { method: 'POST', body: { body } });
        e.currentTarget.reset();
        setComments(await api(`/pages/${page.id}/comments`));
      } catch (err) {
        flash(err.message);
      }
    }

    return (
      <>
        <h2>Коментари · {page.title}</h2>
        <div className="comment-list">
          {comments.map((c) => (
            <article className="comment" key={c.id}>
              <div className="avatar">{initials(c.author)}</div>
              <div>
                <strong>{c.author}</strong>
                <small>{day(c.created_at)}</small>
                <p>{c.body}</p>
              </div>
            </article>
          ))}
          {!comments.length && <p className="sub">Все още няма коментари.</p>}
        </div>
        <form onSubmit={post}>
          <div className="field">
            <label>Добави коментар</label>
            <textarea name="body" maxLength="3000" required rows="3" />
          </div>
          <button className="btn btn-primary">Коментирай</button>
        </form>
      </>
    );
  }

  if (!user) return <Login />;

  if (editorRoute) {
    const routePage = editorRoute === 'new' ? null : selected?.id === Number(editorRoute) ? selected : pages.find((page) => page.id === Number(editorRoute));
    if (editorRoute !== 'new' && !routePage) return <div className="editor-route-loading"><i className="fa-solid fa-spinner fa-spin" /> Зареждам страницата…</div>;
    return <PageEditorModal item={routePage} user={user} onClose={closeEditorRoute} onSaved={() => { closeEditorRoute(); loadPages(); }} flash={flash} />;
  }

  const nav = [
    ['home', 'fa-house', 'Табло'],
    ['pages', 'fa-file-lines', 'Страници'],
    ['review', 'fa-check-double', 'За одобрение'],
    ['chat', 'fa-comments', 'Общ чат'],
    ['media', 'fa-images', 'Медийна библиотека'],
    ['fonts', 'fa-font', 'Шрифтове'],
    ...(isAdmin
      ? [
    ['structure', 'fa-diagram-project', 'Сайт билдър'],
          ['themes', 'fa-palette', 'Теми'],
          ['templates', 'fa-layer-group', 'Шаблони'],
          ['users', 'fa-users', 'Потребители'],
          ['teams', 'fa-people-group', 'Екипи'],
          ['settings', 'fa-gear', 'Настройки'],
        ]
      : []),
  ];
  if (user.role === 'editor' && user.permissions?.actions?.['users.presence'] !== false) nav.push(['users', 'fa-users', 'Потребители онлайн']);
  if (user.permissions?.actions?.['sections.view'] !== false) nav.push(['sections', 'fa-folder-tree', 'Секции']);
  const visibleNav = nav.filter(([id]) => {
    const action = { home:'dashboard.view', pages:'pages.view', review:'reviews.view', chat:'chat.view', media:'media.view', fonts:'fonts.view', structure:'site-config.view', themes:'themes.view', templates:'templates.view', sections:'sections.view', users:user.role==='editor'?'users.presence':'users.view', teams:'teams.view', settings:'settings.view' }[id];
    return user.permissions?.actions?.[action] !== false;
  });

  async function openComments(p) {
    setSelected(p);
    setModal('comments');
  }

  async function removePage(id) {
    if (!confirm('Да изтрия ли страницата?')) return;
    try {
      await api(`/pages/${id}`, { method: 'DELETE' });
      setPages((current) => current.filter((page) => page.id !== id));
      flash('Страницата е изтрита.');
    } catch (error) { flash(error.message); }
  }

  async function withdrawReview(page) {
    if (!confirm(`Да оттегля ли заявката за одобрение на „${page.title}“? Страницата ще остане чернова.`)) return;
    try {
      await api(`/pages/${page.id}/review`, { method: 'DELETE' });
      await loadPages();
      flash('Заявката е оттеглена. Страницата остава чернова.');
    } catch (error) { flash(error.message); }
  }

  async function decision(r, status) {
    const note =
      prompt(status === 'approved' ? 'Коментар за редактора (по избор):' : 'Какви промени са нужни?') || '';
    try {
      await api(`/reviews/${r.id}`, { method: 'PATCH', body: { status, note } });
      setReviews(await api('/reviews'));
      loadPages();
      flash(status === 'approved' ? 'Одобрено и публикувано.' : 'Изпратено за промяна.');
    } catch (e) {
      flash(e.message);
    }
  }

  return (
    <div className="layout" data-admin-theme={adminTheme}>
      {siteUpdateAvailable && !siteUpdateDismissed && <div className="cms-update-notice" role="status"><span><i className="fa-solid fa-circle-arrow-up" /> Има нова версия на сайта.</span><button type="button" className="btn btn-primary btn-small" onClick={() => window.location.reload()}>Обнови</button><button type="button" className="icon-button" aria-label="Скрий известието" onClick={() => setSiteUpdateDismissed(true)}>×</button></div>}
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">φ</span>Philosophy CMS
        </div>
        <div className="workspace">
          <div className="workspace-icon">φ</div>
          <div>
            <strong>Философия</strong>
            <small>Студио и редакция</small>
          </div>
        </div>
        <div className="nav-label">Работно пространство</div>
        <nav className="nav">
          {visibleNav.map(([id, icon, label]) => (
            <button key={id} onClick={() => setView(id)} className={view === id ? 'active' : ''}>
              <span className="nav-icon">
                <i className={`fa-solid ${icon}`} />
              </span>
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <a href="./site/" className="btn btn-light btn-small view-site-btn">
            <i className="fa-solid fa-arrow-up-right-from-square" /> Публичен сайт
          </a>
          <div className="user-card">
            <div className="avatar">{initials(user.name)}</div>
            <div className="user-meta">
              <strong>{user.name}</strong>
              <small>{roles[user.role]}</small>
            </div>
            <button className="icon-button" title="Изход" onClick={() => signOut(firebaseAuth)}>
              <i className="fa-solid fa-right-from-bracket" />
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumb">
            Работно пространство / <strong>{visibleNav.find((x) => x[0] === view)?.[2]}</strong>
          </div>
          <div className="top-actions">
            <button
              className="icon-button admin-theme-toggle"
              type="button"
              title={adminTheme === 'dark' ? 'Включи светла тема' : 'Включи тъмна тема'}
              aria-label={adminTheme === 'dark' ? 'Включи светла тема' : 'Включи тъмна тема'}
              onClick={() => setAdminTheme((current) => {
                const next = current === 'dark' ? 'light' : 'dark';
                localStorage.setItem('cms-admin-theme', next);
                return next;
              })}
            ><i className={`fa-solid ${adminTheme === 'dark' ? 'fa-sun' : 'fa-moon'}`} /></button>
            {user.permissions?.actions?.['pages.create'] !== false && <button
              className="btn btn-primary btn-small"
              onClick={() => {
                openEditor();
              }}
            >
              ＋ Нова страница
            </button>}
            <span className={`role-chip role-${user.role}`}>{roles[user.role]}</span>
          </div>
        </header>

        <motion.div
          key={view}
          initial={{ opacity: 0, y: 7 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="content"
        >
          {view === 'home' && (
            <>
              <Heading title="Табло" desc={`Добре дошли, ${user.name}.`} />
              <div className="stats">
                {[
                  ['Страници', pages.length, 'fa-file-lines'],
                  ['Публикувани', pages.filter((p) => p.status === 'published').length, 'fa-globe'],
                  ['За одобрение', pages.filter((p) => p.review_status === 'pending').length, 'fa-clock'],
                  ['Вашата роля', roles[user.role], 'fa-user-shield'],
                ].map(([label, val, icon]) => (
                  <div className="stat" key={label}>
                    <div className="stat-top">
                      <span>{label}</span>
                      <i className={`fa-solid ${icon} stat-icon`} />
                    </div>
                    <div className="stat-number">{val}</div>
                  </div>
                ))}
              </div>
              <div className="dash-grid">
                <section className="panel">
                  <div className="panel-heading">
                    <h3>Последни страници</h3>
                    <button className="link-button" onClick={() => setView('pages')}>
                      Всички страници →
                    </button>
                  </div>
                  <PageRows
                    pages={pages.slice(0, 6)}
                    open={(p) => {
                      openEditor(p);
                    }}
                    comments={openComments}
                    remove={removePage}
                    isAdmin={isAdmin}
                  />
                </section>
                <section className="panel quick-card">
                  <div className="panel-heading">
                    <h3>Студио и VS Code IDE</h3>
                  </div>
                  <p>
                    Използвай визуалния редактор (Figma + WordPress + Google Sites) или превключи към
                    уеб VS Code IDE за пълен контрол над HTML и CSS.
                  </p>
                  <button
                    className="btn"
                    onClick={() => {
                      openEditor();
                    }}
                  >
                    Създай нова страница →
                  </button>
                </section>
              </div>
            </>
          )}

          {view === 'pages' && (
            <>
              <Heading
                title="Страници"
                desc="Създавай, редактирай и коментирай съдържание."
                action={
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      openEditor();
                    }}
                  >
                    ＋ Нова страница
                  </button>
                }
              />
              <section className="panel">
                <PageRows
                  pages={pages}
                  open={(p) => {
                    openEditor(p);
                  }}
                  comments={openComments}
                  remove={removePage}
                  isAdmin={isAdmin}
                />
              </section>
            </>
          )}

          {view === 'review' && (
            <>
              <Heading
                title="Заявки за одобрение"
                desc="Редакторските промени чакат преглед от собственика или администратор."
              />
              {isAdmin ? (
                <section className="panel">
                  {reviews.filter((r) => r.status === 'pending').length ? (
                    reviews
                      .filter((r) => r.status === 'pending')
                      .map((r) => (
                        <div className="review-card" key={r.id}>
                          <div>
                            <strong>{r.page_title}</strong>
                            <small>
                              От {r.requester} · {day(r.created_at)}
                            </small>
                          </div>
                          <div className="row-actions">
                            <button
                              className="btn btn-light btn-small"
                              onClick={() => {
                                setSelected(r);
                                setModal('preview');
                              }}
                            >
                              Преглед
                            </button>
                            <button
                              className="btn btn-light btn-small"
                              onClick={() => openComments({ id: r.page_id, title: r.page_title })}
                            >
                              Коментари
                            </button>
                            <button
                              className="btn btn-light btn-small"
                              onClick={() => decision(r, 'changes_requested')}
                            >
                              Поискай промени
                            </button>
                            <button
                              className="btn btn-primary btn-small"
                              onClick={() => decision(r, 'approved')}
                            >
                              Одобри и публикувай
                            </button>
                          </div>
                        </div>
                      ))
                  ) : (
                    <Empty
                      title="Няма чакащи заявки"
                      text="Когато редактор изпрати страница, тя ще се появи тук."
                    />
                  )}
                </section>
              ) : (
                <section className="panel">
                  <PageRows
                    pages={pages.filter((p) => p.author_id === user.id || p.review_status)}
                    open={(p) => {
                      openEditor(p);
                    }}
                    comments={openComments}
                    remove={() => {}}
                    isAdmin={false}
                    withdrawReview={withdrawReview}
                  />
                </section>
              )}
            </>
          )}

          {view === 'chat' && <ChatPanel flash={flash} user={user} />}

          {view === 'media' && <MediaPanel flash={flash} />}
          {view === 'fonts' && <FontsPanel flash={flash} />}
          {view === 'structure' && isAdmin && <SiteStructurePanel flash={flash} pages={pages} navigate={setView} />}
          {view === 'themes' && (
            <EntityPanel
              type="themes"
              title="Теми"
              desc="Тема е общият дизайн на сайта: цветове, шрифтове и CSS стилове."
              actor={user}
              flash={flash}
            />
          )}
          {view === 'templates' && (
            <EntityPanel
              type="templates"
              title="Шаблони"
              desc="Шаблоните са обща библиотека от оформления за отделни страници. Избери шаблон от WYSIWYG редактора или отвори HTML/CSS кода."
              actor={user}
              flash={flash}
            />
          )}
          {view === 'sections' && <SectionsPanel flash={flash} actor={user} />}
          {view === 'users' && (user.role === 'editor' ? <PresenceOnlyPanel /> : <UsersPanel flash={flash} actor={user} />)}
          {view === 'teams' && <TeamsPanel flash={flash} actor={user} />}
          {view === 'settings' && (
            <SettingsPanel
              flash={flash}
              canConfigure={isOwner}
              config={editorConfig}
              onConfig={setEditorConfig}
            />
          )}
        </motion.div>
      </main>

      {toast && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="toast show">
          {toast}
        </motion.div>
      )}

      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => e.target === e.currentTarget && setModal('')}
        >
          <motion.section
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="modal"
          >
            {modal === 'comments' ? (
              <Comments page={selected} />
            ) : (
              <>
                <h2>{selected?.page_title}</h2>
                {selected?.summary && <p className="sub">{selected.summary}</p>}
                <pre className="page-preview">{selected?.content}</pre>
                <div className="modal-actions">
                  <button className="btn btn-light" onClick={() => setModal('')}>
                    Затвори
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => openComments({ id: selected.page_id, title: selected.page_title })}
                  >
                    Към коментарите
                  </button>
                </div>
              </>
            )}
          </motion.section>
        </div>
      )}
    </div>
  );
}
