import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'jose';
import sanitizeHtml from 'sanitize-html';
import { PageCollaborationRoom } from './collaboration.js';
export { PageCollaborationRoom };

const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const text = (value, limit = 10000) => String(value ?? '').trim().slice(0, limit);
const hexColor = (value, fallback) => /^#[0-9a-f]{6}$/i.test(String(value || '')) ? String(value).toLowerCase() : fallback;
const httpsAsset = value => { const source=text(value,500);if(!source)return '';try{const url=new URL(source);return url.protocol==='https:'&&!url.username&&!url.password?url.toString():''}catch{return ''} };
const slugify = value => text(value, 120).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
const editorConfig = { bold:true,italic:true,underline:true,strike:true,headings:true,lists:true,taskLists:true,links:true,images:true,tables:true,code:true,alignment:true,blockquote:true,highlight:true,textColor:true,scriptText:true,animations:true };
const safeOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img','figure','figcaption','table','thead','tbody','tr','th','td','span','mark','sub','sup','u','s']),
  allowedAttributes: { ...sanitizeHtml.defaults.allowedAttributes, a:['href','name','target','rel','download'], img:['src','alt','width','height','style','loading','data-animation','class'], figure:['style'], figcaption:['style'], td:['colspan','rowspan','style'], th:['colspan','rowspan','style'], span:['style'], mark:['data-color','style'], p:['style','data-animation'], h1:['style','data-animation'], h2:['style','data-animation'], h3:['style','data-animation'], blockquote:['style','data-animation'] },
  allowedStyles: { '*': { 'text-align': [/^(left|right|center|justify)$/], color: [/^(#[0-9a-f]{3,8}|rgb\([\d\s,.%]+\))$/i], 'background-color': [/^(#[0-9a-f]{3,8}|rgb\([\d\s,.%]+\))$/i], display: [/^(block|inline|inline-block)$/], width: [/^(auto|\d+(?:\.\d+)?(?:px|%|vw))$/], 'max-width': [/^(none|\d+(?:\.\d+)?(?:px|%|vw))$/], height: [/^(auto|\d+(?:\.\d+)?(?:px|%|vh))$/], margin: [/^(auto|0|\d+(?:\.\d+)?(?:px|rem|em|%)\s*(auto|\d+(?:\.\d+)?(?:px|rem|em|%))?(?:\s*\d+(?:\.\d+)?(?:px|rem|em|%))?(?:\s*\d+(?:\.\d+)?(?:px|rem|em|%))?)$/], 'margin-top': [/^(auto|0|\d+(?:\.\d+)?(?:px|rem|em|%))$/], 'margin-bottom': [/^(auto|0|\d+(?:\.\d+)?(?:px|rem|em|%))$/], 'border-radius': [/^\d+(?:\.\d+)?(?:px|rem|em|%)$/], 'font-size': [/^\d+(?:\.\d+)?(?:px|rem|em|%)$/] } }
};
const MEDIA_TYPES = {
  png: { mime: ['image/png'], signature: bytes => bytes.length >= 8 && [137,80,78,71,13,10,26,10].every((value, i) => bytes[i] === value) },
  jpg: { mime: ['image/jpeg'], signature: bytes => bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 },
  jpeg: { mime: ['image/jpeg'], signature: bytes => bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 },
  gif: { mime: ['image/gif'], signature: bytes => ['GIF87a', 'GIF89a'].some(mark => new TextDecoder().decode(bytes.subarray(0, 6)) === mark) },
  webp: { mime: ['image/webp'], signature: bytes => bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP' },
  ico: { mime: ['image/x-icon','image/vnd.microsoft.icon'], signature: bytes => bytes.length >= 22 && bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0 },
  pdf: { mime: ['application/pdf'], signature: bytes => new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-' },
  zip: { mime: ['application/zip', 'application/x-zip-compressed'], signature: bytes => bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && [3, 5, 7].includes(bytes[2]) && [4, 6, 8].includes(bytes[3]) },
  docx: { mime: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], signature: bytes => bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && [3, 5, 7].includes(bytes[2]) && [4, 6, 8].includes(bytes[3]) },
  xlsx: { mime: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], signature: bytes => bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && [3, 5, 7].includes(bytes[2]) && [4, 6, 8].includes(bytes[3]) },
  pptx: { mime: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'], signature: bytes => bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && [3, 5, 7].includes(bytes[2]) && [4, 6, 8].includes(bytes[3]) },
  txt: { mime: ['text/plain', 'application/octet-stream'], signature: isSafeTextFile },
  md: { mime: ['text/markdown', 'text/plain', 'application/octet-stream'], signature: isSafeTextFile },
  csv: { mime: ['text/csv', 'text/plain', 'application/vnd.ms-excel', 'application/octet-stream'], signature: isSafeTextFile },
};
function isSafeTextFile(bytes) {
  if (bytes.includes(0)) return false;
  const sample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 8192)));
  return !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(sample);
}
const cssProperties = new Set(['display','position','top','right','bottom','left','z-index','float','clear','overflow','width','max-width','min-width','height','max-height','min-height','margin','margin-top','margin-right','margin-bottom','margin-left','padding','padding-top','padding-right','padding-bottom','padding-left','color','background','background-color','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align','text-decoration','text-transform','border','border-color','border-width','border-style','border-radius','box-shadow','gap','grid-template-columns','align-items','justify-content','object-fit','opacity']);
function safeCss(source) {
  const declarations = body => body.split(';').map(part => { const i=part.indexOf(':'); if(i<1)return ''; const key=part.slice(0,i).trim().toLowerCase(), value=part.slice(i+1).trim(); if(!cssProperties.has(key)||!value||/[<>\\]|url\s*\(|expression|javascript:|@import/i.test(value))return ''; if(!/^[a-zA-Z0-9\s#%(),.'"/-]+$/.test(value))return ''; return `${key}:${value}` }).filter(Boolean).join(';');
  const rules = input => { let out='',i=0; while(i<input.length){const open=input.indexOf('{',i);if(open<0)break;const head=input.slice(i,open).trim();let depth=1,end=open+1;while(end<input.length&&depth){if(input[end]==='{')depth++;else if(input[end]==='}')depth--;end++}if(depth)break;const body=input.slice(open+1,end-1);if(/^@media\s*\((?:max|min)-width\s*:\s*\d+(?:\.\d+)?(?:px|em|rem)\)$/i.test(head)){const nested=rules(body);if(nested)out+=`${head}{${nested}}`}else if(/^[.#a-zA-Z0-9_ ,>:+~*\[\]="'-]+$/.test(head)){const safe=declarations(body);if(safe)out+=`${head}{${safe}}`}i=end}return out};
  return rules(String(source).replace(/<\/style/gi,'').replace(/@import[^;]*;?/gi,''));
}
function sanitizePageContent(content) {
  const styles=[];
  const html=String(content||'').replace(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi,(_all,css)=>{const safe=safeCss(css);if(safe)styles.push(safe);return ''});
  const safeHtml=sanitizeHtml(html,safeOptions);
  return styles.length?`<style>${styles.join('\n')}</style>${safeHtml}`:safeHtml;
}
const templateBaseStyles = {
  'Есе и цитат': '.essay-layout{max-width:760px;margin:0 auto;padding:24px 12px}.essay-layout .article-header{text-align:center;margin:0 auto 42px}.essay-layout .article-eyebrow{letter-spacing:.14em;text-transform:uppercase}.essay-layout .article-title{max-width:700px;margin:16px auto;font-size:clamp(38px,6vw,64px);line-height:1.04}.essay-layout .article-summary{max-width:620px;margin:0 auto;font-size:20px}.essay-layout .article-body{font-size:18px;line-height:1.9}.essay-layout .article-body blockquote{margin:34px 0;padding:18px 24px;border-left:3px solid var(--accent);background:var(--accent-soft);font:italic 22px/1.6 var(--serif)}.essay-layout>footer{margin-top:42px;padding-top:18px;border-top:1px solid var(--line);text-align:center;color:var(--muted)}',
  'Тематичен обзор': '.review-layout{max-width:980px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(210px,.65fr);gap:clamp(24px,5vw,64px);align-items:start}.review-layout>.article-header{position:sticky;top:24px;margin:0;padding:28px;border:1px solid var(--line);border-radius:16px;background:var(--paper-elevated);box-shadow:var(--shadow-sm)}.review-layout>.article-header .article-title{font-size:clamp(34px,4vw,48px)}.review-layout>.article-body{padding:10px 0;font-size:17px;line-height:1.85}.review-layout>.article-body h2{padding-bottom:10px;border-bottom:1px solid var(--line)}.review-layout>.article-body hr{border:0;border-top:1px solid var(--line);margin:24px 0}@media(max-width:700px){.review-layout{grid-template-columns:1fr}.review-layout>.article-header{position:static}}',
  'Визуален обзор': '.visual-overview{max-width:980px;margin:auto}.visual-overview>.article-header{padding:clamp(28px,6vw,72px);border-radius:22px;background:linear-gradient(135deg,var(--accent-soft),var(--paper-elevated));border:1px solid var(--line)}.visual-overview .article-eyebrow{color:var(--accent);font-weight:700;letter-spacing:.12em;text-transform:uppercase}.visual-overview .article-title{max-width:760px;margin:18px 0;font-size:clamp(42px,7vw,76px);line-height:1}.visual-overview .article-summary{max-width:660px;font-size:clamp(18px,2.4vw,24px);line-height:1.6}.visual-overview>.article-body{max-width:760px;margin:36px auto;font-size:18px;line-height:1.9}.visual-overview blockquote{margin:32px 0;padding:20px 24px;border-left:4px solid var(--accent);border-radius:0 12px 12px 0;background:var(--paper-elevated);box-shadow:var(--shadow-sm);font:italic 22px/1.6 var(--serif)}',
  'Карти за идеи': '.idea-cards{max-width:1000px;margin:auto}.idea-cards>.article-header{max-width:760px;margin:0 auto 34px;text-align:center}.idea-cards>.article-header .article-title{font-size:clamp(36px,6vw,60px)}.idea-cards>.article-body{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:16px;align-items:start}.idea-cards>.article-body>h2,.idea-cards>.article-body>h3{grid-column:1/-1;margin-bottom:0}.idea-cards>.article-body>p,.idea-cards>.article-body>blockquote,.idea-cards>.article-body>ul,.idea-cards>.article-body>ol{margin:0;padding:18px;border:1px solid var(--line);border-radius:14px;background:var(--paper-elevated);box-shadow:var(--shadow-sm)}.idea-cards>.article-body>blockquote{border-left:3px solid var(--accent);background:var(--accent-soft);font:italic 19px/1.6 var(--serif)}@media(max-width:600px){.idea-cards>.article-body{grid-template-columns:1fr}}',
};
function sanitizeTemplate(template) {
  const markup=sanitizePageContent(template.markup||'');
  const base=templateBaseStyles[template.name]||'';
  return {...template,markup:base?`${markup}<style>${safeCss(base)}</style>`:markup};
}
const first = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).first();
const rows = async (env, sql, ...args) => (await env.DB.prepare(sql).bind(...args).all()).results;
const run = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).run();
const reply = (body, status = 200, headers = {}) => Response.json(body, { status, headers });
const b64 = bytes => { let binary=''; for(let i=0;i<bytes.length;i+=0x8000) binary += String.fromCharCode(...bytes.subarray(i,i+0x8000)); return btoa(binary); };

function cors(response, origin, allowed) {
  const headers = new Headers(response.headers);
  if (origin && origin === allowed) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Expose-Headers', 'Accept-Ranges,Content-Length,Content-Range,Content-Type,ETag,Last-Modified');
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Headers', 'Authorization,Content-Type,If-Modified-Since,If-None-Match,If-Range,Range');
  headers.set('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
  headers.set('Access-Control-Max-Age', '86400');
  return new Response(response.body, { status: response.status, headers });
}

async function identity(request, env) {
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer:`https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`, audience:env.FIREBASE_PROJECT_ID, algorithms:['RS256'] });
    if (typeof payload.email !== 'string' || typeof payload.sub !== 'string') return null;
    const email = payload.email.toLowerCase();
    let user = await first(env, 'SELECT * FROM users WHERE lower(email)=?', email);
    if (!user && email === String(env.OWNER_EMAIL || '').toLowerCase()) {
      await run(env, "INSERT OR IGNORE INTO users(firebase_uid,name,email,role) VALUES(?,?,?,'owner')", payload.sub, text(payload.name,100) || 'Owner', email);
      user = await first(env, 'SELECT * FROM users WHERE lower(email)=?', email);
    }
    if (!user || !user.active || (user.firebase_uid && user.firebase_uid !== payload.sub)) return null;
    if (!user.firebase_uid) await run(env, 'UPDATE users SET firebase_uid=? WHERE id=? AND firebase_uid IS NULL', payload.sub, user.id);
    return user;
  } catch { return null; }
}

async function firebaseAdminCall(env, action, body) {
  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON || !env.FIREBASE_API_KEY) throw new Error('Изтриването от Firebase изисква конфигуриран Worker secret FIREBASE_SERVICE_ACCOUNT_JSON.');
  let account;
  try { account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON); } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON не съдържа валиден JSON.'); }
  const tokenUrl=account.token_uri||'https://oauth2.googleapis.com/token',now=Math.floor(Date.now()/1000),privateKey=await importPKCS8(account.private_key,'RS256');
  const assertion=await new SignJWT({scope:'https://www.googleapis.com/auth/cloud-platform'}).setProtectedHeader({alg:'RS256',typ:'JWT'}).setIssuer(account.client_email).setAudience(tokenUrl).setIssuedAt(now).setExpirationTime(now+3600).sign(privateKey);
  const tokenResponse=await fetch(tokenUrl,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  const tokenData=await tokenResponse.json().catch(()=>({}));if(!tokenResponse.ok||!tokenData.access_token)throw new Error(`Google отказа Firebase Admin достъп (${tokenResponse.status}).`);
  const response=await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/accounts${action}?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`,{method:'POST',headers:{Authorization:`Bearer ${tokenData.access_token}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await response.json().catch(()=>({}));if(!response.ok)throw new Error(result.error?.message||`Firebase върна HTTP ${response.status}.`);return result;
}

async function deleteFirebaseUser(env, user) {
  let localId=user.firebase_uid;
  if(!localId){const lookup=await firebaseAdminCall(env,':lookup',{email:[user.email]});localId=lookup.users?.[0]?.localId;}
  if(localId)await firebaseAdminCall(env,':delete',{localId});
}

async function github(request, env, path, init = {}) {
  const [owner, repo] = String(env.GITHUB_REPOSITORY || '').split('/');
  if (!env.GITHUB_TOKEN || !owner || !repo) throw new Error('Cloudflare Worker secrets GITHUB_TOKEN and GITHUB_REPOSITORY are required.');
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  const response = await fetch(url, { ...init, headers: { Authorization:`Bearer ${env.GITHUB_TOKEN}`, Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28', 'User-Agent':'philosophy-cms-worker', ...(init.body ? {'Content-Type':'application/json'} : {}), ...init.headers } });
  return response;
}

async function githubFailure(response, action) {
  const raw=await response.text();let detail={};try{detail=JSON.parse(raw)}catch{}
  const reason=detail.message||raw.trim().replace(/\s+/g,' ').slice(0,400)||'GitHub не върна описание на отказа.';
  const requestId=response.headers.get('x-github-request-id');
  const hint=response.status===401?' Обнови GitHub Actions secret CMS_GITHUB_TOKEN с валиден токен и стартирай Deploy CMS Worker отново.':response.status===403?' Провери Contents: read and write, repository selection и одобрение на токена.':'';
  return `${action} (${response.status}): ${reason}${requestId?` · GitHub request ID ${requestId}`:''}${hint}`;
}

async function publish(env) {
  const pages = await rows(env, "SELECT p.title,p.slug,p.summary,p.content,p.template,p.section_id sectionId,s.name sectionName FROM pages p LEFT JOIN sections s ON s.id=p.section_id WHERE p.status='published' ORDER BY COALESCE(s.sort_order,999999),p.id");
  const sections = await rows(env, 'SELECT id,name,description,sort_order sortOrder FROM sections ORDER BY sort_order,name');
  const templates = await rows(env, 'SELECT name,markup FROM templates ORDER BY id');
  const theme = await first(env, 'SELECT styles FROM themes WHERE active=1');
  const settings = await rows(env, 'SELECT key,value FROM settings');
  const values = Object.fromEntries(settings.map(item => [item.key,item.value]));
  const parseSetting = (key, fallback) => { try { return JSON.parse(values[key] || 'null') ?? fallback } catch { return fallback } };
  const snapshot = { pages:pages.map(page=>({...page,content:sanitizePageContent(page.content)})), sections, templates:templates.map(sanitizeTemplate), themeCss:safeCss(theme?.styles||''), site:{name:values.siteName||'Моят сайт',description:values.siteDescription||'',url:values.siteUrl||''}, siteConfig:{headerTagline:'',footerText:values.siteDescription||'Място за текстове и идеи.',searchEnabled:true,searchPlaceholder:'Търси в сайта…',themeSwitcher:true,defaultTheme:'system',siteBackgroundLight:'#faf8f3',siteBackgroundDark:'#121519',menu:[],...parseSetting('siteConfig',{})}, fonts:parseSetting('siteFonts',{families:['DM Sans','Cormorant Garamond','Manrope'],body:'DM Sans',heading:'Cormorant Garamond'}) };
  const serialized = JSON.stringify(snapshot, null, 2);
  if (new TextEncoder().encode(serialized).length > 900000) throw new Error('Съдържанието за публикуване надхвърля лимита на GitHub файла.');
  const path = 'web/public/content.json', branch = env.GITHUB_BRANCH || 'main';
  const existing = await github(null, env, path, { headers:{'X-GitHub-Api-Version':'2022-11-28'} });
  let sha;
  if (existing.ok) { const file=await existing.json(); sha=file.sha; if(file.encoding==='base64'){const binary=atob(file.content.replace(/\s/g,'')),decoded=new TextDecoder().decode(Uint8Array.from(binary,char=>char.charCodeAt(0)));if(decoded===serialized)return false;} }
  else if (existing.status !== 404) throw new Error(await githubFailure(existing,'GitHub отказа да прочете content.json.'));
  const [owner] = String(env.GITHUB_REPOSITORY).split('/');
  const body = { message:'Publish CMS content', branch, content:b64(new TextEncoder().encode(serialized)), committer:{name:env.OWNER_NAME||'Pages CMS',email:env.OWNER_EMAIL||`${owner}@users.noreply.github.com`} };
  if (sha) body.sha=sha;
  const saved=await github(null,env,path,{method:'PUT',body:JSON.stringify(body)});
  if(!saved.ok)throw new Error(await githubFailure(saved,'GitHub Pages публикуването се провали.'));
  return true;
}

async function publishWithRollback(env, mutate, rollback) {
  try { await mutate(); return await publish(env); }
  catch (error) {
    try { await rollback(); }
    catch (restoreError) { throw new Error(`${error.message} Възстановяването на CMS данните също не успя: ${restoreError.message}`); }
    throw error;
  }
}

const safeUser = user => ({ id:user.id, name:user.name, email:user.email, role:user.role, active:user.active, created_at:user.created_at });
const owns = (user, page) => user.role === 'owner' || user.role === 'admin' || page.author_id === user.id;

export async function handle(request, env, actorOverride = null) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/?/, '/');
  if (request.method === 'OPTIONS') return new Response(null,{status:204});
  if (path === '/healthz' && request.method === 'GET') return reply({ok:true});
  if (path === '/public' || path.startsWith('/public/')) {
    const slug=decodeURIComponent(path.split('/')[2]||'');
    const page=await first(env,"SELECT p.title,p.slug,p.summary,p.content,p.template,p.section_id sectionId,s.name sectionName FROM pages p LEFT JOIN sections s ON s.id=p.section_id WHERE p.slug=? AND p.status='published'",text(slug,120));
    return page?reply(page):reply({error:'Страницата не е намерена.'},404);
  }
  const user=actorOverride||await identity(request,env);
  if(path==='/session'&&request.method==='GET'){
    if(!user)return reply({user:null,configured:!!await first(env,"SELECT id FROM users WHERE role='owner'")});
    const own=await first(env,"SELECT permissions FROM access_overrides WHERE subject_type='user' AND subject_id=?",user.id);let permissions={};try{permissions=JSON.parse(own?.permissions||'{}')}catch{}
    const memberships=await rows(env,'SELECT team_id FROM team_members WHERE user_id=?',user.id);for(const member of memberships){const row=await first(env,"SELECT permissions FROM access_overrides WHERE subject_type='team' AND subject_id=?",member.team_id);try{const teamPermissions=JSON.parse(row?.permissions||'{}');permissions.actions={...(permissions.actions||{})};for(const [action,allowed] of Object.entries(teamPermissions.actions||{})){if(allowed===false)permissions.actions[action]=false;else if(permissions.actions[action]!==false)permissions.actions[action]=true}}catch{}}
    const presenceSetting=await first(env,'SELECT value FROM settings WHERE key=?','presenceRoles');let presenceRoles={editor:false,admin:false};try{presenceRoles={...presenceRoles,...JSON.parse(presenceSetting?.value||'{}')}}catch{}
    permissions.actions={...(permissions.actions||{}),'users.presence':user.role==='owner'||!!presenceRoles[user.role]};
    return reply({user:{...safeUser(user),permissions},configured:!!await first(env,"SELECT id FROM users WHERE role='owner'")});
  }
  if(!user)return reply({error:'Влез с Firebase акаунт с активна CMS роля.'},401);
  const requireRole=(...roles)=>roles.includes(user.role);
  const permissionsFor=async(type,id)=>{const row=await first(env,'SELECT permissions FROM access_overrides WHERE subject_type=? AND subject_id=?',type,id);try{return JSON.parse(row?.permissions||'{}')}catch{return {}}};
  const userPermissions=await permissionsFor('user',user.id);
  const permitted=async action=>{
    if(user.role==='owner')return true;
    if(userPermissions.actions?.[action]===false)return false;
    if(user.role==='admin')return true;
    const memberships=await rows(env,'SELECT team_id FROM team_members WHERE user_id=?',user.id);
    for(const membership of memberships){const policy=await permissionsFor('team',membership.team_id);if(policy.actions?.[action]===false)return false;}
    return true;
  };
  const actionFor=()=>{
    if(path==='/overview')return 'dashboard.view';
    if(path==='/pages')return request.method==='GET'?'pages.view':request.method==='POST'?'pages.create':null;
    if(/^\/pages\/\d+$/.test(path))return request.method==='GET'?'pages.view':request.method==='PUT'?'pages.edit':request.method==='DELETE'?'pages.delete':null;
    if(/^\/collaboration-check\/\d+$/.test(path))return 'pages.edit';
    if(path==='/page-versions')return request.method==='GET'?'pages.view':'pages.edit';
    if(/^\/pages\/\d+\/section$/.test(path))return 'sections.move-pages';
    if(/^\/pages\/\d+\/comments$/.test(path))return request.method==='GET'?'comments.view':request.method==='POST'?'comments.create':null;
    if(/^\/pages\/\d+\/review$/.test(path))return request.method==='DELETE'?'reviews.withdraw':'reviews.submit';
    if(path==='/reviews')return 'reviews.view';if(/^\/reviews\/\d+$/.test(path))return 'reviews.decide';
    if(path==='/chat/conversations')return request.method==='GET'?'chat.view':null;
    if(path==='/chat'||path==='/chat/messages'||/^\/chat\/conversations\/\d+\/(threads|access)$/.test(path))return request.method==='GET'?'chat.view':path.endsWith('/access')?'chat.create':'chat.send';
    if(path==='/media')return request.method==='GET'?'media.view':'media.upload';if(path.startsWith('/media/'))return 'media.delete';
    if(path==='/fonts')return request.method==='GET'?'fonts.view':'fonts.edit';
    if(path==='/site-config')return request.method==='GET'?'site-config.view':'site-config.edit';
    if(path==='/settings')return request.method==='GET'?'settings.view':'settings.edit';
    if(path==='/themes')return request.method==='GET'?'themes.view':'themes.create';if(path.startsWith('/themes/'))return request.method==='DELETE'?'themes.delete':'themes.edit';
    if(path==='/templates')return request.method==='GET'?'templates.view':'templates.create';if(path.startsWith('/templates/'))return request.method==='DELETE'?'templates.delete':'templates.edit';
    if(path==='/users')return request.method==='GET'?'users.view':'users.create';
    if(path==='/users/bulk-permissions')return 'users.permissions';
    if(/^\/users\/\d+\/permissions$/.test(path))return 'users.permissions';
    if(/^\/users\/\d+$/.test(path))return request.method==='DELETE'?'users.delete':'users.edit';
    if(path==='/teams')return request.method==='GET'?'teams.view':'teams.create';if(/^\/teams\/\d+$/.test(path))return request.method==='DELETE'?'teams.delete':'teams.edit';
    if(path==='/sections')return request.method==='GET'?'sections.view':'sections.create';if(/^\/sections\/\d+$/.test(path))return request.method==='DELETE'?'sections.delete':null;
    return null;
  };
  const requestedAction=actionFor();if(requestedAction&&!await permitted(requestedAction))return reply({error:'Това действие е изключено в индивидуалните права на профила или екипа.'},403);
  if((path==='/deploy/testing-branch'||path==='/deploy/promote-testing')&&request.method==='POST'){
    if(user.role!=='owner')return reply({error:'Само собственикът може да управлява публикуването.'},403);
    const [repoOwner,repoName]=String(env.GITHUB_REPOSITORY||'').split('/');
    if(!env.GITHUB_TOKEN||!repoOwner||!repoName)return reply({error:'Липсва GitHub token или настройка на repository.'},503);
    const endpoint=`https://api.github.com/repos/${encodeURIComponent(repoOwner)}/${encodeURIComponent(repoName)}`;
    const headers={Authorization:`Bearer ${env.GITHUB_TOKEN}`,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json','User-Agent':'philosophy-cms-worker'};
    if(path==='/deploy/testing-branch'){
      const current=await fetch(`${endpoint}/git/ref/heads/testing`,{headers});
      if(current.ok)return reply({ok:true,exists:true,message:'Тестовият клон вече съществува.'});
      if(current.status!==404)return reply({error:`GitHub не успя да провери клона testing (HTTP ${current.status}).`},502);
      const base=await fetch(`${endpoint}/git/ref/heads/${encodeURIComponent(env.GITHUB_BRANCH||'main')}`,{headers});
      if(!base.ok)return reply({error:`GitHub не намери основния клон (HTTP ${base.status}).`},502);
      const ref=await base.json(),created=await fetch(`${endpoint}/git/refs`,{method:'POST',headers,body:JSON.stringify({ref:'refs/heads/testing',sha:ref.object.sha})});
      const result=await created.json().catch(()=>({}));
      if(!created.ok)return reply({error:result.message||`Тестовият клон не беше създаден (HTTP ${created.status}).`},502);
      return reply({ok:true,created:true,message:'Създаден е testing клон от последната основна версия.'});
    }
    const base=env.GITHUB_BRANCH||'main';
    const merged=await fetch(`${endpoint}/merges`,{method:'POST',headers,body:JSON.stringify({base,head:'testing',commit_message:'Promote tested CMS changes'})});
    if(merged.status===204)return reply({ok:true,alreadyCurrent:true,message:'Няма нови промени за прехвърляне.'});
    const result=await merged.json().catch(()=>({}));
    if(!merged.ok)return reply({error:result.message||`GitHub отказа прехвърлянето (HTTP ${merged.status}).`},merged.status===409?409:502);
    return reply({ok:true,sha:result.sha,message:'Тестовите промени са прехвърлени към основната версия.'});
  }
  const teamPageAccess=async pageId=>first(env,`SELECT tp.can_view,tp.can_edit,tp.can_comment FROM team_pages tp JOIN team_members tm ON tm.team_id=tp.team_id WHERE tp.page_id=? AND tm.user_id=? AND tp.can_view=1 LIMIT 1`,pageId,user.id);
  const teamSectionAccess=async sectionId=>sectionId?first(env,`SELECT ts.can_view,ts.can_edit,ts.can_comment FROM team_sections ts JOIN team_members tm ON tm.team_id=ts.team_id WHERE ts.section_id=? AND tm.user_id=? AND ts.can_view=1 LIMIT 1`,sectionId,user.id):null;
  const canViewPage=async page=>{if(user.role==='owner')return true;if(userPermissions.restrictPages&&!(userPermissions.visiblePageIds||[]).includes(page.id))return false;if(user.role==='admin'||page.author_id===user.id)return true;return Boolean(await teamPageAccess(page.id)||await teamSectionAccess(page.section_id))};
  const canEditPage=async page=>{if(user.role==='owner')return true;if(userPermissions.restrictPages&&!(userPermissions.visiblePageIds||[]).includes(page.id))return false;if(userPermissions.actions?.['pages.edit']===false)return false;if(user.role==='admin'||page.author_id===user.id)return true;const pageAccess=await teamPageAccess(page.id),sectionAccess=await teamSectionAccess(page.section_id);return Boolean(pageAccess?.can_edit||sectionAccess?.can_edit)};
  const collaborationCheck=path.match(/^\/collaboration-check\/(\d+)$/);if(collaborationCheck){const page=await first(env,'SELECT id FROM pages WHERE id=?',Number(collaborationCheck[1]));if(!page||!await canEditPage(page))return reply({error:'Нямаш право за едновременна редакция на тази страница.'},403);return reply({ok:true,user:{id:user.id,name:user.name,role:user.role}})}
  const pageSnapshot=page=>({title:page.title||'',slug:page.slug||'',summary:page.summary||'',content:page.content||'',template:page.template||'Default',sectionId:page.section_id??page.sectionId??null,status:page.status||'draft'});
  const recordPageVersion=async(page,source='saved',draftKey='')=>{const snapshot=JSON.stringify(pageSnapshot(page)),latest=await first(env,'SELECT source,snapshot FROM page_versions WHERE (page_id=? AND page_id IS NOT NULL) OR (page_id IS NULL AND user_id=? AND draft_key=?) ORDER BY id DESC LIMIT 1',page.id||null,user.id,draftKey);if(latest?.snapshot===snapshot&&latest.source===source)return;await run(env,'INSERT INTO page_versions(page_id,user_id,draft_key,page_title,source,snapshot) VALUES(?,?,?,?,?,?)',page.id||null,user.id,draftKey,page.title||'',source,snapshot)};
  const canCommentPage=async page=>{const pageAccess=await teamPageAccess(page.id),sectionAccess=await teamSectionAccess(page.section_id);return Boolean(pageAccess?.can_comment||sectionAccess?.can_comment)};
  const conversationAccessMatch=async(conversation,permission)=>first(env,`SELECT 1 FROM conversation_access ca LEFT JOIN team_members tm ON ca.subject_type='team' AND tm.team_id=ca.subject_id WHERE ca.conversation_id=? AND ca.${permission}=1 AND ((ca.subject_type='user' AND ca.subject_id=?) OR (ca.subject_type='team' AND tm.user_id=?)) LIMIT 1`,conversation.id,user.id,user.id);
  const canUseConversation=async conversation=>{
    if(!conversation)return false;
    if(conversation.type==='dm')return !!await first(env,'SELECT 1 FROM conversation_members WHERE conversation_id=? AND user_id=?',conversation.id,user.id);
    if(user.role==='owner'||user.role==='admin')return true;
    if(conversation.access_mode!=='restricted')return true;
    return !!await conversationAccessMatch(conversation,'can_view');
  };
  const canSendInConversation=async conversation=>{
    if(!await canUseConversation(conversation))return false;
    if(user.role==='owner'||user.role==='admin'||conversation.type==='dm'||conversation.access_mode!=='restricted')return true;
    return !!await conversationAccessMatch(conversation,'can_send');
  };
  const safeChatMessage=message=>({...message,attachments:(()=>{try{return JSON.parse(message.attachments||'[]')}catch{return []}})()});

  if(path==='/overview'&&request.method==='GET'){
    const scope=user.role==='owner'?'':'WHERE author_id=?', args=scope?[user.id]:[];
    const counts=await first(env,`SELECT COUNT(*) pages,SUM(status='published') published,SUM(status='draft') drafts FROM pages ${scope}`,...args);
    const recent=await rows(env,`SELECT p.id,p.title,p.slug,p.status,p.updated_at,u.name author FROM pages p LEFT JOIN users u ON p.author_id=u.id ${scope? 'WHERE p.author_id=?':''} ORDER BY p.updated_at DESC LIMIT 5`,...args);
    return reply({...counts,users:(await first(env,'SELECT COUNT(*) n FROM users WHERE active=1'))?.n||0,recent});
  }
  if(path==='/pages'&&request.method==='GET'){
    const pages=await rows(env,`SELECT DISTINCT p.*,s.name section_name,u.name author,(SELECT r.status FROM review_requests r WHERE r.page_id=p.id ORDER BY r.id DESC LIMIT 1) review_status,(SELECT r.note FROM review_requests r WHERE r.page_id=p.id ORDER BY r.id DESC LIMIT 1) review_note FROM pages p LEFT JOIN sections s ON s.id=p.section_id LEFT JOIN users u ON p.author_id=u.id LEFT JOIN team_pages tp ON tp.page_id=p.id LEFT JOIN team_members tm ON tm.team_id=tp.team_id LEFT JOIN team_sections ts ON ts.section_id=p.section_id LEFT JOIN team_members tsm ON tsm.team_id=ts.team_id WHERE ?='owner' OR ?='admin' OR p.author_id=? OR (tm.user_id=? AND tp.can_view=1) OR (tsm.user_id=? AND ts.can_view=1) ORDER BY COALESCE(s.sort_order,999999),p.updated_at DESC`,user.role,user.role,user.id,user.id,user.id);
    return reply(user.role==='owner'?pages:await Promise.all(pages.map(async page=>await canViewPage(page)?page:null)).then(list=>list.filter(Boolean)));
  }
  if(path==='/page-versions'){
    const pageId=Number(url.searchParams.get('pageId'))||null,draftKey=text(url.searchParams.get('draftKey'),120);
    if(request.method==='GET'){
      if(pageId){const page=await first(env,'SELECT * FROM pages WHERE id=?',pageId);if(!page||!await canViewPage(page))return reply({error:'Нямаш достъп до историята на тази страница.'},403);return reply(await rows(env,"SELECT v.id,v.page_id,v.page_title,v.source,v.snapshot,v.created_at,COALESCE(u.name,'Изтрит потребител') author FROM page_versions v LEFT JOIN users u ON u.id=v.user_id WHERE v.page_id=? ORDER BY v.id DESC LIMIT 100",pageId))}
      if(!draftKey||!draftKey.startsWith(`${user.id}-`))return reply({error:'Нямаш достъп до тази локална чернова.'},403);
      return reply(await rows(env,"SELECT v.id,v.page_id,v.page_title,v.source,v.snapshot,v.created_at,COALESCE(u.name,'Изтрит потребител') author FROM page_versions v LEFT JOIN users u ON u.id=v.user_id WHERE v.user_id=? AND v.draft_key=? ORDER BY v.id DESC LIMIT 100",user.id,draftKey));
    }
    if(request.method==='POST'){
      const body=await request.json(),targetPageId=Number(body.pageId)||pageId,snapshot=body.snapshot&&typeof body.snapshot==='object'&&!Array.isArray(body.snapshot)?body.snapshot:null;if(!snapshot)return reply({error:'Липсва версия за архивиране.'},400);
      const archived=pageSnapshot({title:text(snapshot.title,200),slug:text(snapshot.slug,120),summary:text(snapshot.summary,500),content:text(snapshot.content,100000),template:text(snapshot.template,100)||'Default',sectionId:snapshot.sectionId==null||snapshot.sectionId===''?null:Number(snapshot.sectionId),status:snapshot.status==='published'?'published':'draft'});if(!archived.title)return reply({error:'Версията трябва да има заглавие.'},400);
      let page=null;if(targetPageId){page=await first(env,'SELECT * FROM pages WHERE id=?',targetPageId);if(!page||!await canEditPage(page))return reply({error:'Нямаш право да архивираш редакции на тази страница.'},403)}else if(!draftKey||!draftKey.startsWith(`${user.id}-`))return reply({error:'Нямаш право да архивираш тази чернова.'},403);
      const payload=JSON.stringify(archived),last=await first(env,'SELECT snapshot FROM page_versions WHERE (page_id=? AND page_id IS NOT NULL) OR (page_id IS NULL AND user_id=? AND draft_key=?) ORDER BY id DESC LIMIT 1',targetPageId,user.id,draftKey);if(last?.snapshot===payload)return reply({ok:true,duplicate:true});
      const result=await run(env,'INSERT INTO page_versions(page_id,user_id,draft_key,page_title,source,snapshot) VALUES(?,?,?,?,\'draft\',?)',targetPageId,user.id,draftKey,archived.title,payload);return reply(await first(env,'SELECT id,page_id,page_title,source,snapshot,created_at FROM page_versions WHERE id=?',result.meta.last_row_id));
    }
  }
  const draftMatch=path.match(/^\/drafts\/([a-zA-Z0-9_-]{1,120})$/);
  if(draftMatch){const key=draftMatch[1];if(request.method==='GET'){const draft=await first(env,'SELECT payload,updated_at FROM page_drafts WHERE user_id=? AND draft_key=?',user.id,key);return draft?reply({draft:JSON.parse(draft.payload),updated_at:draft.updated_at}):reply({error:'Черновата не е намерена.'},404)}if(request.method==='PUT'){const body=await request.json(),pageId=body.pageId?Number(body.pageId):null,sectionId=body.sectionId==null||body.sectionId===''?null:Number(body.sectionId),payload={title:text(body.title,200),slug:text(body.slug,120),summary:text(body.summary,500),content:text(body.content,100000),template:text(body.template,100)||'Default',sectionId,status:body.status==='published'?'published':'draft'};if(!payload.title)return reply({error:'Черновата трябва да има заглавие.'},400);if(sectionId!==null&&!await first(env,'SELECT id FROM sections WHERE id=?',sectionId))return reply({error:'Секцията не е намерена.'},404);if(pageId){const page=await first(env,'SELECT * FROM pages WHERE id=?',pageId);if(!page||!await canEditPage(page))return reply({error:'Нямаш достъп до тази страница.'},403)}await run(env,'INSERT INTO page_drafts(user_id,draft_key,page_id,payload) VALUES(?,?,?,?) ON CONFLICT(user_id,draft_key) DO UPDATE SET page_id=excluded.page_id,payload=excluded.payload,updated_at=CURRENT_TIMESTAMP',user.id,key,pageId,JSON.stringify(payload));return reply({ok:true})}if(request.method==='DELETE'){await run(env,'DELETE FROM page_drafts WHERE user_id=? AND draft_key=?',user.id,key);return reply({ok:true})}}
  if(path==='/pages'&&request.method==='POST'){
    if(!requireRole('owner','admin','editor'))return reply({error:'Нямаш права.'},403);
    const body=await request.json(),title=text(body.title,200);if(!title)return reply({error:'Заглавието е задължително.'},400);
    let slug=slugify(body.slug||title),base=slug,n=2;while(await first(env,'SELECT id FROM pages WHERE slug=?',slug))slug=`${base}-${n++}`;
    const status=body.status==='published'&&user.role!=='editor'?'published':'draft';
    const sectionId=body.sectionId==null||body.sectionId===''?null:Number(body.sectionId);
    if(sectionId!==null&&(!Number.isInteger(sectionId)||!await first(env,'SELECT id FROM sections WHERE id=?',sectionId)))return reply({error:'Секцията не е намерена.'},404);
    if(sectionId!==null&&(!requireRole('owner','admin')||!await permitted('sections.move-pages')))return reply({error:'Нямаш право да поставяш страницата в тази секция.'},403);
    const result=await run(env,'INSERT INTO pages(title,slug,summary,content,status,template,author_id,section_id) VALUES(?,?,?,?,?,?,?,?)',title,slug,text(body.summary,500),text(body.content,100000),status,text(body.template,100)||'Default',user.id,sectionId);
    const page=await first(env,'SELECT * FROM pages WHERE id=?',result.meta.last_row_id);if(status==='published')try{await publishWithRollback(env,async()=>{},async()=>run(env,'DELETE FROM pages WHERE id=?',page.id))}catch(error){return reply({error:`Страницата не е създадена, защото публикуването не мина: ${error.message}`},502)}const draftKey=text(body.draftKey,120);if(draftKey)await run(env,'UPDATE page_versions SET page_id=? WHERE user_id=? AND draft_key=? AND page_id IS NULL',page.id,user.id,draftKey);await recordPageVersion(page,'saved',draftKey);return reply(page);
  }
  const pageMatch=path.match(/^\/pages\/(\d+)$/);
  if(pageMatch){
    const id=Number(pageMatch[1]),page=await first(env,'SELECT * FROM pages WHERE id=?',id);
    if(!page)return reply({error:'Страницата не е намерена.'},404);
    if(request.method==='GET'){if(!await canViewPage(page))return reply({error:'Нямаш достъп до тази страница.'},403);return reply(page)}
    if(request.method==='PUT'){
      if(!await canEditPage(page))return reply({error:'Нямаш право да редактираш тази страница.'},403);
      const body=await request.json(),title=text(body.title,200)||page.title,slug=slugify(body.slug||title),duplicate=await first(env,'SELECT id FROM pages WHERE slug=? AND id<>?',slug,id);
      if(duplicate)return reply({error:'Този адрес вече е зает.'},409);
      if((title!==page.title||slug!==page.slug)&&!await permitted('pages.rename'))return reply({error:'Нямаш право да преименуваш страници.'},403);
      const sectionId=body.sectionId===undefined?page.section_id:(body.sectionId===null||body.sectionId===''?null:Number(body.sectionId));
      if(sectionId!==null&&(!Number.isInteger(sectionId)||!await first(env,'SELECT id FROM sections WHERE id=?',sectionId)))return reply({error:'Секцията не е намерена.'},404);
      if(sectionId!==page.section_id&&(!requireRole('owner','admin')||!await permitted('sections.move-pages')))return reply({error:'Нямаш право да местиш страници между секции.'},403);
      const status=user.role==='editor'?'draft':(body.status==='published'?'published':'draft');
      const update=()=>run(env,'UPDATE pages SET title=?,slug=?,summary=?,content=?,status=?,template=?,section_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',title,slug,text(body.summary,500),text(body.content,100000),status,text(body.template,100)||'Default',sectionId,id);
      if(status==='published'||page.status==='published')try{await publishWithRollback(env,update,()=>run(env,'UPDATE pages SET title=?,slug=?,summary=?,content=?,status=?,template=?,section_id=?,updated_at=? WHERE id=?',page.title,page.slug,page.summary,page.content,page.status,page.template,page.section_id,page.updated_at,id))}catch(error){return reply({error:`Промените не са запазени, защото публикуването не мина: ${error.message}`},502)}else await update();
      const savedPage=await first(env,'SELECT * FROM pages WHERE id=?',id);await recordPageVersion(savedPage,'saved',text(body.draftKey,120));return reply(savedPage);
    }
    if(request.method==='DELETE'){
      if(!requireRole('owner','admin')||!owns(user,page))return reply({error:'Нямаш права.'},403);
      if(page.status==='published'){
        await run(env,"UPDATE pages SET status='draft' WHERE id=?",id);
        try { await publish(env); }
        catch(error) { await run(env,"UPDATE pages SET status='published' WHERE id=?",id);return reply({error:`Страницата не е изтрита, защото публикуването не мина: ${error.message}`},502); }
      }
      await run(env,'DELETE FROM pages WHERE id=?',id);
      return reply({ok:true});
    }
  }
  const sectionPageMatch=path.match(/^\/pages\/(\d+)\/section$/);
  if(sectionPageMatch&&request.method==='PATCH'){
    if(!requireRole('owner','admin'))return reply({error:'Само собственик или администратор може да мести страници между секции.'},403);
    const pageId=Number(sectionPageMatch[1]),page=await first(env,'SELECT * FROM pages WHERE id=?',pageId);if(!page)return reply({error:'Страницата не е намерена.'},404);
    const body=await request.json(),sectionId=body.sectionId===null||body.sectionId===''?null:Number(body.sectionId);
    if(sectionId!==null&&(!Number.isInteger(sectionId)||!await first(env,'SELECT id FROM sections WHERE id=?',sectionId)))return reply({error:'Секцията не е намерена.'},404);
    const move=()=>run(env,'UPDATE pages SET section_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',sectionId,pageId);
    if(page.status==='published')try{await publishWithRollback(env,move,()=>run(env,'UPDATE pages SET section_id=?,updated_at=? WHERE id=?',page.section_id,page.updated_at,pageId))}catch(error){return reply({error:`Страницата не е преместена, защото публикуването не мина: ${error.message}`},502)}else await move();
    return reply({ok:true,sectionId});
  }
  if(path==='/sections'&&(request.method==='GET'||request.method==='POST')){
    if(request.method==='GET'){
      const allPages=await rows(env,'SELECT p.id,p.title,p.slug,p.status,p.section_id,p.author_id FROM pages p ORDER BY p.title');
      const pages=await Promise.all(allPages.map(async page=>await canViewPage(page)?page:null));
      const visiblePages=pages.filter(Boolean),visibleSectionIds=new Set(visiblePages.map(page=>page.section_id).filter(Boolean));
      const allSections=await rows(env,'SELECT s.*,COUNT(p.id) page_count FROM sections s LEFT JOIN pages p ON p.section_id=s.id GROUP BY s.id ORDER BY s.sort_order,s.name');
      const sections=(user.role==='owner'||user.role==='admin')&&!userPermissions.restrictPages?allSections:allSections.filter(section=>visibleSectionIds.has(section.id)).map(section=>({...section,page_count:visiblePages.filter(page=>page.section_id===section.id).length}));
      return reply({sections,pages:visiblePages});
    }
    if(!requireRole('owner','admin'))return reply({error:'Само собственик или администратор може да създава секции.'},403);
    const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Името на секцията е задължително.'},400);
    const result=await run(env,'INSERT INTO sections(name,description,sort_order) VALUES(?,?,COALESCE((SELECT MAX(sort_order)+1 FROM sections),0))',name,text(body.description,500));
    return reply(await first(env,'SELECT * FROM sections WHERE id=?',result.meta.last_row_id));
  }
  const sectionMatch=path.match(/^\/sections\/(\d+)$/);
  if(sectionMatch){
    if(request.method!=='PUT'&&!requireRole('owner','admin'))return reply({error:'Само собственик или администратор може да управлява секциите.'},403);
    const id=Number(sectionMatch[1]),section=await first(env,'SELECT * FROM sections WHERE id=?',id);if(!section)return reply({error:'Секцията не е намерена.'},404);
    if(request.method==='PUT'){
      const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Името на секцията е задължително.'},400);
      if(name!==section.name&&!await permitted('sections.rename'))return reply({error:'Нямаш право да преименуваш секции.'},403);
      const description=body.description===undefined?section.description:text(body.description,500);
      if(description!==section.description&&(user.role==='editor'||!await permitted('sections.edit')))return reply({error:'Нямаш право да променяш описанието на секциите.'},403);
      const update=()=>run(env,'UPDATE sections SET name=?,description=? WHERE id=?',name,description,id);
      try{await publishWithRollback(env,update,()=>run(env,'UPDATE sections SET name=?,description=? WHERE id=?',section.name,section.description,id))}catch(error){return reply({error:`Секцията не е запазена, защото публикуването не мина: ${error.message}`},502)}
      return reply({ok:true});
    }
    if(request.method==='DELETE'){
      const pages=await rows(env,'SELECT id,section_id,updated_at FROM pages WHERE section_id=?',id);
      try{await publishWithRollback(env,async()=>{await run(env,'UPDATE pages SET section_id=NULL WHERE section_id=?',id);await run(env,'DELETE FROM sections WHERE id=?',id)},async()=>{await run(env,'INSERT INTO sections(id,name,description,sort_order,created_at) VALUES(?,?,?,?,?)',section.id,section.name,section.description,section.sort_order,section.created_at);for(const page of pages)await run(env,'UPDATE pages SET section_id=?,updated_at=? WHERE id=?',page.section_id,page.updated_at,page.id)})}catch(error){return reply({error:`Секцията не е изтрита, защото публикуването не мина: ${error.message}`},502)}
      return reply({ok:true});
    }
  }
  const reviewPage=path.match(/^\/pages\/(\d+)\/review$/);
  if(reviewPage&&request.method==='DELETE'){
    if(user.role!=='editor')return reply({error:'Само редакторът, изпратил страницата, може да оттегли заявката.'},403);
    const pageId=Number(reviewPage[1]),page=await first(env,'SELECT * FROM pages WHERE id=?',pageId);if(!page||!await canEditPage(page))return reply({error:'Нямаш достъп до тази страница.'},403);
    const review=await first(env,"SELECT * FROM review_requests WHERE page_id=? AND requester_id=? AND status='pending' ORDER BY updated_at DESC,id DESC LIMIT 1",pageId,user.id);
    if(!review)return reply({error:'Няма чакаща твоя заявка за тази страница.'},409);
    await run(env,"UPDATE review_requests SET status='withdrawn',note='Оттеглена от редактора',updated_at=CURRENT_TIMESTAMP WHERE id=?",review.id);
    return reply({ok:true,status:'withdrawn'});
  }
  if(reviewPage&&request.method==='POST'){if(user.role!=='editor')return reply({error:'Нямаш права.'},403);const id=Number(reviewPage[1]),page=await first(env,'SELECT * FROM pages WHERE id=?',id);if(!page||!await canEditPage(page))return reply({error:'Нямаш достъп до тази страница.'},404);const prior=await first(env,"SELECT id FROM review_requests WHERE page_id=? AND status='pending'",id);if(prior){await run(env,'UPDATE review_requests SET requester_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',user.id,prior.id);return reply(await first(env,'SELECT * FROM review_requests WHERE id=?',prior.id))}const result=await run(env,'INSERT INTO review_requests(page_id,requester_id) VALUES(?,?)',id,user.id);return reply(await first(env,'SELECT * FROM review_requests WHERE id=?',result.meta.last_row_id))}
  if(path==='/reviews'&&request.method==='GET'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);return reply(await rows(env,"SELECT r.*,p.title page_title,p.slug,p.summary,p.content,u.name requester FROM review_requests r JOIN pages p ON p.id=r.page_id JOIN users u ON u.id=r.requester_id ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END,r.updated_at DESC"))}
  const reviewMatch=path.match(/^\/reviews\/(\d+)$/);
  if(reviewMatch&&request.method==='PATCH'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(reviewMatch[1]),body=await request.json(),status=text(body.status,30),review=await first(env,'SELECT * FROM review_requests WHERE id=?',id);
    if(!review)return reply({error:'Заявката не е намерена.'},404);
    if(!['approved','changes_requested'].includes(status))return reply({error:'Невалидно решение.'},400);
    if(status==='approved'){
      const page=await first(env,'SELECT status FROM pages WHERE id=?',review.page_id);
      try{await publishWithRollback(env,async()=>{await run(env,"UPDATE pages SET status='published',updated_at=CURRENT_TIMESTAMP WHERE id=?",review.page_id);await run(env,"UPDATE review_requests SET status='approved',reviewer_id=?,note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",user.id,text(body.note,1000),id)},async()=>{await run(env,'UPDATE pages SET status=? WHERE id=?',page?.status||'draft',review.page_id);await run(env,'UPDATE review_requests SET status=?,reviewer_id=?,note=?,updated_at=? WHERE id=?',review.status,review.reviewer_id,review.note,review.updated_at,id)})}catch(error){return reply({error:`Одобрението не е записано, защото публикуването не мина: ${error.message}`},502)}
      return reply({ok:true,published:true});
    }
    await run(env,'UPDATE review_requests SET status=?,reviewer_id=?,note=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',status,user.id,text(body.note,1000),id);
    return reply({ok:true,published:false});
  }
  const comments=path.match(/^\/pages\/(\d+)\/comments$/);if(comments){const id=Number(comments[1]),page=await first(env,'SELECT * FROM pages WHERE id=?',id);if(!page)return reply({error:'Страницата не е намерена.'},404);const canComment=await canCommentPage(page);if(!await canViewPage(page)||(!owns(user,page)&&!canComment))return reply({error:'Нямаш достъп.'},403);if(request.method==='GET')return reply(await rows(env,'SELECT c.*,u.name author,u.role FROM page_comments c JOIN users u ON u.id=c.user_id WHERE c.page_id=? ORDER BY c.created_at',id));if(request.method==='POST'){const body=text((await request.json()).body,3000);if(!body)return reply({error:'Коментарът е празен.'},400);const result=await run(env,'INSERT INTO page_comments(page_id,user_id,body) VALUES(?,?,?)',id,user.id,body);return reply(await first(env,'SELECT c.*,u.name author,u.role FROM page_comments c JOIN users u ON u.id=c.user_id WHERE c.id=?',result.meta.last_row_id))}}
  if(path==='/chat/conversations'&&request.method==='GET'){
    let conversations=await rows(env,`SELECT c.id,c.name,c.type,c.access_mode,c.created_at,c.updated_at,(SELECT m.id FROM chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) last_message_id,(SELECT m.body FROM chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) last_message,(SELECT m.user_id FROM chat_messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) last_author_id FROM conversations c ORDER BY CASE c.type WHEN 'channel' THEN 0 WHEN 'forum' THEN 1 ELSE 2 END,c.name`);
    conversations=await Promise.all(conversations.map(async conversation=>{if(!await canUseConversation(conversation))return null;conversation.can_send=await canSendInConversation(conversation)?1:0;return conversation}));conversations=conversations.filter(Boolean);
    for(const conversation of conversations)if(conversation.type==='dm'){const peer=await first(env,'SELECT u.id,u.name FROM conversation_members cm JOIN users u ON u.id=cm.user_id WHERE cm.conversation_id=? AND cm.user_id<>? LIMIT 1',conversation.id,user.id);conversation.peerId=peer?.id;conversation.displayName=peer?.name||'Личен чат'}else conversation.displayName=conversation.name;
    return reply({conversations,users:await rows(env,'SELECT id,name,email,role FROM users WHERE active=1 AND id<>? ORDER BY name',user.id)});
  }
  if(path==='/chat/conversations'&&request.method==='POST'){
    const body=await request.json(),type=text(body.type,20);
    if(type==='dm'){
      if(!await permitted('chat.send'))return reply({error:'Нямаш право да започваш лични чатове.'},403);
      const peerId=Number(body.userId),peer=await first(env,'SELECT id,active FROM users WHERE id=?',peerId);if(!peer||!peer.active||peerId===user.id)return reply({error:'Избери активен потребител за личния чат.'},400);
      const directKey=[user.id,peerId].sort((a,b)=>a-b).join(':');let conversation=await first(env,"SELECT * FROM conversations WHERE type='dm' AND direct_key=?",directKey);
      if(!conversation){const inserted=await run(env,"INSERT INTO conversations(name,type,direct_key,created_by) VALUES('Личен чат','dm',?,?)",directKey,user.id);conversation=await first(env,'SELECT * FROM conversations WHERE id=?',inserted.meta.last_row_id);await run(env,'INSERT OR IGNORE INTO conversation_members(conversation_id,user_id) VALUES(?,?)',conversation.id,user.id);await run(env,'INSERT OR IGNORE INTO conversation_members(conversation_id,user_id) VALUES(?,?)',conversation.id,peerId)}
      return reply({id:conversation.id,type:conversation.type,displayName:peer.name,peerId});
    }
    if(!['channel','forum'].includes(type)||!requireRole('owner','admin'))return reply({error:'Само собственик или администратор може да създава канали и форуми.'},403);
    if(!await permitted('chat.create'))return reply({error:'Нямаш право да създаваш канали и форуми.'},403);
    const name=text(body.name,100);if(!name)return reply({error:'Въведи име на разговора.'},400);
    const result=await run(env,'INSERT INTO conversations(name,type,created_by) VALUES(?,?,?)',name,type,user.id);
    return reply(await first(env,'SELECT id,name,type,created_at FROM conversations WHERE id=?',result.meta.last_row_id));
  }
  const deleteConversation=path.match(/^\/chat\/conversations\/(\d+)$/);
  if(deleteConversation&&request.method==='DELETE'){
    if(user.role!=='owner')return reply({error:'Само собственикът може да изтрива чатове и форуми.'},403);
    const conversation=await first(env,'SELECT id,name,type FROM conversations WHERE id=?',Number(deleteConversation[1]));
    if(!conversation)return reply({error:'Разговорът не е намерен.'},404);
    await run(env,'DELETE FROM conversations WHERE id=?',conversation.id);
    return reply({ok:true});
  }
  const conversationAccessMatchRoute=path.match(/^\/chat\/conversations\/(\d+)\/access$/);
  if(conversationAccessMatchRoute){
    if(!requireRole('owner','admin'))return reply({error:'Само собственик или администратор може да променя достъпа до канал.'},403);
    const conversation=await first(env,'SELECT id,type,access_mode FROM conversations WHERE id=?',Number(conversationAccessMatchRoute[1]));if(!conversation||conversation.type==='dm')return reply({error:'Каналът или форумът не е намерен.'},404);
    if(request.method==='GET')return reply({mode:conversation.access_mode,rules:await rows(env,'SELECT subject_type,subject_id,can_view,can_send FROM conversation_access WHERE conversation_id=? ORDER BY subject_type,subject_id',conversation.id),teams:await rows(env,'SELECT id,name FROM teams ORDER BY name'),users:await rows(env,'SELECT id,name,email,role FROM users WHERE active=1 ORDER BY name')});
    if(request.method==='PUT'){
      const body=await request.json(),mode=body.mode==='restricted'?'restricted':body.mode==='all'?'all':null,rules=Array.isArray(body.rules)?body.rules:[];if(!mode)return reply({error:'Избери достъп за всички или ограничен достъп.'},400);
      const clean=[];for(const rule of rules){const subjectType=rule.subjectType,subjectId=Number(rule.subjectId);if(!['team','user'].includes(subjectType)||!Number.isInteger(subjectId)||subjectId<1)return reply({error:'Има невалидна група или потребител.'},400);const valid=subjectType==='team'?await first(env,'SELECT id FROM teams WHERE id=?',subjectId):await first(env,'SELECT id FROM users WHERE id=? AND active=1',subjectId);if(!valid)return reply({error:'Избрана група или потребител вече не съществува.'},400);const canView=rule.canView?1:0,canSend=rule.canSend&&canView?1:0;if(canView||canSend)clean.push({subjectType,subjectId,canView,canSend})}
      await run(env,'UPDATE conversations SET access_mode=? WHERE id=?',mode,conversation.id);await run(env,'DELETE FROM conversation_access WHERE conversation_id=?',conversation.id);for(const rule of clean)await run(env,'INSERT INTO conversation_access(conversation_id,subject_type,subject_id,can_view,can_send) VALUES(?,?,?,?,?)',conversation.id,rule.subjectType,rule.subjectId,rule.canView,rule.canSend);
      return reply({ok:true,mode,rules:clean});
    }
  }
  const threadConversation=path.match(/^\/chat\/conversations\/(\d+)\/threads$/);
  if(threadConversation){
    const conversation=await first(env,'SELECT id,type,access_mode FROM conversations WHERE id=?',Number(threadConversation[1]));if(!conversation)return reply({error:'Разговорът не е намерен.'},404);if(!await canUseConversation(conversation))return reply({error:'Нямаш достъп до този форум.'},403);if(conversation.type!=='forum')return reply({error:'Този разговор не е форум.'},400);
    if(request.method==='GET')return reply(await rows(env,'SELECT t.*,u.name author,(SELECT COUNT(*) FROM chat_messages m WHERE m.thread_id=t.id) reply_count FROM forum_threads t JOIN users u ON u.id=t.created_by WHERE t.conversation_id=? ORDER BY t.updated_at DESC,t.id DESC',conversation.id));
    if(request.method==='POST'){
      if(!await canSendInConversation(conversation))return reply({error:'Имаш достъп за преглед, но нямаш право да публикуваш във форума.'},403);
      const body=await request.json(),title=text(body.title,160),message=text(body.body,3000);if(!title||!message)return reply({error:'Въведи заглавие и текст на темата.'},400);
      const result=await run(env,'INSERT INTO forum_threads(conversation_id,created_by,title,body) VALUES(?,?,?,?)',conversation.id,user.id,title,message);await run(env,'UPDATE conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=?',conversation.id);
      return reply(await first(env,'SELECT t.*,u.name author,0 reply_count FROM forum_threads t JOIN users u ON u.id=t.created_by WHERE t.id=?',result.meta.last_row_id));
    }
  }
  if(path==='/chat/messages'){
    const conversationId=Number(url.searchParams.get('conversationId')),threadValue=url.searchParams.get('threadId'),threadId=threadValue?Number(threadValue):null;
    const conversation=await first(env,'SELECT id,type,access_mode FROM conversations WHERE id=?',conversationId);if(!conversation)return reply({error:'Разговорът не е намерен.'},404);if(!await canUseConversation(conversation))return reply({error:'Нямаш достъп до този разговор.'},403);
    if(threadId){const thread=await first(env,'SELECT id FROM forum_threads WHERE id=? AND conversation_id=?',threadId,conversationId);if(conversation.type!=='forum'||!thread)return reply({error:'Форумната тема не е намерена.'},404)}else if(conversation.type==='forum')return reply({error:'Избери форумна тема.'},400);
    if(request.method==='GET')return reply(await rows(env,'SELECT m.*,u.name author,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.conversation_id=? AND m.thread_id IS ? ORDER BY m.id DESC LIMIT 200',conversationId,threadId).then(items=>items.reverse().map(safeChatMessage)));
    if(request.method==='POST'){
      if(!await canSendInConversation(conversation))return reply({error:'Имаш достъп за преглед, но нямаш право да изпращаш съобщения в този разговор.'},403);
      const body=await request.json(),message=text(body.body,3000),attachmentIds=Array.isArray(body.attachments)?[...new Set(body.attachments.map(Number).filter(Number.isInteger))].slice(0,5):[];
      if(!message&&!attachmentIds.length)return reply({error:'Напиши съобщение или добави файл.'},400);
      const attachments=[];for(const id of attachmentIds){const file=await first(env,'SELECT id,name,url,size FROM media WHERE id=?',id);if(file)attachments.push(file)}
      if(attachmentIds.length!==attachments.length)return reply({error:'Някой от прикачените файлове вече не е наличен.'},400);
      const result=await run(env,'INSERT INTO chat_messages(user_id,body,conversation_id,thread_id,attachments) VALUES(?,?,?,?,?)',user.id,message,conversationId,threadId,JSON.stringify(attachments));await run(env,'UPDATE conversations SET updated_at=CURRENT_TIMESTAMP WHERE id=?',conversationId);if(threadId)await run(env,'UPDATE forum_threads SET updated_at=CURRENT_TIMESTAMP WHERE id=?',threadId);
      return reply(safeChatMessage(await first(env,'SELECT m.*,u.name author,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.id=?',result.meta.last_row_id)));
    }
  }
  if(path==='/chat'){
    const conversation=await first(env,'SELECT id,type,access_mode FROM conversations WHERE id=1');if(!await canUseConversation(conversation))return reply({error:'Нямаш достъп до общия чат.'},403);
    if(request.method==='GET')return reply(await rows(env,'SELECT m.*,u.name author,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.conversation_id=1 AND m.thread_id IS NULL ORDER BY m.id DESC LIMIT 100',).then(items=>items.reverse().map(safeChatMessage)));
    if(request.method==='POST'){if(!await canSendInConversation(conversation))return reply({error:'Нямаш право да изпращаш съобщения в този канал.'},403);const body=text((await request.json()).body,3000);if(!body)return reply({error:'Съобщението е празно.'},400);const result=await run(env,"INSERT INTO chat_messages(user_id,body,conversation_id,attachments) VALUES(?,?,1,'[]')",user.id,body);return reply(safeChatMessage(await first(env,'SELECT m.*,u.name author,u.role FROM chat_messages m JOIN users u ON u.id=m.user_id WHERE m.id=?',result.meta.last_row_id)))}
  }
  if(path==='/users'&&request.method==='GET'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);return reply(await rows(env,'SELECT id,name,email,role,active,created_at FROM users ORDER BY created_at DESC'))}
  if(path==='/presence/settings'){
    if(user.role!=='owner')return reply({error:'Само собственикът може да променя това право.'},403);
    const row=await first(env,'SELECT value FROM settings WHERE key=?','presenceRoles');let roles={editor:false,admin:false};try{roles={...roles,...JSON.parse(row?.value||'{}')}}catch{}
    if(request.method==='GET')return reply(roles);
    if(request.method==='PUT'){const body=await request.json();roles={editor:!!body.editor,admin:!!body.admin};await run(env,'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','presenceRoles',JSON.stringify(roles));return reply(roles)}
  }
  if(path==='/presence'){
    const setting=await first(env,'SELECT value FROM settings WHERE key=?','presenceRoles');let roleAccess={editor:false,admin:false};try{roleAccess={...roleAccess,...JSON.parse(setting?.value||'{}')}}catch{}
    const canView=user.role==='owner'||!!roleAccess[user.role];
    if(request.method==='POST'){
      const body=await request.json().catch(()=>({})),activity=text(body.activity,160)||'В CMS';
      await run(env,'INSERT INTO presence(user_id,activity,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET activity=excluded.activity,updated_at=CURRENT_TIMESTAMP',user.id,activity);
      return reply({ok:true});
    }
    if(request.method==='GET'){
      if(!canView)return reply({error:'Нямаш право да виждаш присъствието на екипа.'},403);
      const active=await rows(env,"SELECT u.id,u.name,u.role,p.activity,p.updated_at FROM users u LEFT JOIN presence p ON p.user_id=u.id WHERE u.active=1 ORDER BY u.name");
      const cutoff=Date.now()-60000;
      return reply(active.map(person=>({...person,online:person.updated_at&&Date.parse(person.updated_at.replace(' ','T')+'Z')>cutoff})).filter(person=>person.online));
    }
  }
  if(path==='/users'&&request.method==='POST'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const body=await request.json(),name=text(body.name,100),email=text(body.email,254).toLowerCase(),role=text(body.role,20);
    if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!['admin','editor'].includes(role)||(user.role==='admin'&&role!=='editor'))return reply({error:'Провери името, имейла и ролята.'},400);
    try {const result=await run(env,'INSERT INTO users(name,email,role) VALUES(?,?,?)',name,email,role);return reply(safeUser(await first(env,'SELECT * FROM users WHERE id=?',result.meta.last_row_id)))}catch{return reply({error:'Вече има профил с този имейл.'},409)}
  }
  if(path==='/users/bulk-permissions'&&request.method==='POST'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const body=await request.json(),ids=[...new Set((Array.isArray(body.userIds)?body.userIds:[]).map(Number).filter(Number.isInteger))],role=text(body.role,20),permissions=body.permissions;
    if(!ids.length||ids.length>200||!['editor','admin'].includes(role)||(user.role==='admin'&&role!=='editor')||!permissions||typeof permissions!=='object'||Array.isArray(permissions))return reply({error:'Провери избраните потребители, ролята и правата.'},400);
    const targets=[];for(const id of ids){const target=await first(env,'SELECT id,role FROM users WHERE id=?',id);if(!target||target.role==='owner'||id===user.id||(user.role==='admin'&&target.role!=='editor'))return reply({error:'Избраният списък съдържа профил, който не можеш да управляваш.'},403);targets.push(target)}
    for(const target of targets){await run(env,'UPDATE users SET role=? WHERE id=?',role,target.id);await run(env,"INSERT INTO access_overrides(subject_type,subject_id,permissions) VALUES('user',?,?) ON CONFLICT(subject_type,subject_id) DO UPDATE SET permissions=excluded.permissions",target.id,JSON.stringify(permissions))}
    return reply({ok:true,updated:targets.length,role});
  }
  const userMatch=path.match(/^\/users\/(\d+)$/);if(userMatch){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);const id=Number(userMatch[1]),target=await first(env,'SELECT * FROM users WHERE id=?',id);if(!target)return reply({error:'Профилът не е намерен.'},404);if(target.role==='owner'||(user.role==='admin'&&target.role!=='editor')||id===user.id)return reply({error:'Тази промяна не е разрешена.'},403);if(request.method==='PUT'){const name=text((await request.json()).name,100);if(!name)return reply({error:'Името е задължително.'},400);await run(env,'UPDATE users SET name=? WHERE id=?',name,id);return reply({ok:true,name})}if(request.method==='PATCH'){await run(env,'UPDATE users SET active=? WHERE id=?',(await request.json()).active?1:0,id);return reply({ok:true})}if(request.method==='DELETE'){try{await deleteFirebaseUser(env,target)}catch(error){return reply({error:`Firebase акаунтът не беше изтрит; CMS профилът е запазен. ${error.message}`},502)}await run(env,'UPDATE teams SET created_by=? WHERE created_by=?',user.id,id);await run(env,'UPDATE pages SET author_id=NULL WHERE author_id=?',id);await run(env,'UPDATE review_requests SET reviewer_id=NULL WHERE reviewer_id=?',id);await run(env,'DELETE FROM review_requests WHERE requester_id=?',id);await run(env,'DELETE FROM page_comments WHERE user_id=?',id);await run(env,'DELETE FROM chat_messages WHERE user_id=?',id);await run(env,'DELETE FROM page_drafts WHERE user_id=?',id);await run(env,"DELETE FROM access_overrides WHERE subject_type='user' AND subject_id=?",id);await run(env,'DELETE FROM users WHERE id=?',id);return reply({ok:true})}}
  if(path==='/teams'&&(request.method==='GET'||request.method==='POST')){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    if(request.method==='GET'){
      const teams=await rows(env,'SELECT * FROM teams ORDER BY name');
      for(const team of teams){team.members=await rows(env,'SELECT u.id,u.name,u.email,u.role,u.active FROM team_members tm JOIN users u ON u.id=tm.user_id WHERE tm.team_id=? ORDER BY u.name',team.id);team.pages=await rows(env,'SELECT p.id,p.title,p.slug,tp.can_view,tp.can_edit,tp.can_comment FROM team_pages tp JOIN pages p ON p.id=tp.page_id WHERE tp.team_id=? ORDER BY p.title',team.id);team.sections=await rows(env,'SELECT s.id,s.name,ts.can_view,ts.can_edit,ts.can_comment FROM team_sections ts JOIN sections s ON s.id=ts.section_id WHERE ts.team_id=? ORDER BY s.sort_order,s.name',team.id);const override=await first(env,"SELECT permissions FROM access_overrides WHERE subject_type='team' AND subject_id=?",team.id);team.permissions=JSON.parse(override?.permissions||'{}')}
      return reply({teams,users:await rows(env,'SELECT id,name,email,role,active FROM users WHERE active=1 ORDER BY name'),pages:await rows(env,'SELECT id,title,slug FROM pages ORDER BY title'),sections:await rows(env,'SELECT id,name FROM sections ORDER BY sort_order,name')});
    }
    const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Името на екипа е задължително.'},400);
    const result=await run(env,'INSERT INTO teams(name,description,created_by) VALUES(?,?,?)',name,text(body.description,500),user.id);
    return reply({id:result.meta.last_row_id,name,description:text(body.description,500),members:[],pages:[],permissions:{}});
  }
  const teamMatch=path.match(/^\/teams\/(\d+)$/);
  if(teamMatch){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(teamMatch[1]),team=await first(env,'SELECT * FROM teams WHERE id=?',id);if(!team)return reply({error:'Екипът не е намерен.'},404);
    if(request.method==='DELETE'){await run(env,'DELETE FROM teams WHERE id=?',id);await run(env,"DELETE FROM access_overrides WHERE subject_type='team' AND subject_id=?",id);return reply({ok:true})}
    if(request.method==='PUT'){
      const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Името на екипа е задължително.'},400);
      const memberIds=[...new Set((Array.isArray(body.memberIds)?body.memberIds:[]).map(Number).filter(Number.isInteger))],pageEntries=Array.isArray(body.pages)?body.pages:[],sectionEntries=Array.isArray(body.sections)?body.sections:[];
      for(const memberId of memberIds){const member=await first(env,'SELECT role,active FROM users WHERE id=?',memberId);if(!member||member.role!=='editor'||!member.active)return reply({error:'Екипите могат да съдържат само активни редактори.'},403)}
      await run(env,'UPDATE teams SET name=?,description=? WHERE id=?',name,text(body.description,500),id);
      await run(env,'DELETE FROM team_members WHERE team_id=?',id);for(const memberId of memberIds)await run(env,'INSERT INTO team_members(team_id,user_id) VALUES(?,?)',id,memberId);
      await run(env,'DELETE FROM team_pages WHERE team_id=?',id);for(const entry of pageEntries){const pageId=Number(entry.pageId);if(!Number.isInteger(pageId)||!await first(env,'SELECT id FROM pages WHERE id=?',pageId))continue;await run(env,'INSERT INTO team_pages(team_id,page_id,can_view,can_edit,can_comment) VALUES(?,?,?,?,?)',id,pageId,entry.canView===false?0:1,entry.canEdit===false?0:1,entry.canComment===false?0:1)}
      await run(env,'DELETE FROM team_sections WHERE team_id=?',id);for(const entry of sectionEntries){const sectionId=Number(entry.sectionId);if(!Number.isInteger(sectionId)||!await first(env,'SELECT id FROM sections WHERE id=?',sectionId))continue;await run(env,'INSERT INTO team_sections(team_id,section_id,can_view,can_edit,can_comment) VALUES(?,?,?,?,?)',id,sectionId,entry.canView===false?0:1,entry.canEdit===false?0:1,entry.canComment===false?0:1)}
      const permissions=body.permissions&&typeof body.permissions==='object'?body.permissions:{};await run(env,"INSERT INTO access_overrides(subject_type,subject_id,permissions) VALUES('team',?,?) ON CONFLICT(subject_type,subject_id) DO UPDATE SET permissions=excluded.permissions",id,JSON.stringify(permissions));return reply({ok:true});
    }
  }
  const permissionMatch=path.match(/^\/users\/(\d+)\/permissions$/);
  if(permissionMatch){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(permissionMatch[1]),target=await first(env,'SELECT id,role FROM users WHERE id=?',id);if(!target)return reply({error:'Профилът не е намерен.'},404);
    if(target.role==='owner'||(user.role==='admin'&&target.role!=='editor'))return reply({error:'Можеш да променяш правата само на редактори.'},403);
    if(request.method==='GET'){const row=await first(env,"SELECT permissions FROM access_overrides WHERE subject_type='user' AND subject_id=?",id);return reply({role:target.role,permissions:JSON.parse(row?.permissions||'{}')})}
    if(request.method==='PUT'){const body=await request.json(),role=body.role||target.role,{role:_ignoredRole,...permissions}=body;if(!permissions||typeof permissions!=='object'||Array.isArray(permissions)||!['editor','admin'].includes(role)||(user.role==='admin'&&role!=='editor'))return reply({error:'Провери ролята и правата на профила.'},400);await run(env,'UPDATE users SET role=? WHERE id=?',role,id);await run(env,"INSERT INTO access_overrides(subject_type,subject_id,permissions) VALUES('user',?,?) ON CONFLICT(subject_type,subject_id) DO UPDATE SET permissions=excluded.permissions",id,JSON.stringify(permissions));return reply({ok:true,role})}
  }
  if(path==='/fonts'&&request.method==='GET'){
    const row=await first(env,'SELECT value FROM settings WHERE key=?','siteFonts');
    try{return reply(JSON.parse(row?.value||'null')||{families:['DM Sans','Cormorant Garamond','Manrope'],body:'DM Sans',heading:'Cormorant Garamond'})}catch{return reply({families:['DM Sans','Cormorant Garamond','Manrope'],body:'DM Sans',heading:'Cormorant Garamond'})}
  }
  if(path==='/fonts'&&request.method==='PUT'){
    const body=await request.json(),families=[...new Set((Array.isArray(body.families)?body.families:[]).map(name=>text(name,64)).filter(name=>/^[A-Za-z0-9][A-Za-z0-9 .-]*$/.test(name)))].slice(0,20);
    if(!families.length)return reply({error:'Добави поне едно валидно име на шрифт.'},400);
    const fontConfig={families,body:families.includes(body.body)?body.body:families[0],heading:families.includes(body.heading)?body.heading:families[0]};
    const previous=await first(env,'SELECT value FROM settings WHERE key=?','siteFonts'),value=JSON.stringify(fontConfig);
    try{await publishWithRollback(env,()=>run(env,'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','siteFonts',value),()=>previous?run(env,'UPDATE settings SET value=? WHERE key=?',previous.value,'siteFonts'):run(env,'DELETE FROM settings WHERE key=?','siteFonts'))}catch(error){return reply({error:`Шрифтовете не са публикувани: ${error.message}`},502)}
    return reply({ok:true,published:true,...fontConfig});
  }
  if(path==='/site-config'&&request.method==='GET'){
    const row=await first(env,'SELECT value FROM settings WHERE key=?','siteConfig');
    const defaults={headerTagline:'',footerText:'',searchEnabled:true,searchPlaceholder:'Търси в сайта…',themeSwitcher:true,defaultTheme:'system',siteBackgroundLight:'#faf8f3',siteBackgroundDark:'#121519',logoUrl:'',faviconUrl:'',menu:[]};
    try{return reply({...defaults,...(JSON.parse(row?.value||'null')||{})})}catch{return reply(defaults)}
  }
  if(path==='/site-config'&&request.method==='PUT'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const body=await request.json(),input=Array.isArray(body.menu)?body.menu.slice(0,40):[],seen=new Set();
    const menu=input.map(item=>({id:text(item.id,60),kind:item.kind==='group'?'group':'link',label:text(item.label,80),href:text(item.href,500),parentId:text(item.parentId,60)||null}));
    for(const item of menu){
      if(!/^[a-zA-Z0-9_-]{1,60}$/.test(item.id)||seen.has(item.id)||!item.label)return reply({error:'Провери имената и заглавията на менюто.'},400);
      seen.add(item.id);
      if(item.kind==='group'&&(item.parentId||item.href))return reply({error:'Dropdown групите могат да бъдат само на първо ниво.'},400);
      if(item.kind==='link'){
        const validHash=/^#[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(item.href);
        let validExternal=false;try{const link=new URL(item.href);validExternal=link.protocol==='https:'&&!link.username&&!link.password}catch{}
        if(!validHash&&!validExternal)return reply({error:'Връзките трябва да сочат към страница или HTTPS адрес.'},400);
        if(validHash&&!await first(env,"SELECT id FROM pages WHERE slug=? AND status='published'",item.href.slice(1)))return reply({error:'Менюто сочи към страница, която не е публикувана.'},400);
      }
    }
    for(const item of menu)if(item.parentId){const parent=menu.find(row=>row.id===item.parentId);if(!parent||parent.kind!=='group'||item.kind!=='link')return reply({error:'Подменюто трябва да е връзка в съществуващ dropdown.'},400)}
    const logoUrl=httpsAsset(body.logoUrl),faviconUrl=httpsAsset(body.faviconUrl);if((body.logoUrl&&!logoUrl)||(body.faviconUrl&&!faviconUrl))return reply({error:'Логото и favicon трябва да използват HTTPS адрес.'},400);
    const config={headerTagline:text(body.headerTagline,120),footerText:text(body.footerText,500),searchEnabled:!!body.searchEnabled,searchPlaceholder:text(body.searchPlaceholder,80)||'Търси в сайта…',themeSwitcher:body.themeSwitcher!==false,defaultTheme:['light','dark','system'].includes(body.defaultTheme)?body.defaultTheme:'system',siteBackgroundLight:hexColor(body.siteBackgroundLight,'#faf8f3'),siteBackgroundDark:hexColor(body.siteBackgroundDark,'#121519'),logoUrl,faviconUrl,menu};
    const previous=await first(env,'SELECT value FROM settings WHERE key=?','siteConfig'),value=JSON.stringify(config);
    try{await publishWithRollback(env,()=>run(env,'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','siteConfig',value),()=>previous?run(env,'UPDATE settings SET value=? WHERE key=?',previous.value,'siteConfig'):run(env,'DELETE FROM settings WHERE key=?','siteConfig'))}catch(error){return reply({error:`Структурата не е публикувана: ${error.message}`},502)}
    return reply({ok:true,published:true,...config});
  }
  if(path==='/settings'&&request.method==='GET'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);return reply(Object.fromEntries((await rows(env,'SELECT key,value FROM settings')).map(item=>[item.key,item.value])))}
  if(path==='/editor-config'&&request.method==='GET'){const row=await first(env,'SELECT value FROM settings WHERE key=?','editorConfig');let value={};try{value=JSON.parse(row?.value||'{}')}catch{}return reply({...editorConfig,...value})}
  if(path==='/editor-context'&&request.method==='GET'){
    const configRow=await first(env,'SELECT value FROM settings WHERE key=?','siteConfig'),siteName=await first(env,'SELECT value FROM settings WHERE key=?','siteName'),activeTheme=await first(env,'SELECT name,styles FROM themes WHERE active=1');
    const defaults={headerTagline:'',footerText:'',searchEnabled:true,searchPlaceholder:'Търси в сайта…',themeSwitcher:true,defaultTheme:'system',siteBackgroundLight:'#faf8f3',siteBackgroundDark:'#121519',logoUrl:'',faviconUrl:'',menu:[]};let siteConfig=defaults;
    try{siteConfig={...defaults,...(JSON.parse(configRow?.value||'null')||{})}}catch{}
    const templates=(await rows(env,'SELECT id,name,description,markup FROM templates ORDER BY name')).map(sanitizeTemplate);
    return reply({templates,themeName:activeTheme?.name||'Стандартна тема',themeCss:safeCss(activeTheme?.styles||''),siteName:siteName?.value||'Философия',siteConfig});
  }
  if(path==='/settings'&&request.method==='PUT'){
    if(user.role!=='owner')return reply({error:'Само собственикът може да променя настройките.'},403);
    const body=await request.json(),updates=[];
    for(const key of ['siteName','siteDescription','siteUrl'])if(key in body)updates.push([key,text(body[key],300)]);
    if(body.editorConfig)updates.push(['editorConfig',JSON.stringify(Object.fromEntries(Object.keys(editorConfig).map(key=>[key,!!body.editorConfig[key]])))]);
    const previous=new Map();for(const [key] of updates)previous.set(key,await first(env,'SELECT value FROM settings WHERE key=?',key));
    try{await publishWithRollback(env,async()=>{for(const [key,value] of updates)await run(env,'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',key,value)},async()=>{for(const [key] of updates){const old=previous.get(key);if(old)await run(env,'UPDATE settings SET value=? WHERE key=?',old.value,key);else await run(env,'DELETE FROM settings WHERE key=?',key)}})}catch(error){return reply({error:`Настройките не са публикувани: ${error.message}`},502)}
    return reply({ok:true,published:true});
  }
  if(path==='/themes'&&request.method==='GET'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);return reply(await rows(env,'SELECT * FROM themes ORDER BY id'))}
  if(path==='/themes'&&request.method==='POST'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Въведи име на тема.'},400);const result=await run(env,'INSERT INTO themes(name,description,styles) VALUES(?,?,?)',name,text(body.description,500),text(body.styles,50000));return reply(await first(env,'SELECT * FROM themes WHERE id=?',result.meta.last_row_id))}
  const themeMatch=path.match(/^\/themes\/(\d+)(?:\/(activate|deactivate))?$/);
  if(themeMatch){
    const id=Number(themeMatch[1]);
    if(themeMatch[2]&&request.method==='PATCH'){
      if(user.role!=='owner')return reply({error:'Само собственикът може да активира тема.'},403);
      if(!await first(env,'SELECT id FROM themes WHERE id=?',id))return reply({error:'Темата не е намерена.'},404);
      if(themeMatch[2]==='deactivate'){
        const previous=await rows(env,'SELECT id,active FROM themes');
        try{await publishWithRollback(env,()=>run(env,'UPDATE themes SET active=0 WHERE id=?',id),async()=>{for(const theme of previous)await run(env,'UPDATE themes SET active=? WHERE id=?',theme.active,id)})}catch(error){return reply({error:`Темата не е деактивирана, защото публикуването не мина: ${error.message}`},502)}
        return reply({ok:true,published:true});
      }
      const previous=await rows(env,'SELECT id,active FROM themes');
      try{await publishWithRollback(env,async()=>{await run(env,'UPDATE themes SET active=0');await run(env,'UPDATE themes SET active=1 WHERE id=?',id)},async()=>{await run(env,'UPDATE themes SET active=0');for(const theme of previous)if(theme.active)await run(env,'UPDATE themes SET active=1 WHERE id=?',theme.id)})}catch(error){return reply({error:`Темата не е активирана, защото публикуването не мина: ${error.message}`},502)}
      return reply({ok:true,published:true});
    }
    if(!themeMatch[2]&&request.method==='PUT'){
      if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
      const body=await request.json(),theme=await first(env,'SELECT * FROM themes WHERE id=?',id);if(!theme)return reply({error:'Темата не е намерена.'},404);
      const update=()=>run(env,'UPDATE themes SET name=?,description=?,styles=? WHERE id=?',text(body.name,100)||'Тема',text(body.description,500),text(body.styles,50000),id);
      if(theme.active)try{await publishWithRollback(env,update,()=>run(env,'UPDATE themes SET name=?,description=?,styles=? WHERE id=?',theme.name,theme.description,theme.styles,id))}catch(error){return reply({error:`Темата не е запазена, защото публикуването не мина: ${error.message}`},502)}else await update();
      return reply(await first(env,'SELECT * FROM themes WHERE id=?',id));
    }
    if(!themeMatch[2]&&request.method==='DELETE'){
      if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
      const theme=await first(env,'SELECT * FROM themes WHERE id=?',id);if(!theme)return reply({error:'Темата не е намерена.'},404);
      const remove=()=>run(env,'DELETE FROM themes WHERE id=?',id),restore=()=>run(env,'INSERT INTO themes(id,name,description,active,styles,created_at) VALUES(?,?,?,?,?,?)',theme.id,theme.name,theme.description,theme.active,theme.styles,theme.created_at);
      if(theme.active)try{await publishWithRollback(env,remove,restore)}catch(error){return reply({error:`Темата не е изтрита, защото публикуването не мина: ${error.message}`},502)}else await remove();
      return reply({ok:true});
    }
  }
  if(path==='/templates'&&request.method==='GET'){if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);return reply(await rows(env,'SELECT * FROM templates ORDER BY id'))}
  if(path==='/templates'&&request.method==='POST'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const body=await request.json(),name=text(body.name,100);if(!name)return reply({error:'Въведи име на шаблон.'},400);
    let result;try{await publishWithRollback(env,async()=>{result=await run(env,'INSERT INTO templates(name,description,markup) VALUES(?,?,?)',name,text(body.description,500),text(body.markup,50000))},async()=>{if(result)await run(env,'DELETE FROM templates WHERE id=?',result.meta.last_row_id)})}catch(error){return reply({error:`Шаблонът не е създаден, защото публикуването не мина: ${error.message}`},502)}
    return reply({...await first(env,'SELECT * FROM templates WHERE id=?',result.meta.last_row_id),published:true});
  }
  const templateMatch=path.match(/^\/templates\/(\d+)$/);
  if(templateMatch&&request.method==='PUT'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(templateMatch[1]),body=await request.json(),template=await first(env,'SELECT * FROM templates WHERE id=?',id);if(!template)return reply({error:'Шаблонът не е намерен.'},404);
    try{await publishWithRollback(env,()=>run(env,'UPDATE templates SET name=?,description=?,markup=? WHERE id=?',text(body.name,100)||'Шаблон',text(body.description,500),text(body.markup,50000),id),()=>run(env,'UPDATE templates SET name=?,description=?,markup=? WHERE id=?',template.name,template.description,template.markup,id))}catch(error){return reply({error:`Шаблонът не е запазен, защото публикуването не мина: ${error.message}`},502)}
    return reply(await first(env,'SELECT * FROM templates WHERE id=?',id));
  }
  if(templateMatch&&request.method==='DELETE'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(templateMatch[1]),template=await first(env,'SELECT * FROM templates WHERE id=?',id);if(!template)return reply({error:'Шаблонът не е намерен.'},404);
    try{await publishWithRollback(env,()=>run(env,'DELETE FROM templates WHERE id=?',id),()=>run(env,'INSERT INTO templates(id,name,description,markup,created_at) VALUES(?,?,?,?,?)',template.id,template.name,template.description,template.markup,template.created_at))}catch(error){return reply({error:`Шаблонът не е изтрит, защото публикуването не мина: ${error.message}`},502)}
    return reply({ok:true});
  }
  if(path==='/media'&&request.method==='GET'){if(!requireRole('owner','admin','editor'))return reply({error:'Нямаш права.'},403);return reply(await rows(env,'SELECT id,name,url,size,created_at updated_at FROM media ORDER BY created_at DESC'))}
  if(path==='/media'&&request.method==='POST'){
    if(!requireRole('owner','admin','editor'))return reply({error:'Нямаш права.'},403);
    const requestSize=Number(request.headers.get('content-length')||0);
    if(requestSize>11*1024*1024)return reply({error:'Заявката надвишава ограничението за качване.'},413);
    const form=await request.formData(),file=form.get('file');
    if(!(file instanceof File)||file.size===0||file.size>10*1024*1024)return reply({error:'Файлът трябва да е до 10 MB.'},400);
    const original=text(file.name,120),extension=original.split('.').pop()?.toLowerCase(),type=MEDIA_TYPES[extension];
    if(!type||!type.mime.includes((file.type||'').toLowerCase()))return reply({error:'Неподдържан тип. Разрешени са PNG, JPEG, GIF, WebP, PDF, TXT, MD, CSV, DOCX, XLSX, PPTX и ZIP.'},400);
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(!type.signature(bytes))return reply({error:'Съдържанието на файла не отговаря на избрания тип.'},400);
    const safeName=`${crypto.randomUUID()}.${extension}`,repoPath=`web/public/uploads/${safeName}`,saved=await github(request,env,repoPath,{method:'PUT',body:JSON.stringify({message:`Upload CMS media: ${safeName}`,branch:env.GITHUB_BRANCH||'main',content:b64(bytes)})});
    if(!saved.ok){const detail=await saved.json().catch(()=>({}));return reply({error:`GitHub upload failed (${saved.status}): ${detail.message||'провери Contents: read and write правото и достъпа на токена до repository.'}`},502)}
    const url=`${env.GITHUB_PAGES_URL.replace(/\/$/,'')}/uploads/${safeName}`;
    try{await run(env,'INSERT INTO media(name,path,url,size) VALUES(?,?,?,?)',original,repoPath,url,file.size)}catch(error){const uploaded=await saved.json().catch(()=>({}));if(uploaded.content?.sha)await github(request,env,repoPath,{method:'DELETE',body:JSON.stringify({message:`Rollback CMS media upload: ${safeName}`,branch:env.GITHUB_BRANCH||'main',sha:uploaded.content.sha})}).catch(()=>{});return reply({error:`Файлът е качен в GitHub, но не е записан в CMS: ${error.message}`},500)}
    return reply({name:original,url,size:file.size});
  }
  if(path.startsWith('/media/')&&request.method==='DELETE'){
    if(!requireRole('owner','admin'))return reply({error:'Нямаш права.'},403);
    const id=Number(path.slice('/media/'.length)),item=await first(env,'SELECT * FROM media WHERE id=?',id);if(!item)return reply({error:'Файлът не е намерен.'},404);
    const current=await github(request,env,item.path);
    if(current.ok){
      const file=await current.json(),removed=await github(request,env,item.path,{method:'DELETE',body:JSON.stringify({message:`Delete CMS media: ${item.name}`,branch:env.GITHUB_BRANCH||'main',sha:file.sha})});
      if(!removed.ok&&removed.status!==404){const detail=await removed.json().catch(()=>({}));return reply({error:`GitHub не изтри файла (${removed.status}): ${detail.message||'провери правата на токена.'}`},502)}
    }else if(current.status!==404){const detail=await current.json().catch(()=>({}));return reply({error:`GitHub не успя да провери файла (${current.status}): ${detail.message||'провери правата на токена.'}`},502)}
    await run(env,'DELETE FROM media WHERE id=?',id);return reply({ok:true});
  }
  return reply({error:'Няма такъв API маршрут.'},404);
}

export default {
  async fetch(request, env) {
    const origin=request.headers.get('origin');
    if(origin&&origin!==env.CMS_ORIGIN)return reply({error:'Origin is not allowed.'},403);
    if(request.method==='OPTIONS')return cors(new Response(null,{status:204}),origin,env.CMS_ORIGIN);
    const requestUrl=new URL(request.url);
    const mirrorPrefix='/api/debian-mirror';
    if(requestUrl.pathname===mirrorPrefix||requestUrl.pathname.startsWith(`${mirrorPrefix}/`)){
      if(request.method!=='GET'&&request.method!=='HEAD')return cors(reply({error:'Методът не е разрешен.'},405),origin,env.CMS_ORIGIN);
      const archivePath=requestUrl.pathname.slice(mirrorPrefix.length);
      if(!/^\/debian(?:-security)?\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/.test(archivePath)||archivePath.includes('..'))return cors(reply({error:'Невалиден Debian mirror път.'},400),origin,env.CMS_ORIGIN);
      const headers=new Headers();
      for(const name of ['range','if-range','if-modified-since','if-none-match']){
        const value=request.headers.get(name);
        if(value)headers.set(name,value);
      }
      headers.set('accept-encoding','identity');
      try{
        const upstream=await fetch(`https://deb.debian.org${archivePath}${requestUrl.search}`,{method:request.method,headers,redirect:'follow'});
        const responseHeaders=new Headers();
        for(const name of ['accept-ranges','content-length','content-range','content-type','etag','last-modified']){
          const value=upstream.headers.get(name);
          if(value)responseHeaders.set(name,value);
        }
        return cors(new Response(upstream.body,{status:upstream.status,statusText:upstream.statusText,headers:responseHeaders}),origin,env.CMS_ORIGIN);
      }catch(error){
        return cors(reply({error:`Debian mirror заявката не успя: ${error?.message||'network error'}`},502),origin,env.CMS_ORIGIN);
      }
    }
    const collaborationMatch=new URL(request.url).pathname.match(/^\/collab\/pages\/(\d+)$/);
    if(collaborationMatch){
      if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return cors(reply({error:'Едновременната редакция изисква WebSocket връзка.'},426),origin,env.CMS_ORIGIN);
      if(!env.PAGE_COLLABORATION)return cors(reply({error:'Cloudflare Durable Object за съвместна редакция не е настроен.'},503),origin,env.CMS_ORIGIN);
      const currentUrl=new URL(request.url),token=currentUrl.searchParams.get('token');if(!token)return cors(reply({error:'Липсва входен токен.'},401),origin,env.CMS_ORIGIN);
      const checkUrl=new URL(request.url);checkUrl.pathname=`/api/collaboration-check/${collaborationMatch[1]}`;checkUrl.search='';
      const authorization=await handle(new Request(checkUrl,{headers:{Authorization:`Bearer ${token}`}}),env);if(!authorization.ok)return cors(authorization,origin,env.CMS_ORIGIN);
      const actor=await authorization.json();
      const headers=new Headers(request.headers);headers.delete('authorization');headers.set('x-cms-user-id',String(actor.user.id));headers.set('x-cms-user-name',String(actor.user.name||'Редактор'));headers.set('x-cms-user-color',`hsl(${(Number(actor.user.id)*67)%360} 48% 42%)`);
      const room=env.PAGE_COLLABORATION.get(env.PAGE_COLLABORATION.idFromName(`page:${collaborationMatch[1]}`));return room.fetch(new Request(request,{headers}));
    }
    try{return cors(await handle(request,env),origin,env.CMS_ORIGIN)}catch(error){return cors(reply({error:error?.message||'Вътрешна грешка.'},500),origin,env.CMS_ORIGIN)}
  }
};
