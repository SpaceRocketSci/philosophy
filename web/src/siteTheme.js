export const SITE_THEME_PREVIEW_CSS = `
:root, :root[data-theme="light"] {
  color-scheme: light;
  --paper: #faf8f3;
  --paper-elevated: #ffffff;
  --ink: #1b1e1a;
  --ink-soft: #40443d;
  --muted: #73766c;
  --line: #e4e1d6;
  --accent: #9c4a31;
  --accent-soft: color-mix(in srgb, var(--accent) 11%, transparent);
  --sage: #2e6650;
  --serif: 'Cormorant Garamond', 'Iowan Old Style', Georgia, serif;
  --display: 'Manrope', 'DM Sans', system-ui, sans-serif;
  --sans: 'DM Sans', 'Segoe UI', system-ui, sans-serif;
  --shadow-sm: 0 2px 12px rgba(27, 30, 26, .04);
  --shadow-md: 0 14px 40px rgba(27, 30, 26, .08);
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --paper: #121519;
  --paper-elevated: #191d23;
  --ink: #eef1f5;
  --ink-soft: #c5cbd4;
  --muted: #8e96a3;
  --line: #282e37;
  --accent: #df9476;
  --accent-soft: color-mix(in srgb, var(--accent) 15%, transparent);
  --sage: #58b891;
  --serif: 'Cormorant Garamond', 'Iowan Old Style', Georgia, serif;
  --display: 'Manrope', 'DM Sans', system-ui, sans-serif;
  --sans: 'DM Sans', 'Segoe UI', system-ui, sans-serif;
  --shadow-sm: 0 2px 12px rgba(0, 0, 0, .25);
  --shadow-md: 0 18px 46px rgba(0, 0, 0, .4);
}
html, body { min-height: 100%; }
body {
  margin: 0;
  min-height: 100vh;
  padding: 24px;
  background: var(--paper);
  color: var(--ink);
  font-family: 'DM Sans', system-ui, sans-serif;
  line-height: 1.65;
  transition: background-color .2s ease, color .2s ease;
}
`;

export const SITE_SHELL_PREVIEW_CSS = `
* { box-sizing: border-box; }
body { overflow-x: hidden; }
.site-header { position: sticky; top: 0; z-index: 4; background: color-mix(in srgb, var(--paper) 94%, transparent); border-bottom: 1px solid var(--line); backdrop-filter: blur(12px); }
.site-header-inner, #site-content, .site-footer-inner { width: calc(100% - 48px); max-width: 1040px; margin-inline: auto; }
.site-header-inner { min-height: 72px; display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.site-brand { display: flex; align-items: center; gap: 10px; color: var(--ink); font: 700 22px var(--serif); text-decoration: none; }
.site-brand small { display: block; margin-top: 2px; color: var(--muted); font: 400 11px var(--sans); }
.site-brand img, .site-brand-logo { display: block; width: auto; max-width: 160px; max-height: 44px; object-fit: contain; }
#site-nav { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
#site-nav a { padding: 7px 12px; border-radius: 20px; color: var(--muted); font-size: 13px; text-decoration: none; }
#site-nav a[aria-current=page] { color: var(--accent); background: var(--accent-soft); }
#site-content { min-height: 64vh; padding-block: 48px 68px; }
#site-content > article { max-width: 840px; margin-inline: auto; }
.article-header { max-width: 760px; margin: 0 auto 34px; }
.article-eyebrow { color: var(--accent); font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
.article-title { margin: 12px 0; color: var(--ink); font: 600 clamp(38px, 6vw, 64px)/1.04 var(--serif); letter-spacing: -.03em; overflow-wrap: anywhere; }
.article-summary { color: var(--muted); font: 400 19px/1.6 var(--serif); }
.article-body { max-width: 760px; margin: auto; color: var(--ink-soft); font: 17px/1.85 var(--sans); overflow-wrap: anywhere; }
.article-body h2, .article-body h3 { color: var(--ink); font-family: var(--serif); line-height: 1.2; }
.article-body h2 { margin-top: 1.6em; font-size: 32px; }
.article-body a { color: var(--accent); }
.article-body img, #site-content img { max-width: 100%; height: auto; }
.article-body blockquote { margin: 28px 0; padding: 16px 22px; border-left: 3px solid var(--accent); background: var(--accent-soft); color: var(--ink); font: italic 20px/1.6 var(--serif); }
.site-footer { border-top: 1px solid var(--line); padding: 24px 0; color: var(--muted); }
.site-footer-inner { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
@media (max-width: 640px) { .site-header-inner, #site-content, .site-footer-inner { width: calc(100% - 28px); } .site-header-inner { align-items: flex-start; flex-direction: column; padding: 12px 0; gap: 8px; } #site-nav { width: 100%; } #site-content { padding-block: 32px 48px; } }
`;

export const SITE_CANVAS_PREVIEW_CSS = `
html, body { min-width: 0; max-width: 100%; overflow-x: hidden; }
body {
  display: block;
  margin: 0;
  min-height: 100vh;
  padding: 24px;
  background: var(--paper);
  color: var(--ink);
  font-family: var(--sans);
  line-height: 1.65;
  overflow-wrap: anywhere;
}
body > * { max-width: 100%; }
:where(body) p { margin: 0 0 1.2em; color: var(--ink-soft); }
:where(body) h1,
:where(body) h2,
:where(body) h3,
:where(body) h4 {
  color: var(--ink);
  font-family: var(--serif);
  font-weight: 600;
  line-height: 1.18;
  letter-spacing: -0.02em;
  margin: 1.4em 0 0.5em;
}
:where(body) h1 { font-size: clamp(32px, 5vw, 52px); margin-top: 0; }
:where(body) h2 { font-size: clamp(24px, 3.4vw, 34px); }
:where(body) h3 { font-size: clamp(20px, 2.6vw, 26px); }
:where(body) a {
  color: var(--accent);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
}
:where(body) blockquote {
  margin: 1.8em 0;
  padding: 14px 22px;
  border-left: 3px solid var(--accent);
  background: var(--accent-soft);
  border-radius: 0 10px 10px 0;
  color: var(--ink);
  font: italic 1.1em/1.6 var(--serif);
}
:where(body) ul, :where(body) ol { padding-left: 1.4em; color: var(--ink-soft); }
:where(body) li { margin: 0.4em 0; }
:where(body) hr { width: 64px; margin: 2.5em auto; border: 0; border-top: 1.5px solid var(--accent); opacity: 0.5; }
:where(body) table { width: 100%; max-width: 100%; border-collapse: collapse; margin: 1.6em 0; font: 14px/1.6 var(--sans); background: var(--paper-elevated); border: 1px solid var(--line); }
:where(body) th, :where(body) td { padding: 10px 14px; border-bottom: 1px solid var(--line); text-align: left; }
:where(body) th { color: var(--accent); font-weight: 700; background: var(--accent-soft); }
:where(body) pre { max-width: 100%; overflow-x: auto; padding: 16px 18px; border-radius: 10px; border: 1px solid var(--line); background: var(--paper-elevated); font: 13px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace; }
:where(body) code { font: 0.85em ui-monospace, SFMono-Regular, Menlo, monospace; background: var(--accent-soft); padding: 2px 6px; border-radius: 4px; }
:where(body) pre code { background: none; padding: 0; }
:where(body) img, :where(body) video { max-width: 100%; height: auto; }
:where(body) iframe { max-width: 100%; }
`;
