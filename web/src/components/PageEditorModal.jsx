import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Y from 'yjs';
import DiffMatchPatch from 'diff-match-patch';
import { API, api } from '../api.js';
import { firebaseAuth } from '../firebase.js';
import StudioEditor from './StudioEditor.jsx';
import VsCodeIde from './VsCodeIde.jsx';
import { SITE_THEME_PREVIEW_CSS } from '../siteTheme.js';

const encodeCollabUpdate = update => {
  let binary = '';
  const bytes = new Uint8Array(update);
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
};
const decodeCollabUpdate = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));
const textDiffer = new DiffMatchPatch();
const previewEscape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));

function renderPagePreview({ draft, templates, siteName, siteConfig, themeName, themeCss, siteTheme, siteBackground }) {
  const template = templates.find(item => item.name === draft.template)?.markup;
  const layout = template || `<article><header class="article-header"><h1>{{title}}</h1>{{summary}}</header><div class="article-body">{{content}}</div></article>`;
  const content = layout.replaceAll('{{title}}', previewEscape(draft.title || 'Заглавие на страницата'))
    .replaceAll('{{summary}}', previewEscape(draft.summary || 'Кратко описание на страницата.'))
    .replaceAll('{{siteName}}', previewEscape(siteName || 'Философия'))
    .replaceAll('{{logo}}', siteConfig?.logoUrl ? `<img class="template-site-logo" src="${previewEscape(siteConfig.logoUrl)}" alt="${previewEscape(siteName)}">` : '')
    .replaceAll('{{content}}', draft.content || '<p>Основно съдържание на страницата...</p>');
  const nav = (siteConfig?.menu || []).filter(item => item.kind === 'link' && !item.parentId).slice(0, 6).map(item => `<a href="${previewEscape(item.href)}">${previewEscape(item.label)}</a>`).join('');
  const brand = siteConfig?.logoUrl ? `<img class="page-preview-logo" src="${previewEscape(siteConfig.logoUrl)}" alt="">` : '<span class="page-preview-glyph">φ</span>';
  const paper = siteBackground?.[siteTheme] || '#faf8f3';
  return `<!doctype html><html lang="bg" data-theme="${siteTheme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${previewEscape(draft.title || 'Преглед')}</title><style>${SITE_THEME_PREVIEW_CSS}\n:root{--paper:${paper}}\n${themeCss || ''}\n*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans)}.page-preview-header{position:sticky;top:0;z-index:2;border-bottom:1px solid var(--line);background:color-mix(in srgb,var(--paper) 94%,transparent);backdrop-filter:blur(12px)}.page-preview-header-inner,.page-preview-footer-inner{width:min(100% - 40px,1040px);margin:auto}.page-preview-header-inner{display:flex;align-items:center;justify-content:space-between;gap:18px;min-height:72px}.page-preview-brand{display:flex;align-items:center;gap:10px;color:var(--ink);font:700 18px var(--serif);text-decoration:none}.page-preview-glyph{display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--accent);border-radius:50%;color:var(--accent);background:var(--accent-soft)}.page-preview-logo{max-width:145px;max-height:42px;object-fit:contain}.page-preview-tagline{display:block;color:var(--muted);font:400 11px var(--sans);margin-top:3px}.page-preview-nav{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.page-preview-nav a{padding:7px 10px;border-radius:20px;color:var(--muted);font-size:12px;text-decoration:none}.page-preview-content{min-height:65vh;padding:48px 20px 64px}.page-preview-content>article{max-width:840px;margin:auto}.page-preview-content .article-body{line-height:1.75;color:var(--ink-soft)}.page-preview-content .article-header{margin-bottom:28px}.page-preview-content h1{font:600 clamp(34px,5vw,58px)/1.08 var(--serif);color:var(--ink)!important}.page-preview-content h2,.page-preview-content h3{font-family:var(--serif);color:var(--ink)}.page-preview-content a{color:var(--accent)}.page-preview-footer{border-top:1px solid var(--line);padding:22px 0;color:var(--muted);font-size:12px}.page-preview-footer-inner{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}</style></head><body><header class="page-preview-header"><div class="page-preview-header-inner"><a class="page-preview-brand" href="#">${brand}<span>${previewEscape(siteName || 'Философия')}${siteConfig?.headerTagline ? `<small class="page-preview-tagline">${previewEscape(siteConfig.headerTagline)}</small>` : ''}</span></a><nav class="page-preview-nav">${nav}</nav></div></header><main class="page-preview-content">${content}</main><footer class="page-preview-footer"><div class="page-preview-footer-inner"><span>${previewEscape(siteConfig?.footerText || siteName || 'Философия')}</span><span>${previewEscape(themeName || 'Тема на сайта')}</span></div></footer></body></html>`;
}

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
  const [collaborationStatus, setCollaborationStatus] = useState(item?.id ? 'connecting' : 'save-first');
  const [collaborators, setCollaborators] = useState([]);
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
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [themeCss, setThemeCss] = useState('');
  const [themeName, setThemeName] = useState('Стандартна тема');
  const [sections, setSections] = useState([]);
  const pagePreviewHtml = useMemo(() => renderPagePreview({ draft, templates, siteName: siteConfig?.siteName, siteConfig, themeName, themeCss, siteTheme, siteBackground }), [draft, templates, siteConfig, themeName, themeCss, siteTheme, siteBackground]);
  const selectedTemplateName = draft.template === 'Default' ? 'Стандартно' : (templates.find(template => template.name === draft.template)?.name || draft.template || 'Стандартно');
  const canAssignSection = user.role === 'owner' || (user.role === 'admin' && user.permissions?.actions?.['sections.move-pages'] !== false);

  const draftRef = useRef(draft);
  const collaborationRef = useRef(null);
  const pendingCollabFieldsRef = useRef(new Set());
  const dirtyRef = useRef(Boolean(initial.title && !initial._synced));
  const revisionRef = useRef(0);

  function updateDraft(patch, fromCollaboration = false) {
    const next = { ...draftRef.current, ...patch };
    delete next._synced;
    draftRef.current = next;
    setDraft(next);
    dirtyRef.current = true;
    revisionRef.current++;
    setSaveState('Запазено локално');
    if (!fromCollaboration) {
      if (Object.hasOwn(patch, 'content')) collaborationRef.current?.applyLocal?.(patch.content);
      ['title', 'slug', 'summary', 'template', 'sectionId', 'status'].forEach(key => {
        if (Object.hasOwn(patch, key)) pendingCollabFieldsRef.current.add(key);
      });
      collaborationRef.current?.applyFields?.(patch);
    }
    try {
      localStorage.setItem(localKey, JSON.stringify(next));
    } catch {
      setSaveState('Локалното хранилище е пълно');
      setLocalError('Не успях да запазя черновата в този браузър.');
    }
  }

  function updateContent(content) {
    updateDraft({ content });
  }

  useEffect(() => {
    if (!item?.id) { setCollaborationStatus('save-first'); return undefined; }
    let disposed = false;
    let reconnectTimer = null;
    let cacheTimer = null;
    let accessTimer = null;
    let blocked = false;
    let socket = null;
    let synchronized = false;
    let ownConnectionId = '';
    let lastPresence = 0;
    const doc = new Y.Doc();
    const sharedHtml = doc.getText('page-html');
    const sharedFields = doc.getMap('page-fields');
    const cacheKey = `cms-collab:${user.id}:${item.id}`;
    try { const cached = sessionStorage.getItem(cacheKey); if (cached) Y.applyUpdate(doc, decodeCollabUpdate(cached), 'local-cache'); } catch {}

    const applyLocal = content => {
      if (!synchronized) return;
      const current = sharedHtml.toString();
      if (current === content) return;
      const differences = textDiffer.diff_main(current, content);
      textDiffer.diff_cleanupEfficiency(differences);
      const edits = [];
      let baseIndex = 0, pending = null;
      const flush = () => { if (pending) edits.push(pending); pending = null; };
      for (const [operation, text] of differences) {
        if (operation === 0) { flush(); baseIndex += text.length; }
        else {
          if (!pending) pending = { index: baseIndex, remove: 0, insert: '' };
          if (operation === -1) { pending.remove += text.length; baseIndex += text.length; }
          if (operation === 1) pending.insert += text;
        }
      }
      flush();
      doc.transact(() => {
        for (const edit of edits.reverse()) {
          if (edit.remove) sharedHtml.delete(edit.index, edit.remove);
          if (edit.insert) sharedHtml.insert(edit.index, edit.insert);
        }
      }, 'local-editor');
    };
    const sendPresence = (x, y) => {
      const now = Date.now();
      if (!socket || socket.readyState !== WebSocket.OPEN || now - lastPresence < 70) return;
      lastPresence = now;
      socket.send(JSON.stringify({ type: 'presence', x, y }));
    };
    const scheduleCache = () => {
      clearTimeout(cacheTimer);
      cacheTimer = setTimeout(() => {
        try { sessionStorage.setItem(cacheKey, encodeCollabUpdate(Y.encodeStateAsUpdate(doc))); } catch {}
      }, 800);
    };
    const applyFields = fields => {
      if (!synchronized) return;
      const sharedKeys = ['title', 'slug', 'summary', 'template', 'sectionId', 'status'];
      const changes = sharedKeys.filter(key => Object.hasOwn(fields, key) && sharedFields.get(key) !== fields[key]);
      if (!changes.length) return;
      doc.transact(() => changes.forEach(key => sharedFields.set(key, fields[key])), 'local-fields');
      changes.forEach(key => pendingCollabFieldsRef.current.delete(key));
    };
    const applySharedFields = () => {
      if (!sharedFields.size) return;
      const fields = Object.fromEntries(sharedFields.entries());
      const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) => draftRef.current[key] !== value));
      if (Object.keys(changes).length) updateDraft(changes, true);
    };
    sharedFields.observe(applySharedFields);
    collaborationRef.current = { applyLocal, applyFields, sendPresence };

    const connect = async () => {
      if (disposed || blocked) return;
      try {
        const currentUser = firebaseAuth.currentUser;
        if (!currentUser) throw new Error('Влез, за да се свържеш със съвместната сесия.');
        const token = await currentUser.getIdToken();
        const url = new URL(`/collab/pages/${item.id}`, API || window.location.origin);
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        url.searchParams.set('token', token);
        const nextSocket = new WebSocket(url);
        socket = nextSocket;
        if (accessTimer) clearInterval(accessTimer);
        accessTimer = setInterval(async () => {
          try { await api(`/collaboration-check/${item.id}`); }
          catch {
            blocked = true;
            setCollaborationStatus('offline');
            flash('Съвместната сесия е затворена, защото правото за редакция е премахнато.');
            nextSocket.close(4003, 'Page edit access revoked');
          }
        }, 60000);
        nextSocket.onopen = () => { if (!disposed) setCollaborationStatus('connecting'); };
        nextSocket.onmessage = event => {
          let message;
          try { message = JSON.parse(event.data); } catch { return; }
          if (message.type === 'sync') {
            ownConnectionId = message.connectionId || '';
            try { if (message.update) Y.applyUpdate(doc, decodeCollabUpdate(message.update), 'remote'); } catch { return; }
            synchronized = true;
            if (sharedFields.size) {
              const pendingFields = Object.fromEntries([...pendingCollabFieldsRef.current].map(key => [key, draftRef.current[key]]));
              if (Object.keys(pendingFields).length) applyFields(pendingFields);
              applySharedFields();
            } else {
              applyFields(draftRef.current);
              pendingCollabFieldsRef.current.clear();
            }
            if (!sharedHtml.length) {
              const seed = draftRef.current.content || '';
              if (seed && nextSocket.readyState === WebSocket.OPEN) nextSocket.send(JSON.stringify({ type: 'seed', content: seed }));
            } else if (sharedHtml.toString() !== draftRef.current.content) {
              const remoteContent = sharedHtml.toString();
              const hadUnsyncedDraft = dirtyRef.current;
              updateDraft({ content: remoteContent });
              if (hadUnsyncedDraft) flash('Заредих общата версия. Незапазената чернова остава в локалния архив на версиите.');
            }
            try { sessionStorage.setItem(cacheKey, encodeCollabUpdate(Y.encodeStateAsUpdate(doc))); } catch {}
            if (sharedHtml.length && nextSocket.readyState === WebSocket.OPEN) nextSocket.send(JSON.stringify({ type: 'update', update: encodeCollabUpdate(Y.encodeStateAsUpdate(doc)) }));
            setCollaborationStatus('online');
          } else if (message.type === 'update' && message.update) {
            try {
              Y.applyUpdate(doc, decodeCollabUpdate(message.update), 'remote');
              const remoteContent = sharedHtml.toString();
              if (remoteContent !== draftRef.current.content) updateDraft({ content: remoteContent });
              scheduleCache();
            } catch {}
          } else if (message.type === 'presence-list') {
            setCollaborators((message.peers || []).filter(peer => peer.connectionId !== ownConnectionId));
          } else if (message.type === 'presence' && message.peer?.connectionId !== ownConnectionId) {
            setCollaborators(current => [...current.filter(peer => peer.connectionId !== message.peer.connectionId), message.peer]);
          } else if (message.type === 'leave') {
            setCollaborators(current => current.filter(peer => peer.connectionId !== message.connectionId));
          }
        };
        nextSocket.onerror = () => { if (!disposed) setCollaborationStatus('offline'); };
        nextSocket.onclose = () => {
          if (socket === nextSocket && !disposed) {
            setCollaborationStatus('offline');
            reconnectTimer = setTimeout(connect, 2000);
          }
        };
      } catch (error) {
        if (!disposed) {
          setCollaborationStatus('offline');
          flash(`Съвместното редактиране не се свърза: ${error.message}`);
          reconnectTimer = setTimeout(connect, 5000);
        }
      }
    };
    const onDocUpdate = (update, origin) => {
      scheduleCache();
      if (origin === 'remote' || !synchronized || !socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({ type: 'update', update: encodeCollabUpdate(update) }));
    };
    doc.on('update', onDocUpdate);
    connect();
    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      clearTimeout(cacheTimer);
      clearInterval(accessTimer);
      doc.off('update', onDocUpdate);
      sharedFields.unobserve(applySharedFields);
      collaborationRef.current = null;
      if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
      doc.destroy();
    };
  }, [item?.id, user.id]);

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

  function applyTemplate(templateName) {
    updateDraft({ template: templateName });
    setTemplatePickerOpen(false);
    setMode('preview');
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
    api('/editor-context').then((context) => {
      setTemplates(context.templates || []);
      setThemeCss(context.themeCss || '');
      setThemeName(context.themeName || 'Стандартна тема');
      setSiteConfig(current => ({ ...(current || {}), ...(context.siteConfig || {}), siteName: context.siteName || 'Философия' }));
      setSiteBackground({ light: context.siteConfig?.siteBackgroundLight || '#faf8f3', dark: context.siteConfig?.siteBackgroundDark || '#121519' });
    }).catch(() => {});
    if (canAssignSection) api('/sections').then((result) => setSections(result.sections || [])).catch(() => {});
  }, []);

  useEffect(() => {
    api('/site-config').then((config) => {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      setSiteTheme(config.defaultTheme === 'light' || config.defaultTheme === 'dark' ? config.defaultTheme : systemTheme);
      setSiteConfig(current => ({ ...config, siteName: current?.siteName || 'Философия' }));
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
    event?.preventDefault();
    return savePage();
  }

  async function savePage() {
    if (!draftRef.current.title.trim()) {
      setLocalError('Моля, въведете заглавие на страницата.');
      return false;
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
      return true;
    } catch (error) {
      setLocalError(error.message);
      return false;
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

  async function restoreVersion(version) {
    if (!confirm('Да възстановя ли тази версия? Текущите незаписани промени ще бъдат заменени.')) return;
    const snapshot = versionSnapshot(version);
    const restoringCloud = versionsTab === 'cloud';
    if (restoringCloud) {
      try {
        await saveDraft();
      } catch (error) {
        setLocalError(`Не успях да архивирам текущото състояние преди възстановяване: ${error.message}`);
        return;
      }
    }
    updateDraft({ title: snapshot.title || '', slug: snapshot.slug || '', summary: snapshot.summary || '', content: snapshot.content || '', template: snapshot.template || 'Default', sectionId: snapshot.sectionId ?? '', status: snapshot.status === true || snapshot.status === 'published' });
    if (restoringCloud) {
      try {
        await saveDraft();
        if (item?.id && !(await savePage())) return;
        setVersionsOpen(false);
        flash(item?.id ? 'Облачната версия е възстановена в страницата. Предишното състояние е архивирано.' : 'Облачната версия е възстановена и записана като чернова.');
      } catch (error) {
        setLocalError(`Версията е заредена локално, но не се записа в облака: ${error.message}`);
      }
      return;
    }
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
            <span>Визуален редактор</span>
          </button>
          <button
            type="button"
            className={mode === 'ide' ? 'active' : ''}
            onClick={() => setMode('ide')}
          >
            <i className="fa-solid fa-code" />
            <span>Разширен код (VS Code)</span>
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
          <span className={`cms-collaboration-status ${collaborationStatus}`} title={collaborationStatus === 'online' ? 'Промените се сливат в реално време' : collaborationStatus === 'offline' ? 'Локалните промени се пазят и ще се синхронизират при връзка' : collaborationStatus === 'save-first' ? 'Запази страницата, за да започнете съвместна редакция' : 'Свързване със съвместната сесия'}><i className={`fa-solid ${collaborationStatus === 'online' ? 'fa-users' : collaborationStatus === 'offline' ? 'fa-cloud-arrow-up' : 'fa-spinner fa-spin'}`} />{collaborationStatus === 'online' ? `${collaborators.length + 1} онлайн` : collaborationStatus === 'offline' ? 'Офлайн' : collaborationStatus === 'save-first' ? 'Запази за съвместна работа' : 'Свързване…'}</span>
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

      <div className="cms-template-toolbar"><div><label>Оформление на страницата</label><strong>{selectedTemplateName}</strong></div><button type="button" className="btn btn-light btn-small" onClick={() => setTemplatePickerOpen(true)}><i className="fa-solid fa-table-cells-large" /> Избери оформление</button><span>Обща тема: {themeName} · header · цветове · footer</span></div>

      {localError && <div className="cms-editor-error-banner">{localError}</div>}

      {templatePickerOpen && <div className="modal-backdrop template-picker-backdrop"><section className="modal template-picker-modal" role="dialog" aria-modal="true" aria-labelledby="template-picker-title"><header><div><h2 id="template-picker-title">Избери оформление</h2><p>Избери готова подредба и виж я веднага в прегледа. Текстът ти остава същият.</p></div><button type="button" className="icon-button" aria-label="Затвори" onClick={() => setTemplatePickerOpen(false)}>×</button></header><div className="template-picker-grid">{[{ id:'default', name:'Default', description:'Чисто оформление с фокус върху текста.' }, ...templates].map((template) => <article className={`template-picker-card ${draft.template === template.name ? 'selected' : ''}`} key={template.id}><iframe title={`Преглед: ${template.name === 'Default' ? 'Стандартно' : template.name}`} sandbox="" srcDoc={renderPagePreview({ draft:{ ...draft, template:template.name }, templates, siteName:siteConfig?.siteName, siteConfig, themeName, themeCss, siteTheme, siteBackground })} /><div className="template-picker-card-copy"><strong>{template.name === 'Default' ? 'Стандартно' : template.name}</strong><p>{template.description || (template.name === 'Default' ? 'Едноколонна статия с обичайни заглавия и текст.' : 'Готова структура с оформление от избраната тема.')}</p><button type="button" className={`btn btn-small ${draft.template === template.name ? 'btn-primary' : 'btn-light'}`} onClick={() => applyTemplate(template.name)}>{draft.template === template.name ? 'Избрано · прегледай' : 'Използвай оформление'}</button></div></article>)}</div></section></div>}

      {versionsOpen && <div className="modal-backdrop version-history-backdrop"><section className="modal version-history-modal"><header><div><h2>История на версиите</h2><p>Локалните версии са за тази сесия. Облачните се пазят в CMS и са достъпни за редакторите с достъп до страницата.</p></div><button type="button" className="icon-button" aria-label="Затвори" onClick={() => setVersionsOpen(false)}>×</button></header><nav className="version-history-tabs"><button type="button" className={versionsTab === 'local' ? 'active' : ''} onClick={() => setVersionsTab('local')}>Текуща сесия · {localVersions.length}</button><button type="button" className={versionsTab === 'cloud' ? 'active' : ''} onClick={() => setVersionsTab('cloud')}>Облак · {cloudVersions.length}</button></nav>{versionsTab === 'cloud' && cloudVersions.length > 0 && <button type="button" className="btn btn-light btn-small" onClick={() => restoreVersion(cloudVersions[0])}>Възстанови последната облачна промяна</button>}{versionsLoading && versionsTab === 'cloud' ? <p className="version-history-empty">Зареждане на облачните версии…</p> : <div className="version-history-list">{(versionsTab === 'local' ? localVersions : cloudVersions).length ? (versionsTab === 'local' ? localVersions : cloudVersions).map((version) => <article className="version-history-item" key={`${versionsTab}-${version.id}`}><div><strong>{versionSnapshot(version).title || version.page_title || 'Без заглавие'}</strong><small>{new Date(version.created_at).toLocaleString('bg-BG')} · {version.author || user.name} · {version.source === 'saved' ? 'записана версия' : versionsTab === 'local' ? 'локална версия' : 'облачна чернова'}</small><p>{versionSnapshot(version).content ? versionSnapshot(version).content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 180) : 'Празно съдържание'}</p></div><button type="button" className="btn btn-light btn-small" onClick={() => restoreVersion(version)}>Възстанови</button></article>) : <p className="version-history-empty">Няма архивирани версии.</p>}</div>}</section></div>}

      {/* Workspace Body */}
      <div className="cms-studio-body">
        {mode === 'wysiwyg' && (
          fontsLoaded ? <StudioEditor
            value={draft.content}
            onChange={updateContent}
            collaboration={{ peers: collaborators, onPointer: (x, y) => collaborationRef.current?.sendPresence(x, y) }}
            sidebarContent={pageSettingsSidebar}
            fonts={fontConfig}
            themeCss={themeCss}
            siteTheme={siteTheme}
            onSiteThemeChange={setSiteTheme}
            siteBackground={siteBackground}
            onSiteBackgroundChange={setSiteBackground}
            onSaveSiteBackground={saveSiteBackground}
            canChangeSiteBackground={user.role !== 'editor' && !!siteConfig}
          /> : <div className="studio-loading"><i className="fa-solid fa-spinner fa-spin" /> Зареждам шрифтовете…</div>
        )}

        {mode === 'ide' && (
          <div className="collab-ide-wrap" onPointerMove={(event) => { const bounds = event.currentTarget.getBoundingClientRect(); collaborationRef.current?.sendPresence((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height); }}>
            <VsCodeIde mode="page" value={draft.content} onChange={updateContent} meta={draft} onMetaChange={updateDraft} siteTheme={siteTheme} onSiteThemeChange={setSiteTheme} siteBackground={siteBackground} pagePreviewHtml={pagePreviewHtml} themeCss={themeCss} height="calc(100vh - 58px)" />
            {collaborators.filter(peer => Number.isFinite(peer.x) && Number.isFinite(peer.y)).map(peer => <div key={peer.connectionId} className="studio-collaborator-cursor" style={{ left: `${peer.x * 100}%`, top: `${peer.y * 100}%`, '--collaborator-color': peer.color }} aria-hidden="true"><i className="fa-solid fa-arrow-pointer" /><span>{peer.name}</span></div>)}
          </div>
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
              srcDoc={pagePreviewHtml}
            />
          </div>
        )}
      </div>
    </form>
  );
}
