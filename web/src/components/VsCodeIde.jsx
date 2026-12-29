import React, { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import '../../../node_modules/monaco-editor/esm/vs/languages/definitions/html/register.js';
import '../../../node_modules/monaco-editor/esm/vs/languages/definitions/css/register.js';
import '../../../node_modules/monaco-editor/esm/vs/languages/definitions/javascript/register.js';
import EditorWorker from '../../../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker';
import CssWorker from '../../../node_modules/monaco-editor/esm/vs/language/css/css.worker.js?worker';
import HtmlWorker from '../../../node_modules/monaco-editor/esm/vs/language/html/html.worker.js?worker';
import JsonWorker from '../../../node_modules/monaco-editor/esm/vs/language/json/json.worker.js?worker';
import TsWorker from '../../../node_modules/monaco-editor/esm/vs/language/typescript/ts.worker.js?worker';
import { initVimMode } from 'monaco-vim';
import { createKernel, fetchRoutes, MemoryFs, wispBackend } from 'unkernel/web';
import { API } from '../api.js';
import { SITE_THEME_PREVIEW_CSS } from '../siteTheme.js';

globalThis.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new JsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker();
    if (label === 'javascript' || label === 'typescript') return new TsWorker();
    return new EditorWorker();
  },
};
loader.config({ monaco });
monaco.editor.defineTheme('philosophy-vs-dark-mono', {
  base: 'vs-dark',
  inherit: false,
  semanticHighlighting: false,
  rules: [{ token: '', foreground: 'D4D4D4' }],
  colors: { 'editor.background': '#1E1E1E', 'editor.foreground': '#D4D4D4' },
});

export const DEFAULT_THEME_PREVIEW_HTML = `<header class="site-header"><div class="site-header-inner"><a class="site-brand" href="#"><span class="brand-glyph">φ</span><span>Философия<small style="display:block;color:var(--muted);font:11px var(--sans)">Текстове и идеи</small></span></a><nav id="site-nav"><a href="#" aria-current="page">Начало</a><a href="#">Теми</a><a href="#">За проекта</a></nav><button class="theme-toggle" data-preview-theme-toggle aria-label="Смени темата">☾</button></div></header><main id="site-content"><article><header class="article-header"><div class="article-eyebrow">Идеи · Философия</div><h1 class="article-title">Мисленето като път към свободата</h1><p class="article-summary">Кратко въведение, което показва заглавие, подзаглавие и типографията на избраната тема.</p></header><div class="article-body"><p>Философията започва с въпрос. Тя ни помага да подреждаме понятията, да проверяваме основанията си и да виждаме света от нова перспектива.</p><h2>Яснота и съмнение</h2><p>Добрата идея има нужда от спокойно пространство. Цветовете, разстоянията и шрифтовете трябва да помагат на читателя да следва мисълта.</p><blockquote>„Неизследваният живот не заслужава да бъде живян.“</blockquote><div class="preview-card"><h3>Картичка за съдържание</h3><p>Този блок показва граници, фон, сенки и оформление на вложено съдържание.</p><a class="preview-button" href="#">Примерен бутон</a></div><p>Това е още един параграф с <a href="#">примерна връзка</a>, списък с маркери и различни нива на контраст.</p><ul><li>Основен текст и акцент</li><li>Фон и повърхност на карта</li><li>Рамки и второстепенен текст</li></ul></div></article></main><footer class="site-footer"><div class="site-footer-inner"><span>φ Място за текстове и идеи.</span><span>Философия · Преглед на тема</span></div></footer>`;
export const DEFAULT_THEME_PREVIEW_JS = `document.querySelector('[data-preview-theme-toggle]')?.addEventListener('click', () => {\n  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';\n  document.documentElement.dataset.theme = next;\n});`;

function splitHtmlAndCss(raw) {
  const source = String(raw || '');
  const styleMatch = source.match(/<style(?:\s+data-cms-style)?[^>]*>([\s\S]*?)<\/style>/i);
  const cssPart = styleMatch ? styleMatch[1] : '';
  const htmlPart = source.replace(/<style(?:\s+data-cms-style)?[^>]*>[\s\S]*?<\/style>/gi, '');
  return { htmlPart, cssPart };
}

function combineHtmlAndCss(htmlPart, cssPart) {
  const cleanCss = String(cssPart ?? '');
  const cleanHtml = String(htmlPart ?? '');
  if (!cleanCss.trim()) return cleanHtml;
  return `<style data-cms-style>\n${cleanCss}\n</style>\n${cleanHtml}`;
}

function detectLang(filename) {
  const ext = filename.split('.').pop()?.toLowerCase();
  if (ext === 'css') return 'css';
  if (ext === 'json') return 'json';
  if (ext === 'js' || ext === 'jsx') return 'javascript';
  if (ext === 'md') return 'markdown';
  return 'html';
}

const ANSI_COLORS = ['#0c0c0c', '#c50f1f', '#13a10e', '#c19c00', '#0037da', '#881798', '#3a96dd', '#cccccc'];
const ANSI_BRIGHT_COLORS = ['#767676', '#e74856', '#16c60c', '#f9f1a5', '#3b78ff', '#b4009e', '#61d6d6', '#f2f2f2'];

function ansi256Color(value) {
  const index = Number(value);
  if (!Number.isFinite(index) || index < 0 || index > 255) return undefined;
  if (index < 8) return ANSI_COLORS[index];
  if (index < 16) return ANSI_BRIGHT_COLORS[index - 8];
  if (index < 232) {
    const levels = [0, 95, 135, 175, 215, 255];
    const colorIndex = index - 16;
    return `rgb(${levels[Math.floor(colorIndex / 36)]}, ${levels[Math.floor((colorIndex % 36) / 6)]}, ${levels[colorIndex % 6]})`;
  }
  const gray = 8 + (index - 232) * 10;
  return `rgb(${gray}, ${gray}, ${gray})`;
}

function renderAnsiLine(line) {
  const chunks = [];
  const style = {};
  const pattern = /\x1B\[([\d;]*)m/g;
  let start = 0;
  let match;
  const saveText = (text) => {
    if (text) chunks.push({ text, style: { ...style } });
  };
  while ((match = pattern.exec(line))) {
    saveText(line.slice(start, match.index));
    const codes = (match[1] || '0').split(';').map((code) => Number(code || 0));
    for (let i = 0; i < codes.length; i += 1) {
      const code = codes[i];
      if (code === 0) { Object.keys(style).forEach((key) => delete style[key]); }
      else if (code === 1) style.fontWeight = '700';
      else if (code === 2) style.opacity = '0.72';
      else if (code === 3) style.fontStyle = 'italic';
      else if (code === 4) style.textDecoration = 'underline';
      else if (code === 22) { delete style.fontWeight; delete style.opacity; }
      else if (code === 23) delete style.fontStyle;
      else if (code === 24) delete style.textDecoration;
      else if (code === 39) delete style.color;
      else if (code === 49) delete style.backgroundColor;
      else if (code >= 30 && code <= 37) style.color = ANSI_COLORS[code - 30];
      else if (code >= 90 && code <= 97) style.color = ANSI_BRIGHT_COLORS[code - 90];
      else if (code >= 40 && code <= 47) style.backgroundColor = ANSI_COLORS[code - 40];
      else if (code >= 100 && code <= 107) style.backgroundColor = ANSI_BRIGHT_COLORS[code - 100];
      else if ((code === 38 || code === 48) && codes[i + 1] === 5 && codes[i + 2] !== undefined) {
        style[code === 38 ? 'color' : 'backgroundColor'] = ansi256Color(codes[i + 2]);
        i += 2;
      } else if ((code === 38 || code === 48) && codes[i + 1] === 2 && codes[i + 4] !== undefined) {
        const [red, green, blue] = codes.slice(i + 2, i + 5).map((part) => Math.max(0, Math.min(255, part)));
        style[code === 38 ? 'color' : 'backgroundColor'] = `rgb(${red}, ${green}, ${blue})`;
        i += 4;
      }
    }
    start = pattern.lastIndex;
  }
  saveText(line.slice(start));
  return chunks.map((chunk, index) => Object.keys(chunk.style).length
    ? <span key={index} style={chunk.style}>{chunk.text}</span>
    : <React.Fragment key={index}>{chunk.text}</React.Fragment>);
}

const DEFAULT_EXTENSIONS = [
  { id: 'prettier', name: 'Prettier - Code formatter', publisher: 'esbenp', desc: 'Автоматично форматиране на HTML, CSS и JSON.', installed: true },
  { id: 'wordcount', name: 'Word Count & Stats', publisher: 'philosophy', desc: 'Показва броя думи и символи в Status Bar-а.', installed: true },
  { id: 'snippets', name: 'Philosophy Snippets', publisher: 'philosophy', desc: 'Готови философски блокове, цитати и секции.', installed: true },
  { id: 'brackets', name: 'Bracket Pair Colorizer', publisher: 'vscode', desc: 'Цветно оцветяване на скоби и нива.', installed: true },
  { id: 'minimap', name: 'Code Minimap Pro', publisher: 'vscode', desc: 'Навигационна карта на кода отдясно.', installed: true },
  { id: 'indent', name: 'Indent Rainbow & Guides', publisher: 'oderwat', desc: 'Водещи линии за отстъпите в кода.', installed: true },
  { id: 'emmet', name: 'Emmet Live', publisher: 'vscode', desc: 'Бързо писане на HTML и CSS съкращения.', installed: false },
  { id: 'theme-hc', name: 'High Contrast Plus', publisher: 'vscode', desc: 'Повишен контраст за по-ясна четливост.', installed: false },
];

const SNIPPETS = [
  {
    name: 'Философски цитат',
    lang: 'html',
    code: `<blockquote class="quote-box">\n  <p>„Мъдростта започва с учудването.“</p>\n  <footer>— Аристотел</footer>\n</blockquote>\n`,
  },
  {
    name: 'Две колони (Grid)',
    lang: 'html',
    code: `<section style="display:grid;grid-template-columns:1fr 1fr;gap:24px">\n  <div><h3>Теза</h3><p>Описание...</p></div>\n  <div><h3>Антитеза</h3><p>Описание...</p></div>\n</section>\n`,
  },
  {
    name: 'Карта с акцент (CSS)',
    lang: 'css',
    code: `.philosophy-card {\n  padding: 24px;\n  border-radius: 12px;\n  border: 1px solid #e4e1d6;\n  background: #ffffff;\n}\n`,
  },
];

export default function VsCodeIde({
  mode = 'page', // 'page' | 'theme' | 'template'
  value = '',
  onChange = () => {},
  meta,
  onMetaChange,
  height = 'calc(100vh - 130px)',
  isStandalone = false,
  siteTheme = 'light',
  onSiteThemeChange,
  siteBackground = { light: '#faf8f3', dark: '#121519' },
  pagePreviewHtml = '',
  fontConfig = { families: ['DM Sans', 'Cormorant Garamond', 'Manrope'], body: 'DM Sans', heading: 'Cormorant Garamond' },
  themeSources = {},
  onThemeSourcesChange = () => {},
}) {
  const isSingleCss = mode === 'theme';
  const isSingleHtml = mode === 'template';
  const monacoEditorRef = useRef(null);
  const linuxRef = useRef({ vm: null, fs: new MemoryFs(), booting: null, shell: null, shellBooting: null });
  const terminalLineRef = useRef('');
  const terminalPartialDisplayedRef = useRef(false);
  const terminalScrollRef = useRef(null);
  const syncingLinuxRef = useRef(false);
  const monacoProvidersRef = useRef([]);

  const parsed = useMemo(() => splitHtmlAndCss(value), [value]);

  const [extraFiles, setExtraFiles] = useState([
    { id: 'README.md', name: 'README.md', folder: 'root', lang: 'markdown', content: '# Philosophy CMS\n\nРаботно пространство в VS Code Web.\n' },
    { id: 'package.json', name: 'package.json', folder: 'root', lang: 'json', content: '{\n  "name": "philosophy-cms",\n  "version": "1.0.0"\n}\n' },
  ]);
  const [folders, setFolders] = useState(['src', 'styles', 'components']);
  const [collapsedFolders, setCollapsedFolders] = useState({});

  const coreFiles = useMemo(() => {
    if (isSingleCss) return [
      { id: 'theme.css', name: 'theme.css', lang: 'css', folder: 'styles' },
      { id: 'preview.html', name: 'preview.html', lang: 'html', folder: 'src' },
      { id: 'preview.js', name: 'preview.js', lang: 'javascript', folder: 'src' },
    ];
    if (isSingleHtml) return [{ id: 'template.html', name: 'template.html', lang: 'html', folder: 'src' }];
    return [
      { id: 'page.html', name: 'page.html', lang: 'html', folder: 'src' },
      { id: 'styles.css', name: 'styles.css', lang: 'css', folder: 'styles' },
      { id: 'meta.json', name: 'meta.json', lang: 'json', folder: 'src' },
    ];
  }, [isSingleCss, isSingleHtml]);

  const allFiles = useMemo(() => [...coreFiles, ...extraFiles], [coreFiles, extraFiles]);

  const [openTabs, setOpenTabs] = useState(() => coreFiles.map((f) => f.id));
  const [activeFile, setActiveFile] = useState(() => coreFiles[0].id);
  const [activity, setActivity] = useState('explorer'); // explorer | search | extensions | snippets
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewSource, setPreviewSource] = useState('preview');
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [localSiteTheme, setLocalSiteTheme] = useState(() => localStorage.getItem('cms-site-theme-preview') || 'light');
  const activeSiteTheme = onSiteThemeChange ? siteTheme : localSiteTheme;
  const toggleSiteTheme = () => {
    const next = activeSiteTheme === 'dark' ? 'light' : 'dark';
    if (onSiteThemeChange) onSiteThemeChange(next);
    else { setLocalSiteTheme(next); localStorage.setItem('cms-site-theme-preview', next); }
  };
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState('terminal'); // problems | output | terminal
  const [panelHeight, setPanelHeight] = useState(() => {
    const saved = Number(localStorage.getItem('philosophy-ide-panel-height'));
    return Number.isFinite(saved) && saved >= 100 ? Math.min(saved, 600) : 190;
  });
  const panelDragRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [vimMode, setVimMode] = useState(() => localStorage.getItem('philosophy-ide-vim') === 'true');
  const vimStatusRef = useRef(null);
  const vimBindingRef = useRef(null);
  useEffect(() => () => {
    vimBindingRef.current?.dispose();
    monacoProvidersRef.current.forEach((provider) => provider.dispose?.());
    monacoProvidersRef.current = [];
  }, []);
  const [wordWrap, setWordWrap] = useState('on');
  const [syntaxHighlighting, setSyntaxHighlighting] = useState(() => localStorage.getItem('philosophy-ide-syntax-colors') !== 'false');
  const [zoomPct, setZoomPct] = useState(100);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [extensions, setExtensions] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('vsc-extensions') || 'null');
      return Array.isArray(saved) ? saved : DEFAULT_EXTENSIONS;
    } catch {
      return DEFAULT_EXTENSIONS;
    }
  });
  const [detachedPreview, setDetachedPreview] = useState(false);
  const [termLines, setTermLines] = useState(['Debian Linux терминал · работна папка /work']);
  const [termInput, setTermInput] = useState('');
  const terminalCommandHistoryRef = useRef([]);
  const terminalHistoryIndexRef = useRef(0);
  const terminalHistoryDraftRef = useRef('');

  useEffect(() => {
    if (!panelOpen || panelTab !== 'terminal') return;
    const viewport = terminalScrollRef.current;
    if (viewport) viewport.scrollTop = viewport.scrollHeight;
  }, [termLines, panelOpen, panelTab]);

  useEffect(() => {
    const move = (event) => {
      if (!panelDragRef.current) return;
      const { y, height } = panelDragRef.current;
      const next = Math.max(100, Math.min(window.innerHeight * 0.7, height + y - event.clientY));
      setPanelHeight(next);
      localStorage.setItem('philosophy-ide-panel-height', String(Math.round(next)));
    };
    const up = () => { panelDragRef.current = null; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, []);

  const isExtEnabled = (id) => extensions.find((e) => e.id === id)?.installed ?? true;

  const fileContents = useMemo(() => {
    const map = {};
    extraFiles.forEach((f) => {
      map[f.id] = f.content;
    });
    if (isSingleCss) {
      map['theme.css'] = value || '';
      map['preview.html'] = themeSources.html ?? DEFAULT_THEME_PREVIEW_HTML;
      map['preview.js'] = themeSources.js ?? DEFAULT_THEME_PREVIEW_JS;
    } else if (isSingleHtml) {
      map['template.html'] = value || '';
    } else {
      map['page.html'] = parsed.htmlPart;
      map['styles.css'] = parsed.cssPart;
      map['meta.json'] = JSON.stringify(
        {
          title: meta?.title || '',
          slug: meta?.slug || '',
          template: meta?.template || 'Default',
          status: meta?.status ? 'published' : 'draft',
          summary: meta?.summary || '',
        },
        null,
        2
      );
    }
    return map;
  }, [isSingleCss, isSingleHtml, value, parsed, meta, extraFiles, themeSources]);

  function handleCodeChange(nextVal) {
    const val = nextVal ?? '';
    const extra = extraFiles.find((f) => f.id === activeFile);
    if (extra) {
      setExtraFiles((prev) => prev.map((f) => (f.id === activeFile ? { ...f, content: val } : f)));
      return;
    }
    if (isSingleCss && activeFile === 'theme.css') {
      onChange(val);
      return;
    }
    if (isSingleCss && (activeFile === 'preview.html' || activeFile === 'preview.js')) {
      onThemeSourcesChange({ ...themeSources, [activeFile === 'preview.html' ? 'html' : 'js']: val });
      return;
    }
    if (isSingleHtml) { onChange(val); return; }
    if (activeFile === 'page.html') {
      onChange(combineHtmlAndCss(val, parsed.cssPart));
    } else if (activeFile === 'styles.css') {
      onChange(combineHtmlAndCss(parsed.htmlPart, val));
    } else if (activeFile === 'meta.json' && onMetaChange) {
      try {
        const nextMeta = JSON.parse(val);
        onMetaChange({
          ...(nextMeta.title !== undefined ? { title: String(nextMeta.title) } : {}),
          ...(nextMeta.slug !== undefined ? { slug: String(nextMeta.slug) } : {}),
          ...(nextMeta.template !== undefined ? { template: String(nextMeta.template) } : {}),
          ...(nextMeta.summary !== undefined ? { summary: String(nextMeta.summary) } : {}),
          ...(nextMeta.status !== undefined ? { status: nextMeta.status === 'published' } : {}),
        });
      } catch {}
    }
  }

  function openFile(id) {
    if (!openTabs.includes(id)) setOpenTabs((prev) => [...prev, id]);
    setActiveFile(id);
  }

  function closeTab(e, id) {
    e.stopPropagation();
    const next = openTabs.filter((t) => t !== id);
    if (!next.length) return;
    setOpenTabs(next);
    if (activeFile === id) setActiveFile(next[next.length - 1]);
  }

  function createNewFile(targetFolder = 'src') {
    const name = prompt('Име на новия файл (напр. hero.html, custom.css, notes.md):');
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (allFiles.some((f) => f.id === clean)) {
      openFile(clean);
      return;
    }
    const newFile = { id: clean, name: clean, folder: targetFolder, lang: detectLang(clean), content: '' };
    setExtraFiles((prev) => [...prev, newFile]);
    openFile(clean);
  }

  function createNewFolder() {
    const name = prompt('Име на новата папка:');
    if (!name || !name.trim()) return;
    const clean = name.trim();
    if (!folders.includes(clean)) setFolders((prev) => [...prev, clean]);
  }

  function deleteExtraFile(id) {
    setExtraFiles((prev) => prev.filter((f) => f.id !== id));
    const nextTabs = openTabs.filter((t) => t !== id);
    if (nextTabs.length) {
      setOpenTabs(nextTabs);
      if (activeFile === id) setActiveFile(nextTabs[0]);
    }
  }

  function formatCurrentFile() {
    if (!isExtEnabled('prettier')) return;
    monacoEditorRef.current?.getAction('editor.action.formatDocument')?.run();
  }

  function downloadFile(filename, content) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function runTerminalCmd(e) {
    e.preventDefault();
    const cmd = termInput.trim();
    if (!cmd) return;
    terminalCommandHistoryRef.current.push(cmd);
    terminalHistoryIndexRef.current = terminalCommandHistoryRef.current.length;
    terminalHistoryDraftRef.current = '';
    setTermInput('');
    if (cmd === 'clear') {
      setTermLines([]);
      return;
    }
    setTermLines((prev) => [...prev, `user@philosophy:/work$ ${cmd}`]);
    try {
      let vm = linuxRef.current.vm;
      if (!vm) {
        linuxRef.current.booting ||= (async () => {
          const imageUrl = new URL(`${import.meta.env.BASE_URL}terminal/debian.erofs`, document.baseURI);
          setTermLines((prev) => [...prev, 'Изтеглям Debian образа за локалното стартиране…']);
          const response = await fetch(imageUrl, { cache: 'force-cache' });
          if (!response.ok) throw new Error(`Debian образът не се зареди (${response.status}).`);
          const image = new Uint8Array(await response.arrayBuffer());
          if (!image.byteLength || image.byteLength % 512 !== 0) throw new Error('Debian образът е непълен или невалиден.');
          const imageDisk = {
            size: image.byteLength,
            readOnly: true,
            flags: 1,
            read(offset, views) {
              let position = offset;
              for (const view of views) {
                const end = position + view.byteLength;
                if (position < 0 || end > image.byteLength) throw new RangeError('Четенето излиза извън Debian образа.');
                view.set(image.subarray(position, end));
                position = end;
              }
            },
          };
          return createKernel({
            distro: imageDisk,
            mounts: { '/work': linuxRef.current.fs },
            net: fetchRoutes(wispBackend('wss://wisp.unkernel.dev:6680/'), {
              'deb.debian.org': `${API || 'https://philosophy-cms-api.mamanamiki.workers.dev'}/api/debian-mirror`,
            }),
            memoryMiB: 1024,
          });
        })();
        vm = await linuxRef.current.booting;
        linuxRef.current.vm = vm;
        linuxRef.current.booting = null;
        setTermLines((prev) => [...prev, 'Debian стартира. IDE файловете са налични в /work.']);
      }
      if (!linuxRef.current.shell) {
        linuxRef.current.shellBooting ||= vm.spawn(undefined, undefined, { cols: 100, rows: 24 });
        const shell = await linuxRef.current.shellBooting;
        linuxRef.current.shell = shell;
        linuxRef.current.shellBooting = null;
        const reader = shell.output.getReader();
        const decoder = new TextDecoder();
        (async () => {
          try {
            while (true) {
              const { value: chunk, done } = await reader.read();
              if (done) break;
              const text = decoder.decode(chunk, { stream: true })
                .replace(/\x1B\][^\x07]*(?:\x07|\x1B\\)/g, '')
                .replace(/\x1B\[(?![\d;]*m)[0-?]*[ -/]*[@-~]/g, '')
                .replace(/\x1B(?!\[)[@-_]/g, '')
                .replace(/[\x00-\x08\x0B\x0C\x0E-\x1A\x1C-\x1F\x7F]/g, '');
              if (!text) continue;
              const completed = [];
              for (const char of text) {
                if (char === '\r') {
                  if (terminalLineRef.current) completed.push(terminalLineRef.current);
                  terminalLineRef.current = '';
                }
                else if (char === '\n') {
                  if (terminalLineRef.current) completed.push(terminalLineRef.current);
                  terminalLineRef.current = '';
                } else terminalLineRef.current += char;
              }
              if (completed.length || terminalLineRef.current || terminalPartialDisplayedRef.current) {
                const hadPartial = terminalPartialDisplayedRef.current;
                const currentLine = terminalLineRef.current;
                terminalPartialDisplayedRef.current = Boolean(currentLine);
                setTermLines((prev) => {
                  const base = hadPartial ? prev.slice(0, -1) : prev;
                  const next = [...base, ...completed];
                  if (currentLine) next.push(currentLine);
                  return next.slice(-500);
                });
              }
            }
          } catch (error) { setTermLines((prev) => [...prev, `Терминалът приключи: ${error.message}`]); }
        })();
        await shell.write('cd /work && clear\n');
      }
      await linuxRef.current.shell.write(`${cmd}\n`);
    } catch (error) { setTermLines((prev) => [...prev, `Debian: ${error.message}`]); linuxRef.current.booting = null; linuxRef.current.shellBooting = null; }
  }

  const activeMeta = allFiles.find((f) => f.id === activeFile) || allFiles[0];
  const currentText = fileContents[activeFile] || '';
  useEffect(() => {
    syncingLinuxRef.current = true;
    for (const [path, content] of Object.entries(fileContents)) {
      linuxRef.current.fs.writeFile(`/${path.replace(/^\/+|\.\.\//g, '')}`, String(content));
    }
    queueMicrotask(() => { syncingLinuxRef.current = false; });
  }, [fileContents]);
  useEffect(() => linuxRef.current.fs.onChange(({ type: changeType, path }) => {
    if (syncingLinuxRef.current || !['write', 'truncate', 'create'].includes(changeType)) return;
    const name = path.replace(/^\//, '');
    const text = linuxRef.current.fs.readText(path);
    if (isSingleCss && name === 'theme.css') onChange(text);
    else if (isSingleCss && name === 'preview.html') onThemeSourcesChange((current) => ({ ...current, html: text }));
    else if (isSingleCss && name === 'preview.js') onThemeSourcesChange((current) => ({ ...current, js: text }));
    else if (isSingleHtml && name === 'template.html') onChange(text);
    else if (!isSingleCss && !isSingleHtml && name === 'page.html') onChange(combineHtmlAndCss(text, parsed.cssPart));
    else if (!isSingleCss && !isSingleHtml && name === 'styles.css') onChange(combineHtmlAndCss(parsed.htmlPart, text));
    else setExtraFiles((files) => files.map((file) => file.id === name ? { ...file, content: text } : file));
  }), [isSingleCss, isSingleHtml, onChange, onThemeSourcesChange, parsed]);
  const wordCount = useMemo(() => (currentText.trim() ? currentText.trim().split(/\s+/).length : 0), [currentText]);

  const previewDoc = useMemo(() => {
    const rawPaper = siteBackground?.[activeSiteTheme];
    const previewPaper = /^#[0-9a-f]{6}$/i.test(rawPaper || '') ? rawPaper : '#faf8f3';
    const bodyFont = fontConfig?.families?.includes(fontConfig?.body) ? fontConfig.body : 'DM Sans';
    const headingFont = fontConfig?.families?.includes(fontConfig?.heading) ? fontConfig.heading : 'Cormorant Garamond';
    const fontLinks = [...new Set([bodyFont, headingFont, ...(fontConfig?.families || [])])].map((family) => {
      const params = new URLSearchParams({ family: `${family}:wght@400;500;600;700`, display: 'swap' });
      return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${params}">`;
    }).join('');
    const previewThemeCss = `${SITE_THEME_PREVIEW_CSS}\n:root{--paper:${previewPaper};--sans:"${bodyFont}",sans-serif;--serif:"${headingFont}",Georgia,serif;--display:"${headingFont}",sans-serif} body{font-family:var(--sans)}`;
    if (!isSingleCss && !isSingleHtml && pagePreviewHtml) return pagePreviewHtml;
    if (isSingleCss) {
      const sampleHtml = themeSources.html ?? DEFAULT_THEME_PREVIEW_HTML;
      const sampleJs = themeSources.js ?? DEFAULT_THEME_PREVIEW_JS;
      return `<!doctype html><html lang="bg" data-theme="${activeSiteTheme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Преглед на тема</title>${fontLinks}<style>${previewThemeCss}\n*{box-sizing:border-box}body{padding:0;font-family:var(--sans)}.site-header{position:sticky;top:0;background:color-mix(in srgb,var(--paper) 90%,transparent);border-bottom:1px solid var(--line)}.site-header-inner,.site-footer-inner,#site-content{width:min(100% - 48px,1040px);margin:auto}.site-header-inner{min-height:72px;display:flex;align-items:center;justify-content:space-between;gap:20px}.site-brand{display:flex;align-items:center;gap:10px;color:var(--ink);font:700 22px var(--serif);text-decoration:none}.brand-glyph{display:grid;place-items:center;width:34px;height:34px;border:1px solid var(--accent);border-radius:50%;color:var(--accent);background:var(--accent-soft)}#site-nav{display:flex;gap:6px;flex-wrap:wrap}#site-nav a{padding:7px 12px;color:var(--muted);text-decoration:none;border-radius:20px;font-size:13px}#site-nav a[aria-current=page]{color:var(--accent);background:var(--accent-soft)}#site-content{padding-block:58px 72px}.article-header{max-width:760px;margin:0 auto 34px}.article-eyebrow{color:var(--accent);font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}.article-title{font:600 clamp(38px,6vw,64px)/1.04 var(--serif);letter-spacing:-.03em;margin:12px 0}.article-summary{color:var(--muted);font:400 19px/1.6 var(--serif)}.article-body{max-width:760px;margin:auto;color:var(--ink-soft);font:17px/1.85 var(--sans)}.article-body h2,.article-body h3{color:var(--ink);font-family:var(--serif);line-height:1.2}.article-body h2{font-size:32px;margin-top:1.6em}.article-body a{color:var(--accent)}.article-body blockquote{margin:28px 0;padding:16px 22px;border-left:3px solid var(--accent);background:var(--accent-soft);color:var(--ink);font:italic 20px/1.6 var(--serif)}.preview-card{padding:20px;border:1px solid var(--line);border-radius:14px;background:var(--paper-elevated);box-shadow:var(--shadow-sm)}.preview-button{display:inline-block;padding:10px 16px;border-radius:8px;background:var(--accent);color:var(--paper-elevated)!important;text-decoration:none}.site-footer{border-top:1px solid var(--line);padding:24px 0;color:var(--muted)}.site-footer-inner{display:flex;justify-content:space-between;gap:12px}</style>${value || ''}</head><body>${sampleHtml}<script>${sampleJs.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
    }
    if (isSingleHtml) {
      const doc = (value || '')
        .replaceAll('{{title}}', 'Заглавие на страницата')
        .replaceAll('{{summary}}', 'Кратко описание на философския текст.')
        .replaceAll('{{content}}', '<p>Основно съдържание на статията...</p>');
      if (/<html\b/i.test(doc)) {
        const themed = doc.replace(/<html\b([^>]*)>/i, (_, attrs) => `<html${attrs.replace(/\sdata-theme=(['"])[^'"]*\1/i, '')} data-theme="${activeSiteTheme}">`);
        return /<head\b[^>]*>/i.test(themed) ? themed.replace(/<head\b[^>]*>/i, (head) => `${head}<style>${previewThemeCss}</style>`) : themed.replace(/<html\b[^>]*>/i, (html) => `${html}<head><style>${previewThemeCss}</style></head>`);
      }
      return `<!doctype html><html data-theme="${activeSiteTheme}"><head><style>${previewThemeCss}</style></head><body>${doc}</body></html>`;
    }
    return `<!doctype html><html data-theme="${activeSiteTheme}"><head><meta charset="utf-8"><style>${previewThemeCss}\n${parsed.cssPart}</style></head><body>${parsed.htmlPart}</body></html>`;
  }, [isSingleCss, isSingleHtml, value, parsed, activeSiteTheme, siteBackground?.light, siteBackground?.dark, fontConfig?.families, fontConfig?.body, fontConfig?.heading, themeSources.html, themeSources.js, pagePreviewHtml]);

  const previewSourceText = useMemo(() => {
    if (previewSource === 'css') return value || '/* Напиши CSS в theme.css — промените се виждат веднага в прегледа. */';
    if (previewSource === 'html') return themeSources.html ?? DEFAULT_THEME_PREVIEW_HTML;
    if (previewSource === 'js') return themeSources.js ?? DEFAULT_THEME_PREVIEW_JS;
    return '';
  }, [previewSource, previewDoc, value]);

  const diagnostics = useMemo(() => {
    const issues = [];
    const htmlStr = fileContents['page.html'] || fileContents['template.html'] || '';
    if (htmlStr.includes('<script')) {
      issues.push({ type: 'warning', file: activeFile, msg: 'Открит е <script> таг — ще бъде премахнат при публикуване от защитния филтър.' });
    }
    if (mode === 'page' && !meta?.title?.trim()) {
      issues.push({ type: 'warning', file: 'meta.json', msg: 'Липсва заглавие на страницата.' });
    }
    return issues;
  }, [fileContents, activeFile, mode, meta]);

  const searchMatches = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return Object.entries(fileContents)
      .filter(([, txt]) => txt.toLowerCase().includes(q))
      .map(([fileId, txt]) => {
        const lines = txt.split('\n');
        const idx = lines.findIndex((l) => l.toLowerCase().includes(q));
        return { fileId, line: idx + 1, preview: lines[idx]?.trim().slice(0, 60) || '' };
      });
  }, [searchQuery, fileContents]);

  const fileIcon = (lang) => {
    if (lang === 'html') return <span className="vsc-ficon html">&lt;&gt;</span>;
    if (lang === 'css') return <span className="vsc-ficon css">#</span>;
    if (lang === 'markdown') return <span className="vsc-ficon md">M↓</span>;
    if (lang === 'javascript') return <span className="vsc-ficon js">JS</span>;
    return <span className="vsc-ficon json">{'{}'}</span>;
  };

  return (
    <div
      className="vsc-workbench"
      style={{ height }}
      onClick={() => ctxMenu && setCtxMenu(null)}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          setSidebarOpen((s) => !s);
        } else if ((e.ctrlKey || e.metaKey) && e.key === '`') {
          e.preventDefault();
          setPanelOpen((p) => !p);
          setPanelTab('terminal');
        }
      }}
    >
      {/* Authentic VS Code Top Menu & Command Bar */}
      <div className="vsc-titlebar">
        <div className="vsc-menubar">
          <span className="vsc-logo-badge" title="Visual Studio Code Web">
            <i className="fa-solid fa-code" />
          </span>
          <button type="button" onClick={() => createNewFile('src')}>File</button>
          <button type="button" onClick={formatCurrentFile}>Edit</button>
          <button type="button" onClick={() => setSidebarOpen(!sidebarOpen)}>View</button>
          <button type="button" onClick={() => setPanelOpen(!panelOpen)}>Terminal</button>
        </div>

        <button
          type="button"
          className="vsc-command-bar"
          onClick={() => setPaletteOpen(!paletteOpen)}
          title="Отвори командна палитра"
        >
          <i className="fa-solid fa-magnifying-glass" />
          <span>philosophy-cms — {activeFile}</span>
        </button>

        <div className="vsc-title-actions">
          <button
            type="button"
            className="vsc-newtab-btn"
            title="Отвори проекта директно в истинския vscode.dev"
            onClick={() => window.open('https://vscode.dev/github/SpaceRocketSci/philosophy', '_blank', 'noopener')}
          >
            <i className="fa-solid fa-code" />
            <span>vscode.dev</span>
          </button>
          {!isStandalone && (
            <button
              type="button"
              className="vsc-newtab-btn"
              title="Отвори VS Code в нов таб на браузъра"
              onClick={() => {
                const url = `${window.location.origin}${window.location.pathname}?ide=1`;
                window.open(url, '_blank', 'noopener');
              }}
            >
              <i className="fa-solid fa-arrow-up-right-from-square" />
              <span>Нов таб</span>
            </button>
          )}
          <button
            type="button"
            className={`vsc-title-btn ${sidebarOpen ? 'active' : ''}`}
            title="Покажи/скрий страничен панел"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <i className="fa-solid fa-table-columns" />
          </button>
          <button
            type="button"
            className={`vsc-title-btn ${panelOpen ? 'active' : ''}`}
            title="Покажи/скрий терминал"
            onClick={() => setPanelOpen(!panelOpen)}
          >
            <i className="fa-solid fa-terminal" />
          </button>
          <button
            type="button"
            className={`vsc-title-btn ${previewOpen ? 'active' : ''}`}
            title="Разделен преглед (Live Preview)"
            onClick={() => setPreviewOpen(!previewOpen)}
          >
            <i className="fa-solid fa-eye" />
          </button>
          {(mode === 'page' || mode === 'theme') && <button type="button" className="vsc-title-btn" title={`Преглед на сайта: ${activeSiteTheme === 'dark' ? 'тъмна' : 'светла'} тема`} aria-label="Смени темата на сайта в IDE прегледа" onClick={toggleSiteTheme}>
            <i className={`fa-solid ${activeSiteTheme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          </button>}
        </div>
      </div>

      {/* Command Palette */}
      {paletteOpen && (
        <div className="vsc-palette-backdrop" onMouseDown={() => setPaletteOpen(false)}>
          <div className="vsc-palette" onMouseDown={(e) => e.stopPropagation()}>
            <input
              autoFocus
              placeholder="Търси файл или команда..."
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
            />
            <div className="vsc-palette-list">
              {allFiles
                .filter((f) => f.name.toLowerCase().includes(paletteQuery.toLowerCase()))
                .map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      openFile(f.id);
                      setPaletteOpen(false);
                    }}
                  >
                    {fileIcon(f.lang)}
                    <span>{f.name}</span>
                    <small>{f.folder}/</small>
                  </button>
                ))}
              <button
                type="button"
                onClick={() => {
                  setPaletteOpen(false);
                  createNewFile('src');
                }}
              >
                <i className="fa-solid fa-file-circle-plus" />
                <span>File: New File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  formatCurrentFile();
                  setPaletteOpen(false);
                }}
              >
                <i className="fa-solid fa-wand-magic-sparkles" />
                <span>Format Document</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workbench Area */}
      <div className="vsc-main">
        {/* Activity Bar */}
        <div className="vsc-activity-bar">
          {[
            ['explorer', 'fa-copy', 'Файлове (Explorer)'],
            ['search', 'fa-magnifying-glass', 'Търсене'],
            ['extensions', 'fa-puzzle-piece', 'Разширения (Extensions)'],
            ...(isExtEnabled('snippets') ? [['snippets', 'fa-cubes', 'Снипети']] : []),
          ].map(([id, icon, title]) => (
            <button
              key={id}
              type="button"
              className={`vsc-act-btn ${sidebarOpen && activity === id ? 'active' : ''}`}
              title={title}
              onClick={() => {
                if (sidebarOpen && activity === id) setSidebarOpen(false);
                else {
                  setActivity(id);
                  setSidebarOpen(true);
                }
              }}
            >
              <i className={`fa-solid ${icon}`} />
            </button>
          ))}
        </div>

        {/* Primary Side Bar */}
        {sidebarOpen && (
          <aside className="vsc-sidebar">
            {activity === 'explorer' && (
              <>
                <div className="vsc-sidebar-header">
                  <span>EXPLORER</span>
                  <div className="vsc-explorer-actions">
                    <button type="button" title="Нов файл" onClick={() => createNewFile('src')}>
                      <i className="fa-solid fa-file-circle-plus" />
                    </button>
                    <button type="button" title="Нова папка" onClick={createNewFolder}>
                      <i className="fa-solid fa-folder-plus" />
                    </button>
                  </div>
                </div>
                <div className="vsc-tree-scroll">
                  <div className="vsc-tree-folder">
                    <i className="fa-solid fa-chevron-down" />
                    <span>PHILOSOPHY-CMS</span>
                  </div>

                  {folders.map((folder) => {
                    const folderFiles = allFiles.filter((f) => f.folder === folder);
                    const isCollapsed = !!collapsedFolders[folder];
                    return (
                      <div key={folder} className="vsc-folder-group">
                        <button
                          type="button"
                          className="vsc-tree-subfolder"
                          onClick={() =>
                            setCollapsedFolders((prev) => ({ ...prev, [folder]: !prev[folder] }))
                          }
                        >
                          <i className={`fa-solid fa-chevron-${isCollapsed ? 'right' : 'down'}`} />
                          <i className="fa-regular fa-folder" />
                          <span>{folder}</span>
                        </button>
                        {!isCollapsed &&
                          folderFiles.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              className={`vsc-tree-file nested ${activeFile === f.id ? 'active' : ''}`}
                              onClick={() => openFile(f.id)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                openFile(f.id);
                                setCtxMenu({ x: e.clientX, y: e.clientY, file: f });
                              }}
                            >
                              {fileIcon(f.lang)}
                              <span>{f.name}</span>
                            </button>
                          ))}
                      </div>
                    );
                  })}

                  {allFiles
                    .filter((f) => f.folder === 'root')
                    .map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`vsc-tree-file ${activeFile === f.id ? 'active' : ''}`}
                        onClick={() => openFile(f.id)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openFile(f.id);
                          setCtxMenu({ x: e.clientX, y: e.clientY, file: f });
                        }}
                      >
                        {fileIcon(f.lang)}
                        <span>{f.name}</span>
                      </button>
                    ))}
                </div>
              </>
            )}

            {activity === 'search' && (
              <>
                <div className="vsc-sidebar-header">
                  <span>SEARCH</span>
                </div>
                <div className="vsc-search-box">
                  <input
                    placeholder="Търси в кода..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="vsc-search-results">
                  {searchMatches.map((m, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className="vsc-search-hit"
                      onClick={() => openFile(m.fileId)}
                    >
                      <strong>
                        {m.fileId}:{m.line}
                      </strong>
                      <small>{m.preview}</small>
                    </button>
                  ))}
                  {searchQuery && !searchMatches.length && (
                    <p className="vsc-muted-note">Няма намерени съвпадения.</p>
                  )}
                </div>
              </>
            )}

            {activity === 'extensions' && (
              <>
                <div className="vsc-sidebar-header">
                  <span>EXTENSIONS</span>
                </div>
                <div className="vsc-ext-list">
                  {extensions.map((ext) => (
                    <div key={ext.id} className="vsc-ext-card">
                      <div className="vsc-ext-head">
                        <strong>{ext.name}</strong>
                        <small>{ext.publisher}</small>
                      </div>
                      <p>{ext.desc}</p>
                      <button
                        type="button"
                        className={`vsc-ext-btn ${ext.installed ? 'installed' : ''}`}
                        onClick={() =>
                          setExtensions((prev) => {
                            const next = prev.map((x) =>
                              x.id === ext.id ? { ...x, installed: !x.installed } : x
                            );
                            try {
                              localStorage.setItem('vsc-extensions', JSON.stringify(next));
                            } catch {}
                            return next;
                          })
                        }
                      >
                        {ext.installed ? 'Инсталирано ✓' : 'Инсталирай'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activity === 'snippets' && (
              <>
                <div className="vsc-sidebar-header">
                  <span>SNIPPETS</span>
                </div>
                <div className="vsc-snippets-list">
                  {SNIPPETS.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      className="vsc-snippet-item"
                      onClick={() => {
                        const targetFile =
                          s.lang === 'css' && !isSingleHtml
                            ? isSingleCss
                              ? 'theme.css'
                              : 'styles.css'
                            : coreFiles[0].id;
                        openFile(targetFile);
                        const prev = fileContents[targetFile] || '';
                        if (targetFile === 'page.html')
                          onChange(combineHtmlAndCss(prev + '\n' + s.code, parsed.cssPart));
                        else if (targetFile === 'styles.css')
                          onChange(combineHtmlAndCss(parsed.htmlPart, prev + '\n' + s.code));
                        else onChange(prev + '\n' + s.code);
                      }}
                    >
                      <strong>{s.name}</strong>
                      <small>{s.lang.toUpperCase()}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
          </aside>
        )}

        {/* Editor + Split Preview + Bottom Panel */}
        <div className="vsc-center-column">
          <div className="vsc-editor-split">
            <div className="vsc-editor-pane">
              {/* Tabs */}
              <div className="vsc-tabs">
                {openTabs.map((tabId) => {
                  const f = allFiles.find((x) => x.id === tabId) || allFiles[0];
                  return (
                    <div
                      key={tabId}
                      className={`vsc-tab ${activeFile === tabId ? 'active' : ''}`}
                      onClick={() => setActiveFile(tabId)}
                      role="button"
                      tabIndex={0}
                    >
                      {fileIcon(f.lang)}
                      <span>{f.name}</span>
                      {openTabs.length > 1 && (
                        <button
                          type="button"
                          className="vsc-tab-close"
                          onClick={(e) => closeTab(e, tabId)}
                          aria-label={`Затвори ${f.name}`}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  );
                })}
                  <div className="vsc-tabs-actions">
                  <button type="button" title="Покажи подсказки за код (Ctrl+Space)" onClick={() => monacoEditorRef.current?.getAction('editor.action.triggerSuggest')?.run()}>
                    <i className="fa-regular fa-lightbulb" />
                  </button>
                  <button type="button" title="Сгъни всички кодови секции" onClick={() => monacoEditorRef.current?.getAction('editor.foldAll')?.run()}>
                    <i className="fa-solid fa-compress" />
                  </button>
                  <button type="button" className={syntaxHighlighting ? 'active' : ''} title={syntaxHighlighting ? 'Изключи оцветяването на синтаксиса' : 'Включи оцветяването на синтаксиса'} aria-label={syntaxHighlighting ? 'Изключи оцветяването на синтаксиса' : 'Включи оцветяването на синтаксиса'} aria-pressed={syntaxHighlighting} onClick={() => { const next = !syntaxHighlighting; setSyntaxHighlighting(next); localStorage.setItem('philosophy-ide-syntax-colors', String(next)); }}>
                    <i className="fa-solid fa-palette" />
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(activeFile, currentText)}
                    title="Свали текущия файл"
                  >
                    <i className="fa-solid fa-download" />
                  </button>
                  {isExtEnabled('prettier') && (
                    <button type="button" onClick={formatCurrentFile} title="Форматирай документа (Prettier)">
                      <i className="fa-solid fa-wand-magic-sparkles" />
                    </button>
                  )}
                </div>
              </div>

              {/* Breadcrumbs */}
              <div className="vsc-breadcrumbs">
                <span>philosophy</span>
                <i className="fa-solid fa-chevron-right" />
                <span>{activeMeta.folder}</span>
                <i className="fa-solid fa-chevron-right" />
                <span className="current">{activeMeta.name}</span>
              </div>

              {/* Real VS Code Monaco Editor */}
              <div className="vsc-code-wrap">
                <Editor
                  height="100%"
                  path={activeFile}
                  language={activeMeta.lang}
                  value={currentText}
                  theme={syntaxHighlighting ? 'vs-dark' : 'philosophy-vs-dark-mono'}
                  onChange={handleCodeChange}
                  onMount={(editor, monaco) => {
                    monacoEditorRef.current = editor;
                    if (!monacoProvidersRef.current.length) {
                      const definitions = {
                        css: [
                          ['theme-colors', 'Цветови токени за тема', ':root {\n  --paper: #faf8f3;\n  --paper-elevated: #ffffff;\n  --ink: #1b1e1a;\n  --ink-soft: #40443d;\n  --muted: #73766c;\n  --line: #e4e1d6;\n  --accent: #9c4a31;\n  --accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);\n  --sage: #2e6650;\n  --serif: \'Cormorant Garamond\', Georgia, serif;\n  --sans: \'DM Sans\', sans-serif;\n}\n\n:root[data-theme="dark"] {\n  --paper: #121519;\n  --paper-elevated: #191d23;\n  --ink: #eef1f5;\n  --accent: #df9476;\n}\n'],
                          ['theme-region', 'CSS секция с region folding', '/* #region ${1:Секция} */\n$0\n/* #endregion */'],
                          ['theme-selector', 'Селектори на сайта', '.site-header {}\n.site-brand {}\n#site-nav {}\n#site-content {}\n.article-header {}\n.article-title {}\n.article-summary {}\n.article-body {}\n.site-footer {}\n'],
                        ],
                        html: [
                          ['theme-article', 'Структура на философска страница', '<article>\n  <header class="article-header">\n    <p class="article-eyebrow">${1:Тема}</p>\n    <h1 class="article-title">${2:Заглавие}</h1>\n    <p class="article-summary">${3:Кратко описание}</p>\n  </header>\n  <main class="article-body">\n    $0\n  </main>\n</article>'],
                          ['html-region', 'HTML секция с region folding', '<!-- #region ${1:Секция} -->\n$0\n<!-- #endregion -->'],
                        ],
                        javascript: [
                          ['theme-toggle', 'Примерен превключвател на тема', "document.querySelector('[data-preview-theme-toggle]')?.addEventListener('click', () => {\n  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';\n  document.documentElement.dataset.theme = next;\n});"],
                          ['js-region', 'JavaScript секция с region folding', '// #region ${1:Секция}\n$0\n// #endregion'],
                        ],
                      };
                      for (const [language, entries] of Object.entries(definitions)) {
                        monacoProvidersRef.current.push(monaco.languages.registerCompletionItemProvider(language, {
                          triggerCharacters: language === 'css' ? ['-', '.', '#'] : language === 'javascript' ? ['.', "'"] : ['<', '"'],
                          provideCompletionItems(model, position) {
                            const word = model.getWordUntilPosition(position);
                            const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, position.column);
                            return { suggestions: entries.map(([label, detail, insertText]) => ({ label, detail, kind: monaco.languages.CompletionItemKind.Snippet, insertText, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range })) };
                          },
                        }));
                      }
                      const regionLanguages = {
                        css: { start: /\/\*\s*#region\b/, end: /\/\*\s*#endregion\s*\*\// },
                        html: { start: /<!--\s*#region\b/, end: /<!--\s*#endregion\s*-->/ },
                        javascript: { start: /\/\/\s*#region\b/, end: /\/\/\s*#endregion\b/ },
                      };
                      for (const [language, markers] of Object.entries(regionLanguages)) monaco.languages.setLanguageConfiguration(language, { folding: { markers } });
                    }
                    editor.onDidChangeCursorPosition((e) => {
                      setCursor({ ln: e.position.lineNumber, col: e.position.column });
                    });
                    const binding = initVimMode(editor, vimStatusRef.current);
                    vimBindingRef.current = binding;
                    if (!vimMode) binding.dispose();
                  }}
                  options={{
                    fontSize: Math.round(13.5 * (zoomPct / 100)),
                    fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
                    minimap: { enabled: isExtEnabled('minimap') },
                    contextmenu: true,
                    wordWrap,
                    automaticLayout: true,
                    scrollBeyondLastColumn: 40,
                    tabSize: 2,
                    insertSpaces: true,
                    detectIndentation: false,
                    autoIndent: 'full',
                    formatOnPaste: true,
                    formatOnType: true,
                    quickSuggestions: { other: true, comments: false, strings: true },
                    suggestOnTriggerCharacters: true,
                    snippetSuggestions: 'top',
                    tabCompletion: 'on',
                    parameterHints: { enabled: true },
                    folding: true,
                    foldingStrategy: 'auto',
                    showFoldingControls: 'always',
                    foldingHighlight: true,
                    guides: { indentation: true, bracketPairs: true, highlightActiveIndentation: true },
                    bracketPairGuides: { enabled: true, horizontal: true, independentColorPoolPerBracketType: true },
                    renderWhitespace: 'selection',
                    renderLineHighlight: 'all',
                    matchBrackets: 'always',
                    bracketPairColorization: { enabled: isExtEnabled('brackets') },
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    padding: { top: 10, right: 48, bottom: 40 },
                    scrollBeyondLastLine: false,
                  }}
                />
              </div>
            </div>

            {/* Split / Detachable Live Preview */}
            {previewOpen && (
              <div className={`vsc-preview-pane ${detachedPreview ? 'detached' : ''}`}>
                <div className="vsc-preview-bar">
                  <span>{isSingleCss ? 'THEME STUDIO' : 'LIVE PREVIEW'}</span>
                  <div className="vsc-preview-devices">
                    {isSingleCss && [['preview', 'Преглед'], ['html', 'HTML'], ['css', 'CSS'], ['js', 'JS']].map(([id, label]) => <button key={id} type="button" className={`vsc-preview-source-tab ${previewSource === id ? 'active' : ''}`} onClick={() => setPreviewSource(id)}>{label}</button>)}
                    {previewSource === 'preview' && [
                      ['desktop', 'fa-desktop'],
                      ['tablet', 'fa-tablet-screen-button'],
                      ['mobile', 'fa-mobile-screen-button'],
                    ].map(([id, icon]) => (
                      <button
                        key={id}
                        type="button"
                        className={previewDevice === id ? 'active' : ''}
                        onClick={() => setPreviewDevice(id)}
                      >
                        <i className={`fa-solid ${icon}`} />
                      </button>
                    ))}
                    {previewSource === 'preview' && <button
                      type="button"
                      className={detachedPreview ? 'active' : ''}
                      title={detachedPreview ? 'Закачи панела' : 'Разкачи панела (плаващ)'}
                      onClick={() => setDetachedPreview(!detachedPreview)}
                    >
                      <i className={`fa-solid fa-${detachedPreview ? 'compress' : 'up-right-and-down-left-from-center'}`} />
                    </button>}
                    {previewSource !== 'preview' && <button type="button" title="Копирай изходния код" onClick={async () => { try { await navigator.clipboard.writeText(previewSourceText); } catch {} }}><i className="fa-regular fa-copy" /></button>}
                  </div>
                </div>
                <div className="vsc-preview-stage">
                  {previewSource === 'preview' ? <iframe
                    title="VS Code Live Preview"
                    className={`vsc-preview-frame ${previewDevice}`}
                    sandbox={isSingleCss ? 'allow-scripts' : 'allow-same-origin'}
                    srcDoc={previewDoc}
                  /> : <pre className={`vsc-preview-source vsc-source-${previewSource}`}><code>{previewSourceText}</code></pre>}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Panel: Problems, Output, Interactive Terminal */}
          {panelOpen && (
            <div className="vsc-bottom-panel" style={{ height: panelHeight }}>
              <div className="vsc-panel-resize" role="separator" aria-label="Промени височината на долния панел" aria-orientation="horizontal" title="Плъзни, за да промениш височината на терминала" onPointerDown={(event) => { event.preventDefault(); panelDragRef.current = { y: event.clientY, height: panelHeight }; }} />
              <div className="vsc-panel-tabs">
                <button
                  type="button"
                  className={panelTab === 'problems' ? 'active' : ''}
                  onClick={() => setPanelTab('problems')}
                >
                  PROBLEMS <span className="vsc-badge">{diagnostics.length}</span>
                </button>
                <button
                  type="button"
                  className={panelTab === 'output' ? 'active' : ''}
                  onClick={() => setPanelTab('output')}
                >
                  OUTPUT
                </button>
                <button
                  type="button"
                  className={panelTab === 'terminal' ? 'active' : ''}
                  onClick={() => setPanelTab('terminal')}
                >
                  TERMINAL
                </button>
                <button type="button" className="vsc-panel-close" onClick={() => setPanelOpen(false)}>
                  ×
                </button>
              </div>
              <div className="vsc-panel-body" ref={panelTab === 'terminal' ? terminalScrollRef : null}>
                {panelTab === 'problems' &&
                  (diagnostics.length ? (
                    diagnostics.map((d, i) => (
                      <div key={i} className="vsc-problem-row">
                        <i className="fa-solid fa-triangle-exclamation" />
                        <span>{d.msg}</span>
                        <small>{d.file}</small>
                      </div>
                    ))
                  ) : (
                    <div className="vsc-muted-note">Няма открити проблеми в работното пространство.</div>
                  ))}
                {panelTab === 'output' && (
                  <div className="vsc-output-log">
                    [philosophy-cms] Monaco VS Code Engine активен · Файлове: {allFiles.length}
                  </div>
                )}
                {panelTab === 'terminal' && (
                  <div className="vsc-terminal">
                    {termLines.map((l, i) => (
                      <div key={i} className="vsc-term-line">
                        {renderAnsiLine(l)}
                      </div>
                    ))}
                    <div className="vsc-term-form">
                      <span>$</span>
                      <input
                        value={termInput}
                        onChange={(e) => setTermInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            e.stopPropagation();
                            runTerminalCmd(e);
                          } else if (e.key === 'ArrowUp') {
                            const history = terminalCommandHistoryRef.current;
                            if (!history.length) return;
                            e.preventDefault();
                            e.stopPropagation();
                            if (terminalHistoryIndexRef.current >= history.length) terminalHistoryDraftRef.current = termInput;
                            const nextIndex = Math.max(0, terminalHistoryIndexRef.current - 1);
                            terminalHistoryIndexRef.current = nextIndex;
                            setTermInput(history[nextIndex]);
                          } else if (e.key === 'ArrowDown') {
                            const history = terminalCommandHistoryRef.current;
                            if (!history.length || terminalHistoryIndexRef.current >= history.length) return;
                            e.preventDefault();
                            e.stopPropagation();
                            const nextIndex = Math.min(history.length, terminalHistoryIndexRef.current + 1);
                            terminalHistoryIndexRef.current = nextIndex;
                            setTermInput(nextIndex === history.length ? terminalHistoryDraftRef.current : history[nextIndex]);
                          }
                        }}
                        placeholder="Напиши Debian команда..."
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right-click Context Menu */}
      {ctxMenu && (
        <div
          className="vsc-context-menu"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setCtxMenu(null);
              createNewFile(ctxMenu.file.folder);
            }}
          >
            <i className="fa-solid fa-file-circle-plus" />
            <span>New File</span>
          </button>
          <button
            type="button"
            onClick={() => {
              formatCurrentFile();
              setCtxMenu(null);
            }}
          >
            <i className="fa-solid fa-wand-magic-sparkles" />
            <span>Format Document</span>
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(fileContents[ctxMenu.file.id] || '');
              setCtxMenu(null);
            }}
          >
            <i className="fa-regular fa-copy" />
            <span>Copy File Content</span>
          </button>
          {extraFiles.some((x) => x.id === ctxMenu.file.id) && (
            <button
              type="button"
              onClick={() => {
                deleteExtraFile(ctxMenu.file.id);
                setCtxMenu(null);
              }}
            >
              <i className="fa-solid fa-trash" />
              <span>Delete File</span>
            </button>
          )}
        </div>
      )}

      {/* Status Bar */}
      <footer className="vsc-statusbar">
        <div className="vsc-status-left">
          <span className="vsc-status-remote">
            <i className="fa-solid fa-code-branch" /> main
          </span>
          <button type="button" className="vsc-status-item" onClick={() => setPanelOpen(!panelOpen)}>
            <i className="fa-solid fa-triangle-exclamation" /> {diagnostics.length}
          </button>
          {isExtEnabled('wordcount') && <span>{wordCount} думи</span>}
        </div>
        <div className="vsc-status-right">
          <span ref={vimStatusRef} className={`vsc-vim-status ${vimMode ? 'active' : ''}`} aria-live="polite" />
          <button type="button" className={`vsc-status-item ${vimMode ? 'vim-active' : ''}`} title="Превключи стандартна/Vim навигация" onClick={() => {
            const next = !vimMode;
            setVimMode(next);
            localStorage.setItem('philosophy-ide-vim', String(next));
            if (next && monacoEditorRef.current && vimStatusRef.current) vimBindingRef.current = initVimMode(monacoEditorRef.current, vimStatusRef.current);
            else { vimBindingRef.current?.dispose(); vimBindingRef.current = null; }
            monacoEditorRef.current?.focus();
          }}>{vimMode ? 'Vim' : 'Standard'}</button>
          <span>
            Ln {cursor.ln}, Col {cursor.col}
          </span>
          <div className="vsc-zoom-bar" title="Мащаб на редактора">
            <button type="button" onClick={() => setZoomPct((z) => Math.max(70, z - 10))}>
              −
            </button>
            <button type="button" onClick={() => setZoomPct(100)}>
              {zoomPct}%
            </button>
            <button type="button" onClick={() => setZoomPct((z) => Math.min(180, z + 10))}>
              +
            </button>
          </div>
          <span>UTF-8</span>
          <span>{activeMeta.lang.toUpperCase()}</span>
          <button
            type="button"
            className="vsc-status-item"
            onClick={() => setWordWrap(wordWrap === 'on' ? 'off' : 'on')}
          >
            Wrap: {wordWrap === 'on' ? 'On' : 'Off'}
          </button>
          <button type="button" className="vsc-status-item" onClick={() => setPreviewOpen(!previewOpen)}>
            {previewOpen ? '● Live' : '○ Preview'}
          </button>
        </div>
      </footer>
    </div>
  );
}
