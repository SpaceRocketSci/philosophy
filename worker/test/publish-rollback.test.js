import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { handle } from '../src/index.js';

const owner = { id: 1, name: 'Owner', email: 'owner@example.test', role: 'owner', active: 1 };

function makeEnv() {
  const sqlite = new Database(':memory:');
  sqlite.exec(`
    CREATE TABLE users(id INTEGER PRIMARY KEY, firebase_uid TEXT, name TEXT, email TEXT, role TEXT, active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sections(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '', sort_order INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE pages(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, summary TEXT DEFAULT '', content TEXT DEFAULT '', status TEXT DEFAULT 'draft', template TEXT DEFAULT 'Default', updated_at TEXT DEFAULT CURRENT_TIMESTAMP, author_id INTEGER, section_id INTEGER REFERENCES sections(id) ON DELETE SET NULL);
    CREATE TABLE templates(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT DEFAULT '', markup TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE themes(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT DEFAULT '', description TEXT DEFAULT '', active INTEGER DEFAULT 0, styles TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE review_requests(id INTEGER PRIMARY KEY AUTOINCREMENT, page_id INTEGER, requester_id INTEGER, status TEXT DEFAULT 'pending', reviewer_id INTEGER, note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE page_comments(id INTEGER PRIMARY KEY AUTOINCREMENT, page_id INTEGER, user_id INTEGER, body TEXT);
    CREATE TABLE conversations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, type TEXT, direct_key TEXT, created_by INTEGER, access_mode TEXT NOT NULL DEFAULT 'all', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE conversation_access(conversation_id INTEGER, subject_type TEXT, subject_id INTEGER, can_view INTEGER DEFAULT 1, can_send INTEGER DEFAULT 1, PRIMARY KEY(conversation_id,subject_type,subject_id));
    CREATE TABLE conversation_members(conversation_id INTEGER, user_id INTEGER, joined_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(conversation_id,user_id));
    CREATE TABLE forum_threads(id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER, created_by INTEGER, title TEXT, body TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE chat_messages(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, body TEXT, conversation_id INTEGER, thread_id INTEGER, attachments TEXT DEFAULT '[]', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE page_drafts(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, draft_key TEXT, page_id INTEGER, payload TEXT);
    CREATE TABLE page_versions(id INTEGER PRIMARY KEY AUTOINCREMENT, page_id INTEGER, user_id INTEGER, draft_key TEXT DEFAULT '', page_title TEXT DEFAULT '', source TEXT DEFAULT 'draft', snapshot TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE media(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, path TEXT, url TEXT, size INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE teams(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, description TEXT, created_by INTEGER);
    CREATE TABLE team_members(team_id INTEGER, user_id INTEGER);
    CREATE TABLE team_pages(team_id INTEGER, page_id INTEGER, can_view INTEGER, can_edit INTEGER, can_comment INTEGER);
    CREATE TABLE team_sections(team_id INTEGER, section_id INTEGER, can_view INTEGER DEFAULT 1, can_edit INTEGER DEFAULT 1, can_comment INTEGER DEFAULT 1);
    CREATE TABLE access_overrides(subject_type TEXT, subject_id INTEGER, permissions TEXT, PRIMARY KEY(subject_type,subject_id));
  `);
  const DB = {
    prepare(sql) {
      let params = [];
      return {
        bind(...values) { params = values; return this; },
        async first() { return sqlite.prepare(sql).get(...params) ?? null; },
        async all() { return { results: sqlite.prepare(sql).all(...params) }; },
        async run() { const result = sqlite.prepare(sql).run(...params); return { meta: { last_row_id: Number(result.lastInsertRowid) } }; },
      };
    },
  };
  return {
    sqlite,
    env: { DB, GITHUB_TOKEN: 'test-token', GITHUB_REPOSITORY: 'SpaceRocketSci/philosophy', GITHUB_BRANCH: 'main', GITHUB_PAGES_URL: 'https://example.test/philosophy', OWNER_EMAIL: 'owner@example.test' },
  };
}

function githubMock({ denied = false } = {}) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method || 'GET', headers: init.headers || {} });
    if (denied) return Response.json({ message: 'Resource not accessible by integration' }, { status: 403 });
    if (!init.method || init.method === 'GET') return Response.json({ sha: 'old-sha', encoding: 'base64', content: Buffer.from('{}').toString('base64') });
    return Response.json({ content: { sha: 'new-sha' } });
  };
  return { calls, fetch };
}

async function call(env, path, method, body) {
  return handle(new Request(`https://cms.test/api${path}`, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }), env, owner);
}

async function callAs(env, actor, path, method, body) {
  return handle(new Request(`https://cms.test/api${path}`, { method, ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }), env, actor);
}

test('owner can create a section and move a page into it', async () => {
  const { env, sqlite } = makeEnv();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','draft',1)").run().lastInsertRowid);
  try {
    const created = await call(env, '/sections', 'POST', { name: 'Етика', description: 'Текстове за морала.' });
    assert.equal(created.status, 200);
    const section = await created.json();
    const moved = await call(env, `/pages/${pageId}/section`, 'PATCH', { sectionId: section.id });
    assert.equal(moved.status, 200);
    assert.equal(sqlite.prepare('SELECT section_id FROM pages WHERE id=?').get(pageId).section_id, section.id);
    const newPageResponse = await call(env, '/pages', 'POST', { title: 'New page', sectionId: section.id });
    assert.equal(newPageResponse.status, 200);
    assert.equal((await newPageResponse.json()).section_id, section.id);
    assert.equal((await (await call(env, '/sections', 'GET')).json()).sections[0].name, 'Етика');
  } finally { sqlite.close(); }
});

test('section rename requires its own permission', async () => {
  const { env, sqlite } = makeEnv();
  const editor = { id: 2, name: 'Editor', email: 'editor@example.test', role: 'editor', active: 1 };
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(2,'Editor','editor@example.test','editor')").run();
  const sectionId = Number(sqlite.prepare("INSERT INTO sections(name) VALUES('Етика')").run().lastInsertRowid);
  sqlite.prepare("INSERT INTO access_overrides(subject_type,subject_id,permissions) VALUES('user',2,?)").run(JSON.stringify({ actions: { 'sections.rename': false, 'sections.view': true } }));
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock().fetch;
  try {
    const denied = await callAs(env, editor, `/sections/${sectionId}`, 'PUT', { name: 'Логика', description: '' });
    assert.equal(denied.status, 403);
    sqlite.prepare("UPDATE access_overrides SET permissions=? WHERE subject_type='user' AND subject_id=2").run(JSON.stringify({ actions: { 'sections.rename': true, 'sections.view': true } }));
    const allowed = await callAs(env, editor, `/sections/${sectionId}`, 'PUT', { name: 'Логика', description: '' });
    assert.equal(allowed.status, 200);
    assert.equal(sqlite.prepare('SELECT name FROM sections WHERE id=?').get(sectionId).name, 'Логика');
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('team section rights grant its members page access and editing', async () => {
  const { env, sqlite } = makeEnv();
  const editor = { id: 2, name: 'Editor', email: 'editor@example.test', role: 'editor', active: 1 };
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(2,'Editor','editor@example.test','editor')").run();
  const sectionId = Number(sqlite.prepare("INSERT INTO sections(name) VALUES('Етика')").run().lastInsertRowid);
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id,section_id) VALUES('Essay','essay','draft',1,?)").run(sectionId).lastInsertRowid);
  sqlite.prepare('INSERT INTO teams(id,name,created_by) VALUES(1,\'Редактори\',1)').run();
  sqlite.prepare('INSERT INTO team_members(team_id,user_id) VALUES(1,2)').run();
  sqlite.prepare('INSERT INTO team_sections(team_id,section_id,can_view,can_edit,can_comment) VALUES(1,?,1,1,1)').run(sectionId);
  try {
    const listed = await callAs(env, editor, '/pages', 'GET');
    assert.equal((await listed.json()).some((page) => page.id === pageId), true);
    const edited = await callAs(env, editor, `/pages/${pageId}`, 'PUT', { title: 'Essay', slug: 'essay', content: 'Updated', status: 'draft', sectionId });
    assert.equal(edited.status, 200);
    assert.equal(sqlite.prepare('SELECT content FROM pages WHERE id=?').get(pageId).content, 'Updated');
    const comment = await callAs(env, editor, `/pages/${pageId}/comments`, 'POST', { body: 'A note' });
    assert.equal(comment.status, 200);
  } finally { sqlite.close(); }
});

test('team settings save section access rules', async () => {
  const { env, sqlite } = makeEnv();
  const teamId = Number(sqlite.prepare("INSERT INTO teams(name,created_by) VALUES('Редактори',1)").run().lastInsertRowid);
  const sectionId = Number(sqlite.prepare("INSERT INTO sections(name) VALUES('Етика')").run().lastInsertRowid);
  try {
    const response = await call(env, `/teams/${teamId}`, 'PUT', { name: 'Редактори', memberIds: [], pages: [], sections: [{ sectionId, canView: true, canEdit: false, canComment: true }], permissions: { actions: {} } });
    assert.equal(response.status, 200);
    assert.deepEqual(sqlite.prepare('SELECT can_view,can_edit,can_comment FROM team_sections WHERE team_id=? AND section_id=?').get(teamId, sectionId), { can_view: 1, can_edit: 0, can_comment: 1 });
  } finally { sqlite.close(); }
});

test('editor can withdraw their own pending page review request', async () => {
  const { env, sqlite } = makeEnv();
  const editor = { id: 2, name: 'Editor', email: 'editor@example.test', role: 'editor', active: 1 };
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(2,'Editor','editor@example.test','editor')").run();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','draft',2)").run().lastInsertRowid);
  sqlite.prepare("INSERT INTO review_requests(page_id,requester_id,status) VALUES(?,2,'pending')").run(pageId);
  try {
    const response = await callAs(env, editor, `/pages/${pageId}/review`, 'DELETE');
    assert.equal(response.status, 200);
    assert.equal(sqlite.prepare('SELECT status FROM review_requests WHERE page_id=?').get(pageId).status, 'withdrawn');
  } finally { sqlite.close(); }
});

test('forum conversations create topics and accept thread replies', async () => {
  const { env, sqlite } = makeEnv();
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(1,'Owner','owner@example.test','owner')").run();
  sqlite.prepare("INSERT INTO conversations(id,name,type,created_by) VALUES(1,'Общ чат','channel',1)").run();
  try {
    const created = await call(env, '/chat/conversations', 'POST', { type: 'forum', name: 'Философски въпроси' });
    assert.equal(created.status, 200);
    const forum = await created.json();
    const topicResponse = await call(env, `/chat/conversations/${forum.id}/threads`, 'POST', { title: 'Какво е добродетел?', body: 'Отворена дискусия.' });
    assert.equal(topicResponse.status, 200);
    const topic = await topicResponse.json();
    const reply = await call(env, `/chat/messages?conversationId=${forum.id}&threadId=${topic.id}`, 'POST', { body: 'Мисля, че започва с навик.' });
    assert.equal(reply.status, 200);
    assert.equal((await (await call(env, `/chat/messages?conversationId=${forum.id}&threadId=${topic.id}`, 'GET')).json()).length, 1);
  } finally { sqlite.close(); }
});

test('direct message conversations are limited to their two members', async () => {
  const { env, sqlite } = makeEnv();
  const editor = { id: 2, name: 'Editor', email: 'editor@example.test', role: 'editor', active: 1 };
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(2,'Editor','editor@example.test','editor')").run();
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(3,'Writer','writer@example.test','editor')").run();
  try {
    const created = await callAs(env, editor, '/chat/conversations', 'POST', { type: 'dm', userId: 3 });
    assert.equal(created.status, 200);
    const conversation = await created.json();
    const sent = await callAs(env, editor, `/chat/messages?conversationId=${conversation.id}`, 'POST', { body: 'Лично съобщение' });
    assert.equal(sent.status, 200);
    const denied = await call(env, `/chat/messages?conversationId=${conversation.id}`, 'GET');
    assert.equal(denied.status, 403);
  } finally { sqlite.close(); }
});

test('published page section move rolls back when GitHub rejects the publish', async () => {
  const { env, sqlite } = makeEnv();
  const sectionId = Number(sqlite.prepare("INSERT INTO sections(name) VALUES('Етика')").run().lastInsertRowid);
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','published',1)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/pages/${pageId}/section`, 'PATCH', { sectionId });
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT section_id FROM pages WHERE id=?').get(pageId).section_id, null);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('page rename permission is enforced separately from page editing', async () => {
  const { env, sqlite } = makeEnv();
  const editor = { id: 2, name: 'Editor', email: 'editor@example.test', role: 'editor', active: 1 };
  sqlite.prepare("INSERT INTO users(id,name,email,role) VALUES(2,'Editor','editor@example.test','editor')").run();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Old','old','draft',2)").run().lastInsertRowid);
  sqlite.prepare("INSERT INTO access_overrides(subject_type,subject_id,permissions) VALUES('user',2,?)").run(JSON.stringify({ actions: { 'pages.rename': false } }));
  try {
    const response = await callAs(env, editor, `/pages/${pageId}`, 'PUT', { title: 'New', slug: 'new', status: 'draft' });
    assert.equal(response.status, 403);
    assert.equal(sqlite.prepare('SELECT title,slug FROM pages WHERE id=?').get(pageId).title, 'Old');
  } finally { sqlite.close(); }
});

test('a published page stays in D1 when GitHub rejects the publish during delete', async () => {
  const { env, sqlite } = makeEnv();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','published',1)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  const mocked = githubMock({ denied: true });
  globalThis.fetch = mocked.fetch;
  try {
    const response = await call(env, `/pages/${pageId}`, 'DELETE');
    assert.equal(response.status, 502);
    assert.match((await response.json()).error, /Страницата не е изтрита/);
    assert.equal(sqlite.prepare('SELECT status FROM pages WHERE id=?').get(pageId).status, 'published');
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('a published page is deleted after GitHub accepts the updated content', async () => {
  const { env, sqlite } = makeEnv();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','published',1)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  const mocked = githubMock();
  globalThis.fetch = mocked.fetch;
  try {
    const response = await call(env, `/pages/${pageId}`, 'DELETE');
    assert.equal(response.status, 200);
    assert.equal(sqlite.prepare('SELECT id FROM pages WHERE id=?').get(pageId), undefined);
    assert.equal(mocked.calls.filter((item) => item.method === 'PUT').length, 1);
    assert.ok(mocked.calls.every((item) => item.headers['User-Agent'] === 'philosophy-cms-worker'));
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('a published page edit rolls back when GitHub rejects the publish', async () => {
  const { env, sqlite } = makeEnv();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,summary,content,status,template,author_id) VALUES('Old','old','Before','Old body','published','Default',1)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/pages/${pageId}`, 'PUT', { title: 'New', slug: 'new', content: 'New body', status: 'published' });
    assert.equal(response.status, 502);
    assert.deepEqual(sqlite.prepare('SELECT title,slug,content,status FROM pages WHERE id=?').get(pageId), { title: 'Old', slug: 'old', content: 'Old body', status: 'published' });
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('a template create rolls back when GitHub rejects the publish', async () => {
  const { env, sqlite } = makeEnv();
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, '/templates', 'POST', { name: 'Essay', markup: '<article>{{content}}</article>' });
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM templates').get().count, 0);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('a published page create rolls back when GitHub rejects the publish', async () => {
  const { env, sqlite } = makeEnv();
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, '/pages', 'POST', { title: 'New essay', slug: 'new-essay', status: 'published' });
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM pages').get().count, 0);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('site configuration rolls back when publish fails', async () => {
  const { env, sqlite } = makeEnv();
  sqlite.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('siteConfig', JSON.stringify({ headerTagline: 'Old', menu: [] }));
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, '/site-config', 'PUT', { headerTagline: 'New', footerText: '', searchEnabled: true, searchPlaceholder: 'Search', themeSwitcher: true, defaultTheme: 'system', menu: [] });
    assert.equal(response.status, 502);
    assert.equal(JSON.parse(sqlite.prepare('SELECT value FROM settings WHERE key=?').get('siteConfig').value).headerTagline, 'Old');
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('font settings roll back when publish fails', async () => {
  const { env, sqlite } = makeEnv();
  sqlite.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('siteFonts', JSON.stringify({ families: ['Old'], body: 'Old', heading: 'Old' }));
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, '/fonts', 'PUT', { families: ['New'], body: 'New', heading: 'New' });
    assert.equal(response.status, 502);
    assert.deepEqual(JSON.parse(sqlite.prepare('SELECT value FROM settings WHERE key=?').get('siteFonts').value).families, ['Old']);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('active theme selection rolls back when publish fails', async () => {
  const { env, sqlite } = makeEnv();
  const oldId = Number(sqlite.prepare("INSERT INTO themes(name,active) VALUES('Old',1)").run().lastInsertRowid);
  const newId = Number(sqlite.prepare("INSERT INTO themes(name,active) VALUES('New',0)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/themes/${newId}/activate`, 'PATCH');
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT active FROM themes WHERE id=?').get(oldId).active, 1);
    assert.equal(sqlite.prepare('SELECT active FROM themes WHERE id=?').get(newId).active, 0);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('template edits roll back when publish fails', async () => {
  const { env, sqlite } = makeEnv();
  const templateId = Number(sqlite.prepare("INSERT INTO templates(name,markup) VALUES('Essay','<p>Old</p>')").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/templates/${templateId}`, 'PUT', { name: 'Essay', markup: '<p>New</p>' });
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT markup FROM templates WHERE id=?').get(templateId).markup, '<p>Old</p>');
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('media metadata stays intact when GitHub rejects file deletion', async () => {
  const { env, sqlite } = makeEnv();
  const mediaId = Number(sqlite.prepare("INSERT INTO media(name,path,url,size) VALUES('Logo','web/public/uploads/logo.png','https://example.test/logo.png',10)").run().lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/media/${mediaId}`, 'DELETE');
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT id FROM media WHERE id=?').get(mediaId).id, mediaId);
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});

test('review approval stays pending when publish fails', async () => {
  const { env, sqlite } = makeEnv();
  const pageId = Number(sqlite.prepare("INSERT INTO pages(title,slug,status,author_id) VALUES('Essay','essay','draft',1)").run().lastInsertRowid);
  const reviewId = Number(sqlite.prepare("INSERT INTO review_requests(page_id,requester_id) VALUES(?,1)").run(pageId).lastInsertRowid);
  const previousFetch = globalThis.fetch;
  globalThis.fetch = githubMock({ denied: true }).fetch;
  try {
    const response = await call(env, `/reviews/${reviewId}`, 'PATCH', { status: 'approved' });
    assert.equal(response.status, 502);
    assert.equal(sqlite.prepare('SELECT status FROM pages WHERE id=?').get(pageId).status, 'draft');
    assert.equal(sqlite.prepare('SELECT status FROM review_requests WHERE id=?').get(reviewId).status, 'pending');
  } finally { globalThis.fetch = previousFetch; sqlite.close(); }
});
