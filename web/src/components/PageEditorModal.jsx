import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import StudioEditor from './StudioEditor.jsx';
import VsCodeIde from './VsCodeIde.jsx';
import { SITE_THEME_PREVIEW_CSS } from '../siteTheme.js';

export default function PageEditorModal({ item, user, onClose, onSaved, flash }) {
  const draftKey = `${user.id}-${item?.id || 'new'}`;
  const localKey = `pages-cms-draft:${draftKey}`;
  const versionsKey = `pages-cms-versions:${draftKey}`;

  function readLocalVersions() {
    try { return JSON.parse(sessionStorage.getItem(versionsKey) || '[]'); }
    catch { return []; }
  }

  function readLocal() {
    try {
      return JSON.parse(localStorage.getItem(localKey) || 'null');
    } catch {
      return null;
    }
  }

  const initial = readLocal() || {};
  const [draft, setDraft] = useState(() => ({
    title: initial.title ?? item?.title ?? '',
    slug: initial.slug ?? item?.slug ?? '',
    summary: initial.summary ?? item?.summary ?? '',
    template: initial.template ?? item?.template ?? 'Default',
    sectionId: initial.sectionId ?? item?.section_id ?? '',
    status: initial.status ?? item?.status === 'published',
    content: initial.content ?? item?.content ?? '',
  }));

  const [mode, setMode] = useState('wysiwyg'); // 'wysiwyg' | 'ide' | 'preview'
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [localError, setLocalError] = useState('');
  const [saveState, setSaveState] = useState(
    initial.title
      ? initial._synced
        ? 'Черновата е запазена на сървъра'
        : 'Черновата е на това устройство'
      : 'Всички промени са запазени'
  );
  const [saving, setSaving] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versionsTab, setVersionsTab] = useState('local');
  const [localVersions, setLocalVersions] = useState(readLocalVersions);
  const [cloudVersions, setCloudVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('cms-editor-theme') || 'light');
  const [siteTheme, setSiteTheme] = useState('light');
  const [siteConfig, setSiteConfig] = useState(null);
  const [siteBackground, setSiteBackground] = useState({ light: '#faf8f3', dark: '#121519' });
  const [fontConfig, setFontConfig] = useState({ families: ['DM Sans', 'Cormorant Garamond', 'Manrope'], body: 'DM Sans', heading: 'Cormorant Garamond' });
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [sections, setSections] = useState([]);
  const canAssignSection = user.role === 'owner' || (user.role === 'admin' && user.permissions?.actions?.['sections.move-pages'] !== false);

  const draftRef = useRef(draft);
  const dirtyRef = useRef(Boolean(initial.title && !initial._synced));
  const revisionRef = useRef(0);

  function updateDraft(patch) {
    const next = { ...draftRef.current, ...patch };
    delete next._synced;
    draftRef.current = next;
    setDraft(next);
    dirtyRef.current = true;
    revisionRef.current++;
    setSaveState('Запазено локално');
    try {
      localStorage.setItem(localKey, JSON.stringify(next));
    } catch {
      setSaveState('Локалното хранилище е пълно');
      setLocalError('Не успях да запазя черновата в този браузър.');
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      const snapshot = { ...draftRef.current };
      const serialized = JSON.stringify(snapshot);
      setLocalVersions((current) => {
        if (current[0] && JSON.stringify(current[0].snapshot) === serialized) return current;
        const next = [{ id: `${Date.now()}-${revisionRef.current}`, created_at: new Date().toISOString(), author: user.name, source: 'local', snapshot }, ...current].slice(0, 40);
        try { sessionStorage.setItem(versionsKey, JSON.stringify(next)); }
        catch {}
        return next;
      });
    }, 1400);
    return () => clearTimeout(timer);
  }, [draft, user.name, versionsKey]);

  async function saveDraft() {
    const snapshot = draftRef.current;
    if (!snapshot.title.trim()) throw Error('Добави заглавие, за да запазя черновата на сървъра.');
    const revision = revisionRef.current;
    setSaveState('Изпращане на черновата…');
    await api(`/drafts/${encodeURIComponent(draftKey)}`, {
      method: 'PUT',
      body: {
        ...snapshot,
        pageId: item?.id || null,
        sectionId: snapshot.sectionId || null,
        status: snapshot.status ? 'published' : 'draft',
      },
    });
    await api('/page-versions', { method: 'POST', body: { pageId: item?.id || null, draftKey, snapshot } });
    if (revision === revisionRef.current) {
      dirtyRef.current = false;
      const synced = { ...snapshot, _synced: true };
      draftRef.current = synced;
      try {
        localStorage.setItem(localKey, JSON.stringify(synced));
      } catch {}
      setSaveState(
        `Запазено на сървъра · ${new Date().toLocaleTimeString('bg-BG', { hour: '2-digit', minute: '2-digit' })}`
      );
    } else {
      setSaveState('Има нови промени за запис');
    }
    return true;
  }

  useEffect(() => {
    if (initial.title) return;
    api(`/drafts/${encodeURIComponent(draftKey)}`)
      .then((result) => {
        if (dirtyRef.current) return;
        const remote = result.draft;
        const next = { ...remote, sectionId: remote.sectionId ?? item?.section_id ?? '', status: remote.status === 'published', _synced: true };
        draftRef.current = next;
        setDraft(next);
        try {
          localStorage.setItem(localKey, JSON.stringify(next));
        } catch {}
        setSaveState('Възстановена чернова от сървъра');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    api('/fonts').then(setFontConfig).catch(() => {}).finally(() => setFontsLoaded(true));
  }, []);

  useEffect(() => {
    api('/templates').then(setTemplates).catch(() => {});
    if (canAssignSection) api('/sections').then((result) => setSections(result.sections || [])).catch(() => {});
  }, []);

  useEffect(() => {
    api('/site-config').then((config) => {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setSiteTheme(config.defaultTheme === 'light' || config.defaultTheme === 'dark' ? config.defaultTheme : systemTheme);
      setSiteConfig(config);
      setSiteBackground({ light: config.siteBackgroundLight || '#faf8f3', dark: config.siteBackgroundDark || '#121519' });
    }).catch(() => {});
  }, []);

  async function saveSiteBackground(nextBackground) {
    if (user.role === 'editor') throw new Error('Промяната на общия фон на сайта изисква права на администратор.');
    const config = { ...(siteConfig || {}), siteBackgroundLight: nextBackground.light, siteBackgroundDark: nextBackground.dark };
    const saved = await api('/site-config', { method: 'PUT', body: config });
    setSiteConfig(saved);
    setSiteBackground({ light: saved.siteBackgroundLight, dark: saved.siteBackgroundDark });
    flash('Фонът на сайта е публикуван за всички страници.');
  }

  useEffect(() => {
    const timer = setInterval(() => {
      if (dirtyRef.current) {
        saveDraft().catch((error) => {
          setSaveState('Неуспешно изпращане · черновата е локално запазена');
          setLocalError(error.message);
        });
      }
    }, 180000);
    const onHidden = () => {
      if (document.visibilityState === 'hidden' && dirtyRef.current) saveDraft().catch(() => {});
    };
    const onBeforeUnload = (event) => {
      if (!dirtyRef.current) return;
      saveDraft().catch(() => {});
      event.preventDefault();
      event.returnValue = '';
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  function field(name) {
    return {
      name,
      value: draft[name] ?? '',
      onChange: (event) => updateDraft({ [name]: event.target.value }),
    };
  }

  async function closeEditor() {
    if (dirtyRef.current && draftRef.current.title.trim()) {
      try {
        await saveDraft();
      } catch (error) {
        setLocalError(error.message);
        return;
      }
    }
    onClose();
  }

  async function save(event) {
    event.preventDefault();
    if (!draftRef.current.title.trim()) {
      setLocalError('Моля, въведете заглавие на страницата.');
      return;
    }
    setLocalError('');
    setSaving(true);
    const body = {
      ...draftRef.current,
      content: draftRef.current.content,
      sectionId: draftRef.current.sectionId || null,
      status: draftRef.current.status ? 'published' : 'draft',
      draftKey,
    };
    try {
      const page = await api(item ? `/pages/${item.id}` : '/pages', {
        method: item ? 'PUT' : 'POST',
        body,
      });
      if (user.role === 'editor') {
        await api(`/pages/${page.id}/review`, { method: 'POST', body: {} });
      }
      try {
        await api(`/drafts/${encodeURIComponent(draftKey)}`, { method: 'DELETE' });
      } catch {}
      if (!item) {
        try {
          sessionStorage.setItem(`pages-cms-versions:${user.id}-${page.id}`, sessionStorage.getItem(versionsKey) || '[]');
          sessionStorage.removeItem(versionsKey);
        } catch {}
      }
      localStorage.removeItem(localKey);
      dirtyRef.current = false;
      onSaved();
      flash(user.role === 'editor' ? 'Страницата е изпратена за одобрение.' : 'Страницата е запазена.');
    } catch (error) {
      setLocalError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function openVersionHistory() {
    setVersionsOpen(true);
    setVersionsTab('local');
    setVersionsLoading(true);
    try {
      const query = item?.id ? `pageId=${item.id}` : `draftKey=${encodeURIComponent(draftKey)}`;
      setCloudVersions(await api(`/page-versions?${query}`));
    } catch (error) { flash(`Облачната история не можа да се зареди: ${error.message}`); }
    finally { setVersionsLoading(false); }
  }

  function versionSnapshot(version) {
    if (version.snapshot && typeof version.snapshot === 'object') return version.snapshot;
    try { return JSON.parse(version.snapshot || '{}'); }
    catch { return {}; }
  }

  function restoreVersion(version) {
    if (!confirm('Да възстановя ли тази версия? Текущите незаписани промени ще бъдат заменени.')) return;
    const snapshot = versionSnapshot(version);
    updateDraft({ title: snapshot.title || '', slug: snapshot.slug || '', summary: snapshot.summary || '', content: snapshot.content || '', template: snapshot.template || 'Default', sectionId: snapshot.sectionId ?? '', status: snapshot.status === true || snapshot.status === 'published' });
    setVersionsOpen(false);
    flash('Версията е възстановена в редактора. Натисни „Запази“, за да приложиш промените.');
  }

  const pageSettingsSidebar = (
    <div className="wp-page-settings">
      <div className="wp-settings-group">
        <h4>Публикуване</h4>
        <label className="field">
          <span>Статус</span>
          <select
            value={draft.status ? 'published' : 'draft'}
            disabled={user.role === 'editor'}
            onChange={(e) => updateDraft({ status: e.target.value === 'published' })}
          >
            <option value="draft">Чернова</option>
            <option value="published">Публикувана</option>
          </select>
        </label>
        <div className="cms-editor-save-state">{saveState}</div>
        <button
          type="button"
          className="btn btn-light btn-small"
          style={{ width: '100%', marginTop: 8 }}
          onClick={() => saveDraft().catch((e) => setLocalError(e.message))}
        >
          Запази чернова на сървъра
        </button>
      </div>

      <div className="wp-settings-group">
        <h4>Настройки на страницата</h4>
        <div className="field">
          <label>Адрес (slug)</label>
          <input placeholder="primer-slug" {...field('slug')} />
        </div>
        <div className="field">
          <label>Шаблон</label>
          <select {...field('template')}>
            <option value="Default">Стандартен шаблон</option>
            {templates.map((template) => <option key={template.id} value={template.name}>{template.name}</option>)}
            {draft.template && draft.template !== 'Default' && !templates.some((template) => template.name === draft.template) && <option value={draft.template}>{draft.template} (липсващ шаблон)</option>}
          </select>
        </div>
        {canAssignSection && <div className="field"><label>Секция</label><select {...field('sectionId')}><option value="">Без секция</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}</select></div>}
        <div className="field">
          <label>Кратко описание</label>
          <textarea rows={3} placeholder="Кратко резюме за страницата..." {...field('summary')} />
        </div>
      </div>
    </div>
  );

  return (
    <form className={`cms-studio-page ${theme}`} onSubmit={save}>
      {/* Unified Studio Header */}
      <header className="cms-editor-top">
        <div className="cms-top-left">
          <button type="button" className="btn btn-light btn-small" onClick={closeEditor}>
            ← Назад
          </button>
          <input
            className="cms-header-title-input"
            placeholder="Заглавие на страницата..."
            required
            {...field('title')}
          />
        </div>

        {/* Mode Switcher: Studio WYSIWYG | VS Code IDE | Preview */}
        <div className="cms-mode-switcher" role="tablist">
          <button
            type="button"
            className={mode === 'wysiwyg' ? 'active' : ''}
            onClick={() => setMode('wysiwyg')}
          >
            <i className="fa-solid fa-wand-magic-sparkles" />
            <span>Студио (WYSIWYG)</span>
          </button>
          <button
            type="button"
            className={mode === 'ide' ? 'active' : ''}
            onClick={() => setMode('ide')}
          >
            <i className="fa-solid fa-code" />
            <span>VS Code IDE</span>
          </button>
          <button
            type="button"
            className={mode === 'preview' ? 'active' : ''}
            onClick={() => setMode('preview')}
          >
            <i className="fa-solid fa-eye" />
            <span>Преглед</span>
          </button>
        </div>

        <div className="cms-editor-actions">
          <span className="cms-editor-save-state" title={saveState}>
            ● {saveState}
          </span>
          <button type="button" className="btn btn-light btn-small" onClick={openVersionHistory} title="История на версиите"><i className="fa-solid fa-clock-rotate-left" /> Версии</button>
          <button
            type="button"
            className="btn btn-light btn-small"
            onClick={() => {
              const next = siteTheme === 'light' ? 'dark' : 'light';
              setSiteTheme(next);
            }}
            title="Смени темата на сайта в прегледа"
          >
            <i className={`fa-solid ${siteTheme === 'dark' ? 'fa-sun' : 'fa-moon'}`} /> {siteTheme === 'dark' ? 'Тъмна тема на сайта' : 'Светла тема на сайта'}
          </button>
          <button
            type="button"
            className="btn btn-light btn-small"
            onClick={() => {
              const next = theme === 'light' ? 'dark' : 'light';
              setTheme(next);
              localStorage.setItem('cms-editor-theme', next);
            }}
            title="Смени темата на студиото"
          >
            {theme === 'light' ? '☾' : '☀'}
          </button>
          <button className="btn btn-primary btn-small" disabled={saving}>
            {saving ? 'Запазване…' : user.role === 'editor' ? 'Изпрати за одобрение' : 'Запази'}
          </button>
        </div>
      </header>

      {localError && <div className="cms-editor-error-banner">{localError}</div>}

      {versionsOpen && <div className="modal-backdrop version-history-backdrop"><section className="modal version-history-modal"><header><div><h2>История на версиите</h2><p>Локалните версии са за тази сесия. Облачните се пазят в CMS и са достъпни за редакторите с достъп до страницата.</p></div><button type="button" className="icon-button" aria-label="Затвори" onClick={() => setVersionsOpen(false)}>×</button></header><nav className="version-history-tabs"><button type="button" className={versionsTab === 'local' ? 'active' : ''} onClick={() => setVersionsTab('local')}>Текуща сесия · {localVersions.length}</button><button type="button" className={versionsTab === 'cloud' ? 'active' : ''} onClick={() => setVersionsTab('cloud')}>Облак · {cloudVersions.length}</button></nav>{versionsLoading && versionsTab === 'cloud' ? <p className="version-history-empty">Зареждане на облачните версии…</p> : <div className="version-history-list">{(versionsTab === 'local' ? localVersions : cloudVersions).length ? (versionsTab === 'local' ? localVersions : cloudVersions).map((version) => <article className="version-history-item" key={`${versionsTab}-${version.id}`}><div><strong>{versionSnapshot(version).title || version.page_title || 'Без заглавие'}</strong><small>{new Date(version.created_at).toLocaleString('bg-BG')} · {version.author || user.name} · {version.source === 'saved' ? 'записана версия' : versionsTab === 'local' ? 'локална версия' : 'облачна чернова'}</small><p>{versionSnapshot(version).content ? versionSnapshot(version).content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 180) : 'Празно съдържание'}</p></div><button type="button" className="btn btn-light btn-small" onClick={() => restoreVersion(version)}>Възстанови</button></article>) : <p className="version-history-empty">Няма архивирани версии.</p>}</div>}</section></div>}

      {/* Workspace Body */}
      <div className="cms-studio-body">
        {mode === 'wysiwyg' && (
          fontsLoaded ? <StudioEditor
            value={draft.content}
            onChange={(content) => updateDraft({ content })}
            sidebarContent={pageSettingsSidebar}
            fonts={fontConfig}
            siteTheme={siteTheme}
            onSiteThemeChange={setSiteTheme}
            siteBackground={siteBackground}
            onSiteBackgroundChange={setSiteBackground}
            onSaveSiteBackground={saveSiteBackground}
            canChangeSiteBackground={user.role !== 'editor' && !!siteConfig}
          /> : <div className="studio-loading"><i className="fa-solid fa-spinner fa-spin" /> Зареждам шрифтовете…</div>
        )}

        {mode === 'ide' && (
          <VsCodeIde
            mode="page"
            value={draft.content}
            onChange={(content) => updateDraft({ content })}
            meta={draft}
            onMetaChange={updateDraft}
            siteTheme={siteTheme}
            onSiteThemeChange={setSiteTheme}
            siteBackground={siteBackground}
            height="calc(100vh - 58px)"
          />
        )}

        {mode === 'preview' && (
          <div className="builder-preview">
            <div className="builder-devicebar">
              {[
                ['desktop', 'fa-desktop', 'Desktop'],
                ['tablet', 'fa-tablet-screen-button', 'Tablet'],
                ['mobile', 'fa-mobile-screen-button', 'Mobile'],
              ].map(([id, icon, label]) => (
                <button
                  type="button"
                  key={id}
                  className={previewDevice === id ? 'active' : ''}
                  onClick={() => setPreviewDevice(id)}
                >
                  <i className={`fa-solid ${icon}`} /> {label}
                </button>
              ))}
            </div>
            <iframe
              title="Преглед на страницата"
              className={`preview-frame ${previewDevice}`}
              sandbox="allow-same-origin"
              srcDoc={`<!doctype html><html data-theme="${siteTheme}"><head><meta charset="utf-8"><style>${SITE_THEME_PREVIEW_CSS}\n:root{--paper:${siteBackground[siteTheme] || '#faf8f3'}}</style></head><body>${draft.content || ''}</body></html>`}
            />
          </div>
        )}
      </div>
    </form>
  );
}
