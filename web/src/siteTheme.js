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
