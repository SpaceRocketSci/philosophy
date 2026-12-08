import React, { useMemo, useRef, useState } from 'react';
import Editor from '@monaco-editor/react';

function splitHtmlAndCss(raw) {
  const source = String(raw || '');
  const styleMatch = source.match(/<style(?:\s+data-cms-style)?[^>]*>([\s\S]*?)<\/style>/i);
  const cssPart = styleMatch ? styleMatch[1].trim() : '';
  const htmlPart = source.replace(/<style(?:\s+data-cms-style)?[^>]*>[\s\S]*?<\/style>/gi, '').trim();
  return { htmlPart, cssPart };
}

function combineHtmlAndCss(htmlPart, cssPart) {
  const cleanCss = (cssPart || '').trim();
  const cleanHtml = (htmlPart || '').trim();
  if (!cleanCss) return cleanHtml;
  return `<style data-cms-style>\n${cleanCss}\n</style>\n${cleanHtml}`;
}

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
  value,
  onChange,
  meta,
  onMetaChange,
  height = 'calc(100vh - 130px)',
}) {
  const isSingleCss = mode === 'theme';
  const isSingleHtml = mode === 'template';
  const monacoEditorRef = useRef(null);

  const parsed = useMemo(() => splitHtmlAndCss(value), [value]);

  const initialFiles = useMemo(() => {
    if (isSingleCss) {
      return [{ id: 'theme.css', name: 'theme.css', lang: 'css', folder: 'styles' }];
    }
    if (isSingleHtml) {
      return [{ id: 'template.html', name: 'template.html', lang: 'html', folder: 'templates' }];
    }
    return [
      { id: 'page.html', name: 'page.html', lang: 'html', folder: 'src' },
      { id: 'styles.css', name: 'styles.css', lang: 'css', folder: 'src' },
      { id: 'meta.json', name: 'meta.json', lang: 'json', folder: 'src' },
    ];
  }, [isSingleCss, isSingleHtml]);

  const [openTabs, setOpenTabs] = useState(() => initialFiles.map((f) => f.id));
  const [activeFile, setActiveFile] = useState(() => initialFiles[0].id);
  const [activity, setActivity] = useState('explorer'); // explorer | search | snippets
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(!isSingleCss);
  const [previewDevice, setPreviewDevice] = useState('desktop');
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState('problems');
  const [searchQuery, setSearchQuery] = useState('');
  const [cursor, setCursor] = useState({ ln: 1, col: 1 });
  const [wordWrap, setWordWrap] = useState('on');
  const [zoomPct, setZoomPct] = useState(100);
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, target }
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');

  const fileContents = useMemo(() => {
    if (isSingleCss) return { 'theme.css': value || '' };
    if (isSingleHtml) return { 'template.html': value || '' };
    return {
      'page.html': parsed.htmlPart,
      'styles.css': parsed.cssPart,
      'meta.json': JSON.stringify(
        {
          title: meta?.title || '',
          slug: meta?.slug || '',
          template: meta?.template || 'Default',
          status: meta?.status ? 'published' : 'draft',
          summary: meta?.summary || '',
        },
        null,
        2
      ),
    };
  }, [isSingleCss, isSingleHtml, value, parsed, meta]);

  function handleCodeChange(nextVal) {
    const val = nextVal ?? '';
    if (isSingleCss || isSingleHtml) {
      onChange(val);
      return;
    }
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
      } catch {
        // Ignore invalid intermediate JSON while typing
      }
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

  function formatCurrentFile() {
    const ed = monacoEditorRef.current;
    if (ed) {
      ed.getAction('editor.action.formatDocument')?.run();
    }
  }

  const activeMeta = initialFiles.find((f) => f.id === activeFile) || initialFiles[0];

  const previewDoc = useMemo(() => {
    if (isSingleCss) {
      return `<!doctype html><html><head><style>${value || ''}</style></head><body style="padding:24px;font-family:sans-serif"><h1>Примерен преглед на тема</h1><p>Това е параграф с активните CSS стилове.</p><a href="#">Примерна връзка</a></body></html>`;
    }
    if (isSingleHtml) {
      return (value || '')
        .replaceAll('{{title}}', 'Заглавие на страницата')
        .replaceAll('{{summary}}', 'Кратко описание на философския текст.')
        .replaceAll('{{content}}', '<p>Основно съдържание на статията...</p>');
    }
    return `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:24px;font-family:'DM Sans',system-ui,sans-serif;color:#1b1e1a;line-height:1.6}${parsed.cssPart}</style></head><body>${parsed.htmlPart}</body></html>`;
  }, [isSingleCss, isSingleHtml, value, parsed]);

  const diagnostics = useMemo(() => {
    const issues = [];
    const htmlStr = fileContents['page.html'] || fileContents['template.html'] || '';
    if (htmlStr.includes('<script')) {
      issues.push({
        type: 'warning',
        file: activeFile,
        msg: 'Открит е <script> таг — ще бъде премахнат при публикуване от защитния филтър.',
      });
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
    return <span className="vsc-ficon json">{'{}'}</span>;
  };

  return (
    <div
      className="vsc-workbench"
      style={{ height }}
      onClick={() => ctxMenu && setCtxMenu(null)}
    >
      {/* VS Code Title Bar */}
      <div className="vsc-titlebar">
        <div className="vsc-window-dots" aria-hidden="true">
          <span className="dot red" />
          <span className="dot yellow" />
          <span className="dot green" />
        </div>
        <button
          type="button"
          className="vsc-command-bar"
          onClick={() => setPaletteOpen(!paletteOpen)}
          title="Отвори командна палитра"
        >
          <i className="fa-solid fa-magnifying-glass" />
          <span>philosophy-cms — {activeFile} (VS Code Web)</span>
        </button>
        <div className="vsc-title-actions">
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
            title="Покажи/скрий долен панел"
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
        </div>
      </div>

      {/* Command Palette Overlay */}
      {paletteOpen && (
        <div className="vsc-palette-backdrop" onMouseDown={() => setPaletteOpen(false)}>
          <div className="vsc-palette" onMouseDown={(e) => e.stopPropagation()}>
            <input
              autoFocus
              placeholder="Търси файл или команда (напр. page.html, format, preview)..."
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
            />
            <div className="vsc-palette-list">
              {initialFiles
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
                  formatCurrentFile();
                  setPaletteOpen(false);
                }}
              >
                <i className="fa-solid fa-wand-magic-sparkles" />
                <span>Format Document</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWordWrap(wordWrap === 'on' ? 'off' : 'on');
                  setPaletteOpen(false);
                }}
              >
                <i className="fa-solid fa-align-left" />
                <span>Toggle Word Wrap</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(!previewOpen);
                  setPaletteOpen(false);
                }}
              >
                <i className="fa-solid fa-eye" />
                <span>Toggle Live Preview</span>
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
            ['snippets', 'fa-cubes', 'Снипети'],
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
                <div className="vsc-sidebar-header">EXPLORER</div>
                <div className="vsc-tree-root">
                  <div className="vsc-tree-folder">
                    <i className="fa-solid fa-chevron-down" />
                    <span>PHILOSOPHY-CMS</span>
                  </div>
                  <div className="vsc-tree-items">
                    {initialFiles.map((f) => (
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
                </div>
              </>
            )}

            {activity === 'search' && (
              <>
                <div className="vsc-sidebar-header">SEARCH</div>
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

            {activity === 'snippets' && (
              <>
                <div className="vsc-sidebar-header">SNIPPETS</div>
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
                            : initialFiles[0].id;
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
                  const f = initialFiles.find((x) => x.id === tabId) || initialFiles[0];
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
                  <button type="button" onClick={formatCurrentFile} title="Форматирай документа (Format)">
                    <i className="fa-solid fa-wand-magic-sparkles" />
                  </button>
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
                  value={fileContents[activeFile] || ''}
                  theme="vs-dark"
                  onChange={handleCodeChange}
                  onMount={(editor) => {
                    monacoEditorRef.current = editor;
                    editor.onDidChangeCursorPosition((e) => {
                      setCursor({ ln: e.position.lineNumber, col: e.position.column });
                    });
                  }}
                  options={{
                    fontSize: Math.round(13.5 * (zoomPct / 100)),
                    fontFamily: "'JetBrains Mono', Consolas, 'Courier New', monospace",
                    minimap: { enabled: true },
                    contextmenu: true,
                    wordWrap,
                    automaticLayout: true,
                    tabSize: 2,
                    bracketPairColorization: { enabled: true },
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    padding: { top: 10 },
                    scrollBeyondLastLine: false,
                  }}
                />
              </div>
            </div>

            {/* Split Live Preview */}
            {previewOpen && (
              <div className="vsc-preview-pane">
                <div className="vsc-preview-bar">
                  <span>LIVE PREVIEW</span>
                  <div className="vsc-preview-devices">
                    {[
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
                  </div>
                </div>
                <div className="vsc-preview-stage">
                  <iframe
                    title="VS Code Live Preview"
                    className={`vsc-preview-frame ${previewDevice}`}
                    sandbox="allow-same-origin"
                    srcDoc={previewDoc}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Bottom Panel */}
          {panelOpen && (
            <div className="vsc-bottom-panel">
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
                  className="vsc-panel-close"
                  onClick={() => setPanelOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="vsc-panel-body">
                {panelTab === 'problems' ? (
                  diagnostics.length ? (
                    diagnostics.map((d, i) => (
                      <div key={i} className="vsc-problem-row">
                        <i className="fa-solid fa-triangle-exclamation" />
                        <span>{d.msg}</span>
                        <small>{d.file}</small>
                      </div>
                    ))
                  ) : (
                    <div className="vsc-muted-note">Няма открити проблеми в работното пространство.</div>
                  )
                ) : (
                  <div className="vsc-output-log">
                    [philosophy-cms] Monaco VS Code Engine активен · HTML ({(fileContents['page.html'] || '').length} B) · CSS ({(fileContents['styles.css'] || '').length} B)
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
          <button
            type="button"
            onClick={() => {
              setPreviewOpen(!previewOpen);
              setCtxMenu(null);
            }}
          >
            <i className="fa-solid fa-eye" />
            <span>Toggle Live Preview</span>
          </button>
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
        </div>
        <div className="vsc-status-right">
          <span>
            Ln {cursor.ln}, Col {cursor.col}
          </span>
          <div className="vsc-zoom-bar" title="Мащаб на редактора">
            <button type="button" onClick={() => setZoomPct((z) => Math.max(70, z - 10))}>−</button>
            <button type="button" onClick={() => setZoomPct(100)}>{zoomPct}%</button>
            <button type="button" onClick={() => setZoomPct((z) => Math.min(180, z + 10))}>+</button>
          </div>
          <span>UTF-8</span>
          <span>{activeMeta.lang.toUpperCase()}</span>
          <button
            type="button"
            className="vsc-status-item"
            onClick={() => setWordWrap(wordWrap === 'on' ? 'off' : 'on')}
            title="Превключи Word Wrap"
          >
            Wrap: {wordWrap === 'on' ? 'On' : 'Off'}
          </button>
          <button type="button" className="vsc-status-item" onClick={formatCurrentFile}>
            Format
          </button>
          <button type="button" className="vsc-status-item" onClick={() => setPreviewOpen(!previewOpen)}>
            {previewOpen ? '● Live' : '○ Preview'}
          </button>
        </div>
      </footer>
    </div>
  );
}
