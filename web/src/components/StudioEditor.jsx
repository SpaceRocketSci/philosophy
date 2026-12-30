import React, { useEffect, useRef, useState } from 'react';
import grapesjs from 'grapesjs';
import presetWebpage from 'grapesjs-preset-webpage';
import blocksBasic from 'grapesjs-blocks-basic';
import blocksFlexbox from 'grapesjs-blocks-flexbox';
import formsPlugin from 'grapesjs-plugin-forms';
import navbarPlugin from 'grapesjs-navbar';
import exportPlugin from 'grapesjs-plugin-export';
import gradientPlugin from 'grapesjs-style-gradient';
import { api } from '../api.js';
import { SITE_CANVAS_PREVIEW_CSS, SITE_SHELL_PREVIEW_CSS, SITE_THEME_PREVIEW_CSS } from '../siteTheme.js';
import 'grapesjs/dist/css/grapes.min.css';

const GOOGLE_SITES_LAYOUTS = [
  {
    id: 'hero-philosophy',
    label: 'Hero Банер',
    desc: 'Заглавие, подзаглавие и бутон',
    preview: 'hero',
    html: `<section style="padding:64px 32px;text-align:center;background:#faf8f3;border-radius:16px;margin-bottom:28px;border:1px solid #e4e1d6">
      <p style="text-transform:uppercase;letter-spacing:2px;font-size:11px;font-weight:700;color:#9c4a31;margin:0 0 12px">ФИЛОСОФСКО ЕСЕ</p>
      <h1 style="font-size:44px;line-height:1.1;margin:0 0 16px;color:#1b1e1a">За смисъла и мълчанието</h1>
      <p style="max-width:600px;margin:0 auto 24px;font-size:18px;line-height:1.6;color:#5c6158">Кратко въведение към идеята на текста, което приканва читателя да размишлява.</p>
      <a href="#more" style="display:inline-block;padding:12px 26px;background:#9c4a31;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:600;font-size:14px">Прочети нататък</a>
    </section>`,
  },
  {
    id: 'two-col-media',
    label: 'Текст + Картина',
    desc: 'Две балансирани колони',
    preview: 'two-col',
    html: `<section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:32px;align-items:center;padding:32px 0">
      <div>
        <h2 style="font-size:28px;margin:0 0 12px;color:#1b1e1a">Основна теза</h2>
        <p style="font-size:16px;line-height:1.7;color:#40443d;margin:0 0 16px">Тук можеш да развиеш мисълта си в ясна структура, съчетавайки текст и визуален акцент.</p>
        <a href="#" style="color:#9c4a31;font-weight:600;text-decoration:underline">Научи повече →</a>
      </div>
      <div style="background:#eef0eb;border-radius:14px;padding:48px 24px;text-align:center;color:#73766c;border:1px dashed #c8cdc2">
        <p style="margin:0;font-size:14px">Място за изображение или илюстрация</p>
      </div>
    </section>`,
  },
  {
    id: 'three-cards',
    label: '3 Карти',
    desc: 'Три ключови понятия или стълба',
    preview: 'three-cards',
    html: `<section style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:20px;padding:24px 0">
      <div style="padding:24px;background:#ffffff;border:1px solid #e4e1d6;border-radius:14px">
        <h3 style="margin:0 0 8px;font-size:20px;color:#1b1e1a">I. Познание</h3>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#5c6158">Какво можем да знаем със сигурност и къде са границите на опита.</p>
      </div>
      <div style="padding:24px;background:#ffffff;border:1px solid #e4e1d6;border-radius:14px">
        <h3 style="margin:0 0 8px;font-size:20px;color:#1b1e1a">II. Етика</h3>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#5c6158">Как да действаме справедливо и отговорно в света с другите.</p>
      </div>
      <div style="padding:24px;background:#ffffff;border:1px solid #e4e1d6;border-radius:14px">
        <h3 style="margin:0 0 8px;font-size:20px;color:#1b1e1a">III. Естетика</h3>
        <p style="margin:0;font-size:15px;line-height:1.6;color:#5c6158">Как преживяваме красотата, формата и творческото въображение.</p>
      </div>
    </section>`,
  },
  {
    id: 'quote-callout',
    label: 'Философски цитат',
    desc: 'Изящен акцент с автор',
    preview: 'quote',
    html: `<blockquote style="margin:32px 0;padding:24px 28px;border-left:4px solid #9c4a31;background:#faf8f3;border-radius:0 12px 12px 0">
      <p style="margin:0 0 10px;font-size:22px;line-height:1.5;font-style:italic;color:#1b1e1a">„Неизследваният живот не си струва да бъде живян.“</p>
      <footer style="font-size:13px;font-weight:600;color:#9c4a31;font-style:normal">— Сократ</footer>
    </blockquote>`,
  },
  {
    id: 'callout-box',
    label: 'Важна бележка',
    desc: 'Цветен информационен блок',
    preview: 'callout',
    html: `<div style="padding:20px 24px;background:#edf5f0;border:1px solid #c5dfd0;border-radius:12px;margin:24px 0">
      <strong style="display:block;color:#1a6951;margin-bottom:6px;font-size:15px">Ключова идея</strong>
      <p style="margin:0;color:#274439;font-size:15px;line-height:1.6">Използвай този блок за определения, резюмета или въпроси за дискусия.</p>
    </div>`,
  },
];

const QUICK_BLOCKS = [
  { id: 'heading', icon: 'fa-heading', label: 'Заглавие', html: '<h2 style="font-size:32px;margin:24px 0 12px">Ново заглавие</h2>' },
  { id: 'paragraph', icon: 'fa-paragraph', label: 'Абзац', html: '<p style="font-size:17px;line-height:1.75;margin:0 0 16px">Започни да пишеш своя текст тук. Кликни два пъти за директна редакция.</p>' },
  { id: 'button', icon: 'fa-square-check', label: 'Бутон', html: '<a href="#" style="display:inline-block;padding:12px 22px;background:#1a6951;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px">Действие</a>' },
  { id: 'iframe', icon: 'fa-window-maximize', label: 'Iframe', html: '<iframe src="https://example.com" title="Вградено съдържание" style="width:100%;height:420px;border:1px solid #e4e1d6;border-radius:10px" loading="lazy"></iframe>' },
  { id: 'image', icon: 'fa-image', label: 'Картина', html: '<img src="https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=900&q=80" alt="Изображение" style="width:100%;max-width:720px;border-radius:12px;display:block;margin:16px auto"/>' },
  { id: 'quote', icon: 'fa-quote-left', label: 'Цитат', html: '<blockquote style="margin:24px 0;padding:18px 24px;border-left:4px solid #9c4a31;background:#faf8f3;border-radius:0 10px 10px 0"><p style="margin:0;font-style:italic">„Мъдростта започва с учудването.“ — Сократ</p></blockquote>' },
  { id: 'card', icon: 'fa-id-card', label: 'Карта', html: '<div style="padding:24px;background:#ffffff;border:1px solid #e4e1d6;border-radius:14px;margin:16px 0"><h3 style="margin:0 0 8px">Заглавие на карта</h3><p style="margin:0;color:#5c6158">Кратко описание или акцент.</p></div>' },
  { id: 'dropdown', icon: 'fa-bars-staggered', label: 'Dropdown меню', html: '<details style="display:inline-block;position:relative;padding:10px 14px;border:1px solid #dce2de;border-radius:9px;background:#ffffff;margin:8px 0"><summary style="font-weight:600;cursor:pointer">Разгъни разделите</summary><ul style="padding-left:20px;margin:12px 0 0;line-height:1.9"><li><a href="#начало">Начало</a></li><li><a href="#още">Още информация</a></li></ul></details>' },
  { id: 'accordion', icon: 'fa-square-caret-down', label: 'Акордеон', html: '<details style="padding:14px 18px;border:1px solid #e4e1d6;border-radius:10px;margin:12px 0;background:#ffffff"><summary style="font-weight:600;cursor:pointer">Разгъни въпроса</summary><p style="margin:10px 0 0;color:#5c6158">Тук се намира скритият отговор или пояснение.</p></details>' },
  { id: 'code', icon: 'fa-code', label: 'Код', html: '<pre style="padding:16px;background:#1e1e1e;color:#d4d4d4;border-radius:10px;overflow:auto"><code>// Примерен код</code></pre>' },
  { id: 'divider', icon: 'fa-minus', label: 'Разделител', html: '<hr style="border:0;border-top:1px solid #d8dcd6;margin:32px auto;width:60%"/>' },
  { id: 'list', icon: 'fa-list-ul', label: 'Списък', html: '<ul style="padding-left:22px;line-height:1.8"><li>Първа философска теза</li><li>Втора философска теза</li><li>Трета философска теза</li></ul>' },
  { id: 'table', icon: 'fa-table', label: 'Таблица', html: '<table style="width:100%;border-collapse:collapse;margin:20px 0"><thead><tr><th style="border:1px solid #dce2de;padding:10px;background:#f4f6f4;text-align:left">Понятие</th><th style="border:1px solid #dce2de;padding:10px;background:#f4f6f4;text-align:left">Определение</th></tr></thead><tbody><tr><td style="border:1px solid #dce2de;padding:10px">Епистемология</td><td style="border:1px solid #dce2de;padding:10px">Теория на познанието</td></tr></tbody></table>' },
];

const SITE_THEME_PRESETS = [
  { id: 'classical', name: 'Класическа философия', swatch: ['#faf8f3', '#9c4a31', '#1b1e1a'], font: 'Georgia, serif', bg: '#faf8f3', text: '#1b1e1a' },
  { id: 'modern', name: 'Модерен минимализъм', swatch: ['#ffffff', '#1a6951', '#1d2926'], font: 'Manrope, sans-serif', bg: '#ffffff', text: '#1d2926' },
  { id: 'editorial', name: 'Академичен вестник', swatch: ['#f4f5f7', '#2b4c7e', '#1e2430'], font: 'DM Sans, sans-serif', bg: '#f4f5f7', text: '#1e2430' },
  { id: 'nocturne', name: 'Тъмен кабинет', swatch: ['#171a1f', '#df9476', '#edf0f4'], font: 'Georgia, serif', bg: '#171a1f', text: '#edf0f4' },
];

function colorToHex(value, fallback = '#ffffff') {
  const color = String(value || '').trim();
  if (/^rgba\([^)]*,\s*0(?:\.0+)?\)$/i.test(color)) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  if (/^#[0-9a-f]{3}$/i.test(color)) return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
  const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return rgb ? `#${rgb.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0')).join('')}` : fallback;
}

const CANVAS_FRAME_STYLE = `
  * ::-webkit-scrollbar-track { background: rgba(0, 0, 0, 0.1) }
  * ::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.2) }
  * ::-webkit-scrollbar { width: 10px }
`;

function resolveSiteCssUrl() {
  return new URL(`${import.meta.env.BASE_URL}site/site.css`, document.baseURI).href;
}

function getFontVarsCss(fonts) {
  if (!fonts || Array.isArray(fonts)) return '';
  const families = Array.isArray(fonts.families) ? fonts.families : [];
  const bodyFont = families.includes(fonts.body) ? fonts.body : 'DM Sans';
  const headingFont = families.includes(fonts.heading) ? fonts.heading : 'Cormorant Garamond';
  const safe = (name) => String(name).replace(/["\\]/g, '');
  return `:root { --sans: "${safe(bodyFont)}", 'Segoe UI', system-ui, sans-serif; --serif: "${safe(headingFont)}", 'Iowan Old Style', Georgia, serif; --display: "${safe(headingFont)}", 'Manrope', 'DM Sans', system-ui, sans-serif; }`;
}

function applyCanvasTheme(editor, siteTheme, themeCss, siteBackground, fonts) {
  const frameDoc = editor?.Canvas?.getFrameEl()?.contentDocument;
  if (!frameDoc?.head || !frameDoc?.body || !frameDoc.documentElement) return false;
  const activeTheme = siteTheme === 'dark' ? 'dark' : 'light';
  frameDoc.documentElement.dataset.theme = activeTheme;
  frameDoc.documentElement.style.removeProperty('--paper');
  let themeStyle = frameDoc.getElementById('cms-site-theme-preview');
  if (!themeStyle) {
    themeStyle = frameDoc.createElement('style');
    themeStyle.id = 'cms-site-theme-preview';
  }
  const canvasBackground = siteBackground?.[activeTheme];
  const paperRule = /^#[0-9a-f]{6}$/i.test(canvasBackground || '')
    ? `:root[data-theme="${activeTheme}"] { --paper: ${canvasBackground}; }`
    : '';
  themeStyle.textContent = [
    SITE_THEME_PREVIEW_CSS,
    SITE_SHELL_PREVIEW_CSS,
    SITE_CANVAS_PREVIEW_CSS,
    getFontVarsCss(fonts),
    paperRule,
    themeCss || '',
  ].filter(Boolean).join('\n');
  // Keep preview styles after GrapesJS-managed <link> tags so active themeCss
  // and canvas overflow/typography rules always apply.
  frameDoc.head.append(themeStyle);
  return true;
}

export default function StudioEditor({ value, onChange, sidebarContent, pageTabLabel = 'Страница (WP)', fonts, siteTheme = 'light', themeCss = '', onSiteThemeChange, siteBackground = { light: '#faf8f3', dark: '#121519' }, onSiteBackgroundChange, onSaveSiteBackground, canChangeSiteBackground = true, collaboration }) {
  const hostRef = useRef(null);
  const editorRef = useRef(null);
  const imageUploadRef = useRef(null);
  const fileUploadRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const collaborationRef = useRef(collaboration);
  collaborationRef.current = collaboration;
  const lastAppliedValueRef = useRef(value);
  const skipSyncRef = useRef(false);
  const zoomRef = useRef(100);
  const nudgeRef = useRef(new Map());
  const guidesEnabledRef = useRef(true);
  const siteThemeRef = useRef(siteTheme);
  siteThemeRef.current = siteTheme;
  const themeCssRef = useRef(themeCss);
  themeCssRef.current = themeCss;
  const siteBackgroundRef = useRef(siteBackground);
  siteBackgroundRef.current = siteBackground;
  const fontsRef = useRef(fonts);
  fontsRef.current = fonts;
  const componentClipboardRef = useRef({ items: [], parent: null, index: null });
  const clipboardHistoryRef = useRef([]);

  const [leftTab, setLeftTab] = useState('insert'); // insert | layouts | layers | themes
  const [rightTab, setRightTab] = useState('design'); // design | page
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(() => !window.matchMedia('(max-width: 680px)').matches);
  const [navTool, setNavTool] = useState('select'); // 'select' | 'hand'
  const [device, setDevice] = useState('Desktop');
  const [zoom, setZoom] = useState(100);
  const [showOutlines, setShowOutlines] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [activeTheme, setActiveTheme] = useState('classical');
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y }
  const [elementBackground, setElementBackground] = useState('#ffffff');
  const [siteBackgroundStatus, setSiteBackgroundStatus] = useState('');
  const [clipboardHistoryOpen, setClipboardHistoryOpen] = useState(false);
  const [clipboardHistory, setClipboardHistory] = useState([]);
  const [uploadState, setUploadState] = useState('');
  const [canvasPosition, setCanvasPosition] = useState({ x: 0, y: 0 });
  const canvasHasContent = Boolean(String(value || '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]*>/g, '')
    .trim() || String(value || '').match(/<(?:img|iframe|video|audio|svg|table|hr)\b/i));
  const fontFamilies = Array.isArray(fonts)
    ? (fonts.length ? fonts : ['DM Sans', 'Cormorant Garamond', 'Manrope'])
    : (fonts?.families?.length ? fonts.families : ['DM Sans', 'Cormorant Garamond', 'Manrope']);

  useEffect(() => {
    if (!hostRef.current) return;

    const doc = new DOMParser().parseFromString(value || '<p></p>', 'text/html');
    const pageStyles = [...doc.querySelectorAll('style')].map((el) => el.textContent || '').join('\n');
    const html = doc.body.innerHTML.replace(/<style[\s\S]*?<\/style>/gi, '') || '<p></p>';

    const ed = grapesjs.init({
      container: hostRef.current,
      height: '100%',
      width: 'auto',
      multipleSelection: true,
      storageManager: false,
      plugins: [presetWebpage, blocksBasic, blocksFlexbox, formsPlugin, navbarPlugin, exportPlugin, gradientPlugin],
      panels: { defaults: [] },
      deviceManager: {
        devices: [
          { name: 'Desktop', width: '' },
          { name: 'Tablet', width: '768px', widthMedia: '992px' },
          { name: 'Mobile', width: '375px', widthMedia: '480px' },
        ],
      },
      blockManager: {
        appendTo: '.studio-gjs-blocks',
        blocks: [
          {
            id: 'section',
            label: 'Секция',
            category: 'Структура',
            content: '<section style="padding:48px 24px"><h2>Нова секция</h2><p>Добави съдържание тук.</p></section>',
          },
          {
            id: 'text',
            label: 'Текст',
            category: 'Основни',
            content: '<p>Напиши текст…</p>',
          },
          {
            id: 'image',
            label: 'Изображение',
            category: 'Основни',
            content: { type: 'image' },
          },
          {
            id: 'button',
            label: 'Бутон',
            category: 'Основни',
            content: '<a href="#" style="display:inline-block;padding:12px 20px;background:#1a6951;color:white;border-radius:8px;text-decoration:none">Бутон</a>',
          },
          {
            id: 'columns',
            label: 'Две колони',
            category: 'Структура',
            content: '<div style="display:grid;grid-template-columns:1fr 1fr;gap:24px"><div><h3>Колона 1</h3><p>Съдържание</p></div><div><h3>Колона 2</h3><p>Съдържание</p></div></div>',
          },
        ],
      },
      selectorManager: { appendTo: '.studio-gjs-selectors' },
      layerManager: { appendTo: '.studio-gjs-layers' },
      traitManager: { appendTo: '.studio-gjs-traits' },
      styleManager: {
        appendTo: '.studio-gjs-styles',
        sectors: [
          {
            name: 'Разположение и размери',
            open: true,
            properties: ['display', 'position', 'width', 'max-width', 'height', 'margin', 'padding', 'gap'],
          },
          {
            name: 'Типография',
            open: true,
            properties: [
              {
                property: 'font-family',
                type: 'select',
                options: [...fontFamilies.map((family) => ({ id: `'${family}', sans-serif`, label: family })), { id: 'Georgia, serif', label: 'Georgia' }, { id: 'Arial, sans-serif', label: 'Arial' }],
              },
              'font-size',
              'font-weight',
              'line-height',
              'color',
              'text-align',
            ],
          },
          {
            name: 'Запълване и рамка',
            open: false,
            properties: ['background-color', 'border', 'border-radius', 'box-shadow', 'opacity'],
          },
        ],
      },
      canvas: {
        // Override GrapesJS default frameStyle so it does not inject
        // `body { background-color: #fff }` inside <body> after <head> styles.
        frameStyle: CANVAS_FRAME_STYLE,
        // Resolve against document.baseURI so Vite's `base: './'` works under subpaths.
        styles: [
          resolveSiteCssUrl(),
          ...fontFamilies.map((family) => `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@400;500;600;700&display=swap`),
        ],
      },
      components: html,
      style: pageStyles,
    });

    editorRef.current = ed;

    // Enable component outlines by default (Figma frame feel)
    ed.runCommand('sw-visibility');

    const sync = () => {
      const css = ed.getCss({ avoidProtected: true });
      const bodyHtml = ed.getHtml();
      const next = css ? `<style data-cms-style>${css}</style>${bodyHtml}` : bodyHtml;
      lastAppliedValueRef.current = next;
      if (!skipSyncRef.current) onChangeRef.current(next);
    };
    ed.on('update', sync);
    ed.on('component:selected', () => setCtxMenu(null));

    const selectAllCanvasComponents = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'a') return false;
      const target = event.target;
      if (target?.isContentEditable || target?.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
      const components = ed.getWrapper()?.components()?.models || [];
      if (!components.length) return false;
      event.preventDefault();
      ed.select(components[0]);
      if (components.length > 1) ed.selectAdd(components.slice(1));
      return true;
    };

    const attachFrameEvents = () => {
      const frameEl = ed.Canvas.getFrameEl();
      const frameDoc = frameEl?.contentDocument;
      if (!frameDoc?.head || !frameDoc?.body || !frameDoc.documentElement) {
        requestAnimationFrame(() => {
          if (editorRef.current === ed) attachFrameEvents();
        });
        return;
      }

      if (frameDoc.documentElement.dataset.cmsFrameEvents === 'true') {
        applyCanvasTheme(ed, siteThemeRef.current, themeCssRef.current, siteBackgroundRef.current, fontsRef.current);
        return;
      }
      frameDoc.documentElement.dataset.cmsFrameEvents = 'true';

      if (frameDoc.documentElement.dataset.cmsCollabPointer !== 'true') {
        frameDoc.documentElement.dataset.cmsCollabPointer = 'true';
        frameDoc.addEventListener('pointermove', event => {
          const wrapper = hostRef.current?.closest('.studio-canvas-wrap');
          if (!wrapper || !frameEl) return;
          const wrapBounds = wrapper.getBoundingClientRect();
          const frameBounds = frameEl.getBoundingClientRect();
          const scaleX = frameBounds.width / Math.max(1, frameEl.clientWidth);
          const scaleY = frameBounds.height / Math.max(1, frameEl.clientHeight);
          const x = (frameBounds.left + event.clientX * scaleX - wrapBounds.left) / wrapBounds.width;
          const y = (frameBounds.top + event.clientY * scaleY - wrapBounds.top) / wrapBounds.height;
          collaborationRef.current?.onPointer?.(Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y)));
        });
      }

      let guideLayer = frameDoc.querySelector('.cms-smart-guides');
      if (!guideLayer) {
        guideLayer = frameDoc.createElement('div');
        guideLayer.className = 'cms-smart-guides';
        guideLayer.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;overflow:hidden';
        frameDoc.body.append(guideLayer);
      }
      applyCanvasTheme(ed, siteThemeRef.current, themeCssRef.current, siteBackgroundRef.current, fontsRef.current);
      let guideFrame = 0;
      const updateGuides = () => {
        cancelAnimationFrame(guideFrame);
        guideFrame = requestAnimationFrame(() => {
          guideLayer.replaceChildren();
          const selected = guidesEnabledRef.current && ed.getSelected();
          const selectedEl = selected && !selected.is('wrapper') ? selected.getEl() : null;
          if (!selectedEl?.isConnected) return;
          const target = selectedEl.getBoundingClientRect();
          const parent = selectedEl.parentElement;
          const siblings = [...(parent?.children || [])].filter(el => el !== selectedEl && !el.classList.contains('cms-smart-guides'));
          const xValues = [target.left, target.right, target.left + target.width / 2];
          const yValues = [target.top, target.bottom, target.top + target.height / 2];
          const xMatches = new Set(), yMatches = new Set();
          siblings.forEach(el => {
            const rect = el.getBoundingClientRect();
            if (!rect.width && !rect.height) return;
            const xs = [rect.left, rect.right, rect.left + rect.width / 2];
            const ys = [rect.top, rect.bottom, rect.top + rect.height / 2];
            xValues.forEach((value, i) => xs.forEach((candidate, j) => { if (Math.abs(value - candidate) < 5) xMatches.add((value + candidate) / 2); }));
            yValues.forEach(value => ys.forEach(candidate => { if (Math.abs(value - candidate) < 5) yMatches.add((value + candidate) / 2); }));
          });
          xMatches.forEach(x => { const line = frameDoc.createElement('i'); line.className = 'cms-smart-guide-x'; line.style.cssText = `position:fixed;left:${x}px;top:0;bottom:0;width:1px;background:#19b5c5;box-shadow:0 0 2px #19b5c5`; guideLayer.append(line); });
          yMatches.forEach(y => { const line = frameDoc.createElement('i'); line.className = 'cms-smart-guide-y'; line.style.cssText = `position:fixed;top:${y}px;left:0;right:0;height:1px;background:#19b5c5;box-shadow:0 0 2px #19b5c5`; guideLayer.append(line); });
        });
      };
      ed.on('component:selected', updateGuides);
      ed.on('component:deselected', updateGuides);
      ed.on('component:update', updateGuides);
      frameDoc.addEventListener('pointermove', updateGuides, { passive: true });
      frameDoc.addEventListener('pointerup', updateGuides, { passive: true });

      let marquee = null;
      const currentSelection = () => ed.getSelectedAll?.() || [ed.getSelected()].filter(Boolean);
      const setSelection = (components, additive, toggle) => {
        const current = currentSelection().filter((component) => component && !component.is('wrapper'));
        const next = new Set(current);
        components.forEach((component) => {
          if (toggle && !additive) {
            if (next.has(component)) next.delete(component);
            else next.add(component);
          } else next.add(component);
        });
        const result = [...next];
        if (!result.length) ed.selectRemove(current);
        else {
          ed.select(result[0]);
          if (result.length > 1) ed.selectAdd(result.slice(1));
        }
      };
      const onMarqueeStart = (event) => {
        const additive = event.shiftKey || event.ctrlKey || event.metaKey;
        const startsOnCanvas = event.target === frameDoc.body || event.target === frameDoc.documentElement;
        if (event.button !== 0 || (!additive && !startsOnCanvas)) return;
        if (event.target?.isContentEditable || event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const box = frameDoc.createElement('div');
        box.className = 'cms-selection-marquee';
        box.style.cssText = 'position:fixed;z-index:2147483646;pointer-events:none;border:1px solid #3478f6;background:rgba(52,120,246,.14);box-shadow:0 0 0 1px rgba(255,255,255,.55);box-sizing:border-box';
        frameDoc.body.append(box);
        marquee = { box, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, additive: event.shiftKey, toggle: event.ctrlKey || event.metaKey, target: event.target };
      };
      const onMarqueeMove = (event) => {
        if (!marquee) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        marquee.x = event.clientX;
        marquee.y = event.clientY;
        const left = Math.min(marquee.startX, marquee.x);
        const top = Math.min(marquee.startY, marquee.y);
        marquee.box.style.left = `${left}px`;
        marquee.box.style.top = `${top}px`;
        marquee.box.style.width = `${Math.abs(marquee.x - marquee.startX)}px`;
        marquee.box.style.height = `${Math.abs(marquee.y - marquee.startY)}px`;
      };
      const onMarqueeEnd = (event) => {
        if (!marquee) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const selection = marquee;
        marquee = null;
        selection.box.remove();
        const dragged = Math.hypot(selection.x - selection.startX, selection.y - selection.startY) > 4;
        const selectableTags = new Set(['ARTICLE', 'SECTION', 'DIV', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'FIGURE', 'FORM', 'FIELDSET', 'BLOCKQUOTE', 'PRE', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'IMG', 'VIDEO', 'IFRAME', 'HR', 'BUTTON']);
        const candidates = [];
        const collectComponents = (models, ancestors = []) => models.forEach((component) => {
          const element = component.getEl();
          if (element && selectableTags.has(element.tagName)) candidates.push({ component, element, ancestors });
          collectComponents(component.components()?.models || [], [...ancestors, component]);
        });
        collectComponents(ed.getWrapper()?.components()?.models || []);
        let hits;
        if (dragged) {
          const area = { left: Math.min(selection.startX, selection.x), right: Math.max(selection.startX, selection.x), top: Math.min(selection.startY, selection.y), bottom: Math.max(selection.startY, selection.y) };
          const intersecting = candidates.filter(({ element }) => {
            const rect = element.getBoundingClientRect();
            return rect.width && rect.height && rect.right > area.left && rect.left < area.right && rect.bottom > area.top && rect.top < area.bottom;
          });
          hits = intersecting.filter(({ component }) => !intersecting.some(({ ancestors }) => ancestors.includes(component))).map(({ component }) => component);
        } else {
          let target = event.target?.nodeType === 1 ? event.target : selection.target;
          const candidate = candidates.filter(({ element }) => element === target || element.contains(target)).pop();
          hits = candidate ? [candidate.component] : [];
        }
        if (hits.length) setSelection(hits, selection.additive, selection.toggle);
      };
      frameDoc.addEventListener('pointerdown', onMarqueeStart, true);
      frameDoc.addEventListener('pointermove', onMarqueeMove, true);
      frameDoc.addEventListener('pointerup', onMarqueeEnd, true);
      frameDoc.addEventListener('pointercancel', onMarqueeEnd, true);

      frameDoc.addEventListener('keydown', (event) => {
        if (handleComponentClipboardShortcut(event)) return;
        if (selectAllCanvasComponents(event)) return;
        if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '_'].includes(event.key)) {
          event.preventDefault();
          handleZoom(zoomRef.current + (event.key === '-' || event.key === '_' ? -10 : 10));
          return;
        }
        if (!event.key.startsWith('Arrow') || event.target.isContentEditable) return;
        const selected = ed.getSelected();
        if (selected && !selected.is('wrapper') && !event.shiftKey) {
          event.preventDefault();
          const amount = event.altKey ? 10 : 1;
          const position = nudgeRef.current.get(selected.cid) || { x: 0, y: 0 };
          const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -amount : amount;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') position.x += delta;
          else position.y += delta;
          nudgeRef.current.set(selected.cid, position);
          selected.addStyle({ transform: `translate(${position.x}px, ${position.y}px)` });
        } else {
          event.preventDefault();
          const amount = event.altKey ? 80 : 28;
          const x = event.key === 'ArrowLeft' ? amount : event.key === 'ArrowRight' ? -amount : 0;
          const y = event.key === 'ArrowUp' ? amount : event.key === 'ArrowDown' ? -amount : 0;
          const coords = ed.Canvas.getCoords();
          ed.Canvas.setCoords(coords.x + x, coords.y + y);
          setCanvasPosition({ x: coords.x + x, y: coords.y + y });
        }
      }, true);

      frameDoc.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        let clicked = null;
        const findClicked = (models) => models.forEach((component) => {
          const element = component.getEl();
          if (element && (element === e.target || element.contains(e.target))) {
            clicked = component;
            findClicked(component.components()?.models || []);
          }
        });
        findClicked(ed.getWrapper()?.components()?.models || []);
        const selected = ed.getSelectedAll?.() || [ed.getSelected()].filter(Boolean);
        if (clicked && !selected.includes(clicked)) ed.select(clicked);
        const target = clicked || ed.getSelected();
        if (target && !target.is('wrapper')) {
          const declared = target.getStyle()?.['background-color'];
          setElementBackground(colorToHex(declared || frameDoc.defaultView.getComputedStyle(target.getEl()).backgroundColor));
        }
        const rect = frameEl.getBoundingClientRect();
        setSiteBackgroundStatus('');
        setCtxMenu({ x: Math.max(8, Math.min(rect.left + e.clientX, window.innerWidth - 300)), y: Math.max(8, Math.min(rect.top + e.clientY, window.innerHeight - 640)) });
      }, true);
      frameDoc.addEventListener('click', () => setCtxMenu(null));

      // Touchpad pinch-to-zoom (Ctrl + wheel)
      frameDoc.addEventListener(
        'wheel',
        (e) => {
          if (!e.ctrlKey) return;
          e.preventDefault();
          const step = e.deltaY < 0 ? 6 : -6;
          handleZoom(zoomRef.current + step);
        },
        { passive: false }
      );

      // Touchscreen 2-finger pinch-to-zoom
      let pinchStartDist = 0;
      let pinchStartZoom = zoomRef.current;
      frameDoc.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length === 2) {
            pinchStartDist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            pinchStartZoom = zoomRef.current;
          }
        },
        { passive: true }
      );
      frameDoc.addEventListener(
        'touchmove',
        (e) => {
          if (e.touches.length === 2 && pinchStartDist > 0) {
            e.preventDefault();
            const dist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            handleZoom(Math.round(pinchStartZoom * (dist / pinchStartDist)));
          }
        },
        { passive: false }
      );
    };
    ed.on('canvas:frame:load', attachFrameEvents);
    // GrapesJS fires frame:load before it has finished rendering canvas components.
    // Apply the theme again once the body is in place so the first rendered canvas
    // cannot replace or miss the injected theme stylesheet.
    ed.on('canvas:frame:load:body', () => {
      applyCanvasTheme(ed, siteThemeRef.current, themeCssRef.current, siteBackgroundRef.current, fontsRef.current);
    });
    attachFrameEvents();

    return () => {
      editorRef.current = null;
      ed.destroy();
    };
  }, []);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed || value === lastAppliedValueRef.current) return;
    const parsed = new DOMParser().parseFromString(value || '<p></p>', 'text/html');
    const pageStyles = [...parsed.querySelectorAll('style')].map((el) => el.textContent || '').join('\n');
    const html = parsed.body.innerHTML.replace(/<style[\s\S]*?<\/style>/gi, '') || '<p></p>';
    skipSyncRef.current = true;
    ed.setComponents(html);
    ed.setStyle(pageStyles);
    lastAppliedValueRef.current = value;
    queueMicrotask(() => { skipSyncRef.current = false; });
  }, [value]);

  useEffect(() => {
    const ed = editorRef.current;
    if (!ed) return;
    let attempts = 0;
    let frame = 0;
    const applyWhenReady = () => {
      if (applyCanvasTheme(ed, siteTheme, themeCss, siteBackground, fonts) || attempts++ >= 12) return;
      frame = requestAnimationFrame(applyWhenReady);
    };
    applyWhenReady();
    return () => cancelAnimationFrame(frame);
  }, [siteTheme, siteBackground?.light, siteBackground?.dark, themeCss, fonts]);

  function insertHtml(htmlSnippet) {
    const ed = editorRef.current;
    if (!ed) return;
    const selected = ed.getSelected();
    if (selected && selected.is('wrapper') === false) {
      const parent = selected.parent();
      const idx = parent ? parent.components().indexOf(selected) : -1;
      if (parent && idx >= 0) {
        const added = parent.components().add(htmlSnippet, { at: idx + 1 });
        if (added) ed.select(added);
        return;
      }
    }
    const added = ed.getWrapper().append(htmlSnippet);
    if (added?.[0]) ed.select(added[0]);
  }

  async function uploadAsset(file, kind) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setUploadState('Файлът е над ограничението от 10 MB.');
      return;
    }
    setUploadState('Качване…');
    try {
      const body = new FormData();
      body.append('file', file);
      const saved = await api('/media', { method: 'POST', body });
      const escapeAttr = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
      const url = escapeAttr(saved.url);
      const name = escapeAttr(saved.name || file.name);
      if (kind === 'image') {
        insertHtml(`<figure style="margin:20px auto;text-align:center"><img src="${url}" alt="${name}" loading="lazy" style="display:block;width:100%;max-width:900px;height:auto;margin:0 auto;border-radius:12px"/><figcaption style="margin-top:8px;font-size:13px;color:#68736c">${name}</figcaption></figure>`);
      } else {
        insertHtml(`<p><a href="${url}" download="${name}" target="_blank" rel="noopener noreferrer">${name}</a></p>`);
      }
      setUploadState(`Добавен елемент: ${file.name}`);
      window.setTimeout(() => setUploadState(''), 4000);
    } catch (error) {
      setUploadState(error.message || 'Качването не успя.');
    }
  }

  function toggleOutlines() {
    const ed = editorRef.current;
    if (!ed) return;
    if (showOutlines) ed.stopCommand('sw-visibility');
    else ed.runCommand('sw-visibility');
    setShowOutlines(!showOutlines);
  }

  function applyThemePreset(preset) {
    setActiveTheme(preset.id);
    const ed = editorRef.current;
    if (!ed) return;
    const wrapper = ed.getWrapper();
    wrapper.addStyle({
      'font-family': preset.font,
      'background-color': preset.bg,
      color: preset.text,
      padding: '24px',
    });
  }

  function handleZoom(nextZoom) {
    const clamped = Math.max(50, Math.min(200, nextZoom));
    zoomRef.current = clamped;
    setZoom(clamped);
    editorRef.current?.Canvas.setZoom(clamped);
  }

  function duplicateSelected() {
    const ed = editorRef.current;
    const selected = (ed?.getSelectedAll?.() || [ed?.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
    const clones = [];
    selected.map((component) => ({ component, parent: component.parent(), index: component.parent()?.components().indexOf(component) ?? -1 }))
      .filter((entry) => entry.parent && entry.index >= 0)
      .sort((a, b) => a.parent === b.parent ? b.index - a.index : 0)
      .forEach(({ component, parent, index }) => clones.push(parent.components().add(component.clone(), { at: index + 1 })));
    const flatClones = clones.flat().filter(Boolean);
    if (flatClones.length) { ed.select(flatClones[0]); if (flatClones.length > 1) ed.selectAdd(flatClones.slice(1)); }
  }

  function moveSelected(delta) {
    const ed = editorRef.current;
    const selected = (ed?.getSelectedAll?.() || [ed?.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
    const ordered = selected.map((component) => ({ component, parent: component.parent(), index: component.parent()?.components().indexOf(component) ?? -1 }))
      .filter((entry) => entry.parent && entry.index >= 0)
      .sort((a, b) => a.parent === b.parent ? (delta < 0 ? a.index - b.index : b.index - a.index) : 0);
    ordered.forEach(({ component, parent, index }) => {
      const targetIdx = index + delta;
      if (targetIdx >= 0 && targetIdx < parent.components().length) component.move(parent, { at: targetIdx });
    });
    if (selected.length) { ed.select(selected[0]); if (selected.length > 1) ed.selectAdd(selected.slice(1)); }
  }

  function deleteSelected() {
    const ed = editorRef.current;
    const selected = ed?.getSelectedAll?.() || [ed?.getSelected()].filter(Boolean);
    selected.filter((component) => component && !component.is('wrapper')).forEach((component) => component.remove());
  }

  function copySelectedComponents(cut = false) {
    const ed = editorRef.current;
    const selected = (ed?.getSelectedAll?.() || [ed?.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
    if (!selected.length) return false;
    const parent = selected[0].parent();
    const sameParent = selected.every((component) => component.parent() === parent);
    const index = sameParent ? Math.min(...selected.map((component) => parent.components().indexOf(component))) : null;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const entry = {
      id,
      items: selected.map((component) => component.clone()),
      parent: sameParent ? parent : null,
      index,
      label: selected.length > 1 ? `${selected.length} елемента` : (selected[0].getName?.() || selected[0].get('tagName') || 'Елемент'),
      preview: selected.map((component) => (component.getEl()?.textContent || '').trim()).filter(Boolean).join(' · ').slice(0, 100),
      kind: cut ? 'Изрязано' : 'Копирано',
    };
    clipboardHistoryRef.current = [entry, ...clipboardHistoryRef.current].slice(0, 20);
    setClipboardHistory(clipboardHistoryRef.current.map(({ id: entryId, label, preview, kind }) => ({ id: entryId, label, preview, kind })));
    componentClipboardRef.current = entry;
    if (cut) selected.forEach((component) => component.remove());
    return true;
  }

  function applyElementBackground(color) {
    const ed = editorRef.current;
    const selected = (ed?.getSelectedAll?.() || [ed?.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
    selected.forEach((component) => component.addStyle({ 'background-color': color }));
    setElementBackground(colorToHex(color));
  }

  function getSelectedCanvasComponents() {
    const ed = editorRef.current;
    const multiSelection = ed?.getSelectedAll?.() || [];
    return (multiSelection.length ? multiSelection : [ed?.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
  }

  function applyTextAlignment(align) {
    getSelectedCanvasComponents().forEach((component) => component.addStyle({ 'text-align': align }));
  }

  function handleComponentClipboardShortcut(event) {
    const editable = event.target?.isContentEditable || event.target?.closest?.('input,textarea,select,[contenteditable="true"]');
    if (event.ctrlKey && event.altKey && event.key.toLowerCase() === 'v') {
      event.preventDefault();
      event.stopImmediatePropagation();
      setClipboardHistoryOpen((open) => !open);
      setCtxMenu(null);
      return true;
    }
    if (!(event.ctrlKey || event.metaKey) || editable) return false;
    const ed = editorRef.current;
    if (!ed) return false;
    const key = event.key.toLowerCase();
    if (key === 'x' || key === 'c') {
      const selected = (ed.getSelectedAll?.() || [ed.getSelected()].filter(Boolean)).filter((component) => component && !component.is('wrapper'));
      if (!selected.length) return false;
      event.preventDefault();
      copySelectedComponents(key === 'x');
      return true;
    }
    if (key === 'v' && componentClipboardRef.current.items?.length) {
      event.preventDefault();
      pasteClipboardEntry(componentClipboardRef.current.id);
      return true;
    }
    return false;
  }

  function pasteClipboardEntry(id) {
    const ed = editorRef.current;
    const entry = clipboardHistoryRef.current.find((item) => item.id === id);
    if (!ed || !entry?.items?.length) return;
    const parent = entry.parent || ed.getSelected()?.parent() || ed.getWrapper();
    const pasted = entry.items.map((component) => component.clone());
      const added = parent?.components()?.add(pasted, entry.parent && Number.isInteger(entry.index) ? { at: entry.index } : {}) || [];
    if (added.length) ed.select(added[0]);
    componentClipboardRef.current = entry;
    setClipboardHistoryOpen(false);
  }

  async function saveSiteBackground() {
    if (!onSaveSiteBackground) return;
    try {
      setSiteBackgroundStatus('Публикуване…');
      await onSaveSiteBackground(siteBackground);
      setSiteBackgroundStatus('Фонът е публикуван.');
    } catch (error) {
      setSiteBackgroundStatus(error.message || 'Фонът не беше запазен.');
    }
  }

  function panCanvas(dx, dy) {
    const canvas = editorRef.current?.Canvas;
    if (!canvas) return;
    const current = canvas.getCoords();
    const next = { x: current.x + dx, y: current.y + dy };
    canvas.setCoords(next.x, next.y);
    setCanvasPosition(next);
  }

  useEffect(() => {
    const onKeyDown = (event) => {
      if (handleComponentClipboardShortcut(event)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        if (event.target?.isContentEditable || event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
        const ed = editorRef.current;
        const components = ed?.getWrapper()?.components()?.models || [];
        if (components.length) {
          event.preventDefault();
          ed.select(components[0]);
          if (components.length > 1) ed.selectAdd(components.slice(1));
        }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && ['+', '=', '-', '_'].includes(event.key)) {
        if (event.target?.closest?.('input,textarea,select')) return;
        event.preventDefault();
        handleZoom(zoomRef.current + (event.key === '-' || event.key === '_' ? -10 : 10));
        return;
      }
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      if (event.target?.isContentEditable || event.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
      const selected = editorRef.current?.getSelected();
      if (selected && !selected.is('wrapper') && !event.shiftKey) {
        event.preventDefault();
        const distance = event.altKey ? 10 : 1;
        const delta = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -distance : distance;
        const key = selected.cid;
        const position = nudgeRef.current.get(key) || { x: 0, y: 0 };
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') position.x += delta;
        else position.y += delta;
        nudgeRef.current.set(key, position);
        selected.addStyle({ transform: `translate(${position.x}px, ${position.y}px)` });
        return;
      }
      if (navTool === 'hand' || event.shiftKey || !selected || selected.is('wrapper')) {
        event.preventDefault();
        const step = event.altKey ? 80 : 28;
        panCanvas(event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0, event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [navTool]);

  const hasSelectedCanvasElement = getSelectedCanvasComponents().length > 0;

  return (
    <div className="studio-shell" onClick={() => { if (ctxMenu) setCtxMenu(null); if (clipboardHistoryOpen) setClipboardHistoryOpen(false); }}>
      {/* Top Figma-style Studio Toolbar */}
      <div className="studio-toolbar">
        <div className="studio-tool-group">
          <button
            type="button"
            className={`studio-icon-btn ${navTool === 'select' ? 'active' : ''}`}
            title="Избор (Select) · Shift/Ctrl + влачене за маркиране на няколко елемента"
            onClick={() => setNavTool('select')}
          >
            <i className="fa-solid fa-arrow-pointer" />
          </button>
          <button
            type="button"
            className={`studio-icon-btn ${navTool === 'hand' ? 'active' : ''}`}
            title="Придвижване (Hand / Pan)"
            onClick={() => setNavTool('hand')}
          >
            <i className="fa-regular fa-hand" />
          </button>
          <span className="studio-divider" />
          <button
            type="button"
            className="studio-icon-btn"
            title="Върни (Undo)"
            aria-label="Върни последната промяна"
            onClick={() => editorRef.current?.runCommand('core:undo')}
          >
            <i className="fa-solid fa-rotate-left" />
          </button>
          <button
            type="button"
            className="studio-icon-btn"
            title="Повтори (Redo)"
            aria-label="Повтори отменената промяна"
            onClick={() => editorRef.current?.runCommand('core:redo')}
          >
            <i className="fa-solid fa-rotate-right" />
          </button>
          <span className="studio-divider" />
          <button
            type="button"
            className={`studio-icon-btn ${showOutlines ? 'active' : ''}`}
            title="Контури на рамките (Figma Outlines)"
            onClick={toggleOutlines}
          >
            <i className="fa-solid fa-vector-square" />
          </button>
          <button type="button" className={`studio-icon-btn ${showGuides ? 'active' : ''}`} title="Динамични водачи за подравняване" aria-pressed={showGuides} onClick={() => { guidesEnabledRef.current = !showGuides; setShowGuides(!showGuides); }}>
            <i className="fa-solid fa-ruler-combined" />
          </button>
          <button
            type="button"
            className="studio-icon-btn"
            title="Вмъкни бърз блок"
            onClick={() => {
              setLeftOpen(true);
              setLeftTab('insert');
            }}
          >
            <i className="fa-solid fa-plus" />
          </button>
          <button type="button" className={`studio-icon-btn ${clipboardHistoryOpen ? 'active' : ''}`} title="История на клипборда (Ctrl+Alt+V)" aria-label="История на клипборда" aria-expanded={clipboardHistoryOpen} onClick={(event) => { event.stopPropagation(); setClipboardHistoryOpen((open) => !open); }}>
            <i className="fa-regular fa-clipboard" />
            {clipboardHistory.length > 0 && <span className="studio-clipboard-count">{clipboardHistory.length}</span>}
          </button>
        </div>

        <div className="studio-tool-group studio-devices">
          {[
            ['Desktop', 'fa-desktop', 'Десктоп'],
            ['Tablet', 'fa-tablet-screen-button', 'Таблет'],
            ['Mobile', 'fa-mobile-screen-button', 'Мобилен'],
          ].map(([name, icon, label]) => (
            <button
              key={name}
              type="button"
              className={`studio-device-btn ${device === name ? 'active' : ''}`}
              title={label}
              onClick={() => {
                setDevice(name);
                editorRef.current?.setDevice(name);
              }}
            >
              <i className={`fa-solid ${icon}`} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="studio-tool-group">
          <div className="studio-zoom-bar" title="Мащаб на платното">
            <button type="button" onClick={() => handleZoom(zoom - 10)}>−</button>
            <button type="button" title="Мащаб · Ctrl + / Ctrl -" onClick={() => handleZoom(100)}>{zoom}%</button>
            <button type="button" onClick={() => handleZoom(zoom + 10)}>+</button>
          </div>
          <button type="button" className="studio-icon-btn" title={`Преглед на сайта: ${siteTheme === 'dark' ? 'тъмна' : 'светла'} тема`} aria-label="Смени темата на сайта в прегледа" onClick={() => onSiteThemeChange?.(siteTheme === 'dark' ? 'light' : 'dark')}>
            <i className={`fa-solid ${siteTheme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          <button
            type="button"
            className={`studio-icon-btn studio-panel-toggle ${leftOpen ? 'active' : ''}`}
            title={leftOpen ? 'Скрий левия панел' : 'Покажи левия панел'}
            aria-expanded={leftOpen}
            onClick={() => {
              const next = !leftOpen;
              setLeftOpen(next);
              if (next && window.matchMedia('(max-width: 680px)').matches) setRightOpen(false);
            }}
          >
            <i className="fa-solid fa-table-columns" />
          </button>
          <button
            type="button"
            className={`studio-icon-btn studio-panel-toggle ${rightOpen ? 'active' : ''}`}
            title={rightOpen ? 'Скрий десния панел' : 'Покажи десния панел'}
            aria-expanded={rightOpen}
            onClick={() => {
              const next = !rightOpen;
              setRightOpen(next);
              if (next && window.matchMedia('(max-width: 680px)').matches) setLeftOpen(false);
            }}
          >
            <i className="fa-solid fa-sliders" />
          </button>
        </div>
      </div>

      {/* Main 3-Pane Studio Workspace (Canva + Figma Navigation) */}
      <div className={`studio-workspace ${navTool === 'hand' ? 'hand-mode' : ''}`}>
        {/* Canva-style Left Icon Rail */}
        <nav className="studio-canva-rail" aria-label="Студио навигация">
          {[
            ['insert', 'fa-cubes', 'Елементи'],
            ['layouts', 'fa-table-cells-large', 'Дизайни'],
            ['layers', 'fa-layer-group', 'Слоеве'],
            ['themes', 'fa-palette', 'Теми'],
          ].map(([id, icon, label]) => (
            <button
              key={id}
              type="button"
              className={`canva-rail-btn ${leftOpen && leftTab === id ? 'active' : ''}`}
              onClick={() => {
                if (leftOpen && leftTab === id) setLeftOpen(false);
                else {
                  setLeftTab(id);
                  setLeftOpen(true);
                  if (window.matchMedia('(max-width: 680px)').matches) setRightOpen(false);
                }
              }}
            >
              <i className={`fa-solid ${icon}`} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        {/* Left Drawer + Arrow Toggle */}
        <aside className={`studio-left ${leftOpen ? '' : 'collapsed'}`}>
          <div className="studio-panel-scroll">
              <div className={leftTab === 'insert' ? '' : 'studio-hidden'}>
                <div className="studio-section-title">Бързи блокове (Gutenberg)</div>
                <div className="studio-asset-actions">
                  <button type="button" className="studio-asset-button" onClick={() => imageUploadRef.current?.click()} disabled={uploadState === 'Качване…'}>
                    <i className="fa-solid fa-image" /><span><strong>Качи изображение</strong><small>PNG, JPG, GIF или WebP</small></span><i className="fa-solid fa-plus" />
                  </button>
                  <button type="button" className="studio-asset-button" onClick={() => fileUploadRef.current?.click()} disabled={uploadState === 'Качване…'}>
                    <i className="fa-solid fa-paperclip" /><span><strong>Прикачи файл</strong><small>PDF, Office, текст или ZIP</small></span><i className="fa-solid fa-plus" />
                  </button>
                  <input ref={imageUploadRef} type="file" hidden accept=".png,.jpg,.jpeg,.gif,.webp" onChange={(e) => { uploadAsset(e.target.files?.[0], 'image'); e.target.value = ''; }} />
                  <input ref={fileUploadRef} type="file" hidden accept=".pdf,.txt,.md,.csv,.docx,.xlsx,.pptx,.zip" onChange={(e) => { uploadAsset(e.target.files?.[0], 'file'); e.target.value = ''; }} />
                  {uploadState && <div className={`studio-upload-status ${uploadState.startsWith('Качване') ? 'is-busy' : ''}`} role="status">{uploadState}</div>}
                </div>
                <div className="studio-quick-grid">
                  {QUICK_BLOCKS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="studio-quick-card"
                      onClick={() => insertHtml(b.html)}
                    >
                      <i className={`fa-solid ${b.icon}`} />
                      <span>{b.label}</span>
                    </button>
                  ))}
                </div>

                <div className="studio-section-title">Всички елементи (Drag & Drop)</div>
                <div className="studio-gjs-blocks" />
              </div>

              <div className={leftTab === 'layouts' ? '' : 'studio-hidden'}>
                <div className="studio-section-title">Оформления (Google Sites / Canva)</div>
                <div className="studio-layouts-list">
                  {GOOGLE_SITES_LAYOUTS.map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      className="studio-layout-card"
                      onClick={() => insertHtml(layout.html)}
                    >
                      <div className={`layout-wireframe wf-${layout.preview}`} aria-hidden="true">
                        <span /><span /><span />
                      </div>
                      <div className="layout-meta">
                        <strong>{layout.label}</strong>
                        <small>{layout.desc}</small>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className={`studio-gjs-layers ${leftTab === 'layers' ? '' : 'studio-hidden'}`} />

              <div className={leftTab === 'themes' ? 'studio-themes-list' : 'studio-hidden'}>
                <div className="studio-section-title">Визуални теми</div>
                {SITE_THEME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`studio-theme-card ${activeTheme === preset.id ? 'active' : ''}`}
                    onClick={() => applyThemePreset(preset)}
                  >
                    <div className="theme-swatches">
                      {preset.swatch.map((c, idx) => (
                        <span key={idx} style={{ background: c }} />
                      ))}
                    </div>
                    <div className="theme-info">
                      <strong>{preset.name}</strong>
                      <small>{preset.font.split(',')[0]}</small>
                    </div>
                  </button>
                ))}
              </div>
          </div>
          <button
            type="button"
            className="studio-edge-arrow left"
            title={leftOpen ? 'Скрий левия панел' : 'Покажи левия панел'}
            onClick={() => {
              const next = !leftOpen;
              setLeftOpen(next);
              if (next && window.matchMedia('(max-width: 680px)').matches) setRightOpen(false);
            }}
          >
            <i className={`fa-solid fa-chevron-${leftOpen ? 'left' : 'right'}`} />
          </button>
        </aside>

        {/* Center Figma Artboard Canvas */}
        <div
          className="studio-canvas-wrap"
          onPointerMove={(event) => {
            const bounds = event.currentTarget.getBoundingClientRect();
            collaborationRef.current?.onPointer?.((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
          }}
          onPointerDown={(e) => {
            if (!((navTool === 'hand' && e.button === 0) || e.button === 1)) return;
            const canvas = editorRef.current?.Canvas;
            if (!canvas) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            e.currentTarget.classList.add('is-panning');
            const startX = e.clientX;
            const startY = e.clientY;
            const origin = canvas.getCoords();
            const onMove = (ev) => {
              canvas.setCoords(origin.x + ev.clientX - startX, origin.y + ev.clientY - startY);
              setCanvasPosition({ x: origin.x + ev.clientX - startX, y: origin.y + ev.clientY - startY });
            };
            const onUp = () => {
              window.removeEventListener('pointermove', onMove);
              window.removeEventListener('pointerup', onUp);
              window.removeEventListener('pointercancel', onUp);
              e.currentTarget.classList.remove('is-panning');
            };
            window.addEventListener('pointermove', onMove);
            window.addEventListener('pointerup', onUp);
            window.addEventListener('pointercancel', onUp);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setCtxMenu({ x: e.clientX, y: e.clientY });
          }}
        >
          <div ref={hostRef} className="studio-gjs-host" />
          {!canvasHasContent && <div className="studio-canvas-empty" role="status">
            <i className="fa-solid fa-file-circle-plus" aria-hidden="true" />
            <strong>Основното съдържание е празно</strong>
            <span>Заглавието и описанието са в настройките на страницата. Добави блок отляво, за да започнеш.</span>
          </div>}
          {collaboration?.peers?.filter(peer => Number.isFinite(peer.x) && Number.isFinite(peer.y)).map(peer => <div key={peer.connectionId} className="studio-collaborator-cursor" style={{ left: `${peer.x * 100}%`, top: `${peer.y * 100}%`, '--collaborator-color': peer.color }} aria-hidden="true"><i className="fa-solid fa-arrow-pointer" /><span>{peer.name}</span></div>)}
          <input className="canvas-scrollbar-x" aria-label="Хоризонтално придвижване" title="Плъзни за движение наляво и надясно" type="range" min="-1200" max="1200" value={canvasPosition.x} onChange={(e) => { const x = Number(e.target.value); panCanvas(x - canvasPosition.x, 0); }} />
          <input className="canvas-scrollbar-y" aria-label="Вертикално придвижване" title="Плъзни за движение нагоре и надолу" type="range" min="-1200" max="1200" value={canvasPosition.y} onChange={(e) => { const y = Number(e.target.value); panCanvas(0, y - canvasPosition.y); }} />
        </div>

        {/* Right Sidebar: Figma Design Inspector + WordPress Page Settings + Arrow Toggle */}
        <aside className={`studio-right ${rightOpen ? '' : 'collapsed'}`}>
          <button
            type="button"
            className="studio-edge-arrow right"
            title={rightOpen ? 'Скрий десния панел' : 'Покажи десния панел'}
            onClick={() => {
              const next = !rightOpen;
              setRightOpen(next);
              if (next && window.matchMedia('(max-width: 680px)').matches) setLeftOpen(false);
            }}
          >
            <i className={`fa-solid fa-chevron-${rightOpen ? 'right' : 'left'}`} />
          </button>
          <nav className={`studio-tabs two-up ${rightOpen ? '' : 'collapsed-tabs'}`}>
                <button
                  type="button"
                  className={rightTab === 'design' ? 'active' : ''}
                  onClick={() => setRightTab('design')}
                >
                  <i className="fa-solid fa-pen-ruler" />
                  <span>Дизайн (Figma)</span>
                </button>
                <button
                  type="button"
                  className={rightTab === 'page' ? 'active' : ''}
                  onClick={() => setRightTab('page')}
                >
                  <i className="fa-solid fa-file-lines" />
                  <span>{pageTabLabel}</span>
                </button>
          </nav>

          <div className="studio-panel-scroll">
                <div className={rightTab === 'design' ? '' : 'studio-hidden'}>
                  <div className="studio-gjs-selectors" />
                  <div className="studio-gjs-traits" />
                  <div className="studio-gjs-styles" />
                  <section className="studio-right-align">
                    <h4>Подравняване на текста</h4>
                    <div className="studio-right-align-buttons" role="group" aria-label="Подравняване на текста">
                      {[
                        ['left', 'Наляво'],
                        ['center', 'Центрирано'],
                        ['right', 'Надясно'],
                        ['justify', 'Двустранно'],
                      ].map(([align, label]) => <button key={align} type="button" title={`Подравни ${label.toLowerCase()}`} aria-label={`Подравни ${label.toLowerCase()}`} disabled={!hasSelectedCanvasElement} onClick={() => applyTextAlignment(align)}><i className={`fa-solid fa-align-${align}`} /><span>{label}</span></button>)}
                    </div>
                  </section>
                </div>
                <div className={rightTab === 'page' ? 'studio-page-settings' : 'studio-hidden'}>
                  {sidebarContent}
                </div>
          </div>
        </aside>
      </div>

      {clipboardHistoryOpen && (
        <section className="studio-clipboard-history" aria-label="История на клипборда" onClick={(event) => event.stopPropagation()}>
          <header>
            <strong>История на клипборда</strong>
            <div>
              <span>Ctrl+Alt+V</span>
              <button type="button" title="Изчисти историята" aria-label="Изчисти историята" onClick={() => { clipboardHistoryRef.current = []; componentClipboardRef.current = { items: [], parent: null, index: null }; setClipboardHistory([]); }}><i className="fa-solid fa-trash-can" /></button>
              <button type="button" title="Затвори" aria-label="Затвори" onClick={() => setClipboardHistoryOpen(false)}><i className="fa-solid fa-xmark" /></button>
            </div>
          </header>
          {clipboardHistory.length ? (
            <div className="studio-clipboard-items">
              {clipboardHistory.map((entry) => (
                <button type="button" className="studio-clipboard-entry" key={entry.id} onClick={() => pasteClipboardEntry(entry.id)}>
                  <i className={`fa-solid ${entry.kind === 'Изрязано' ? 'fa-scissors' : 'fa-copy'}`} />
                  <span><strong>{entry.label}</strong><small>{entry.preview || entry.kind}</small></span>
                  <kbd>Постави</kbd>
                </button>
              ))}
            </div>
          ) : <p>Копирай или изрежи елемент от платното, за да се появи тук.</p>}
        </section>
      )}

      {/* Right-click Context Menu */}
      {ctxMenu && (
        <div
          className="studio-context-menu"
          style={{ top: ctxMenu.y, left: ctxMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="studio-context-heading">Действия за елемента</div>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => { copySelectedComponents(false); setCtxMenu(null); }}><i className="fa-regular fa-copy" /><span>Копирай елемента</span><kbd>Ctrl+C</kbd></button>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => { copySelectedComponents(true); setCtxMenu(null); }}><i className="fa-solid fa-scissors" /><span>Изрежи елемента</span><kbd>Ctrl+X</kbd></button>
          <button type="button" disabled={!componentClipboardRef.current.items?.length} onClick={() => { pasteClipboardEntry(componentClipboardRef.current.id); setCtxMenu(null); }}><i className="fa-regular fa-clipboard" /><span>Постави елемент</span><kbd>Ctrl+V</kbd></button>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => { duplicateSelected(); setCtxMenu(null); }}><i className="fa-regular fa-clone" /><span>Дублирай</span></button>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => { moveSelected(-1); setCtxMenu(null); }}><i className="fa-solid fa-arrow-up" /><span>Премести нагоре</span></button>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => { moveSelected(1); setCtxMenu(null); }}><i className="fa-solid fa-arrow-down" /><span>Премести надолу</span></button>
          <div className="studio-context-separator" />
          <label className="studio-context-color"><span><i className="fa-solid fa-fill-drip" /> Фон на избрания елемент</span><input type="color" value={elementBackground} disabled={!hasSelectedCanvasElement} onChange={(event) => applyElementBackground(event.target.value)} /></label>
          <button type="button" disabled={!hasSelectedCanvasElement} onClick={() => applyElementBackground('transparent')}><i className="fa-solid fa-eraser" /><span>Премахни фона на елемента</span></button>
          <div className="studio-context-align" aria-label="Подравняване на съдържанието">
            <span>Подравняване</span>
            {[
              ['left', 'Наляво'],
              ['center', 'Центрирано'],
              ['right', 'Надясно'],
              ['justify', 'Двустранно'],
            ].map(([align, label]) => <button key={align} type="button" title={`Подравни ${label.toLowerCase()}`} aria-label={`Подравни ${label.toLowerCase()}`} disabled={!hasSelectedCanvasElement} onClick={() => applyTextAlignment(align)}><i className={`fa-solid fa-align-${align}`} /></button>)}
          </div>
          <button type="button" onClick={() => { toggleOutlines(); setCtxMenu(null); }}><i className="fa-solid fa-vector-square" /><span>{showOutlines ? 'Скрий контурите' : 'Покажи контурите'}</span></button>
          {canChangeSiteBackground && <>
            <div className="studio-context-separator" />
            <div className="studio-context-heading">Общ фон на сайта</div>
            <label className="studio-context-color"><span>Светла тема</span><input type="color" value={siteBackground.light || '#faf8f3'} onChange={(event) => onSiteBackgroundChange?.({ ...siteBackground, light: event.target.value })} /></label>
            <label className="studio-context-color"><span>Тъмна тема</span><input type="color" value={siteBackground.dark || '#121519'} onChange={(event) => onSiteBackgroundChange?.({ ...siteBackground, dark: event.target.value })} /></label>
            <button type="button" className="studio-context-publish" onClick={saveSiteBackground}><i className="fa-solid fa-cloud-arrow-up" /><span>Запази и публикувай фона</span></button>
            {siteBackgroundStatus && <small className="studio-context-status">{siteBackgroundStatus}</small>}
          </>}
          <div className="studio-context-separator" />
          <button type="button" className="danger" disabled={!hasSelectedCanvasElement} onClick={() => { deleteSelected(); setCtxMenu(null); }}><i className="fa-solid fa-trash" /><span>Изтрий елемента</span><kbd>Delete</kbd></button>
        </div>
      )}
    </div>
  );
}
