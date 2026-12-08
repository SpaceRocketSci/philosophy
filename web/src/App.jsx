import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseAuth } from './firebase.js';
import { API, api, day, defaultEditorConfig, initials, roles } from './api.js';
import PageEditorModal from './components/PageEditorModal.jsx';
import VsCodeIde from './components/VsCodeIde.jsx';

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

function PageRows({ pages, open, comments, remove, isAdmin }) {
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
              /{p.slug} · {p.author || '—'} · {day(p.updated_at)}
              {p.review_note ? ` · ${p.review_note}` : ''}
            </small>
          </div>
          {p.review_status === 'pending' && <span className="badge draft">Чака одобрение</span>}
          <span className={`badge ${p.status}`}>
            {p.status === 'published' ? 'Публикувана' : 'Чернова'}
          </span>
          <button className="icon-button" title="Коментари" onClick={() => comments(p)}>
            <i className="fa-regular fa-comment" />
          </button>
          <button className="icon-button" title="Редактирай" onClick={() => open(p)}>
            <i className="fa-solid fa-pen" />
          </button>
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

function EntityPanel({ type, title, desc, flash }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(false);
  const [code, setCode] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    api(`/${type}`).then(setItems).catch((e) => flash(e.message));
  }, [type]);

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
    setCode(type === 'themes' ? item.styles || '' : item.markup || '');
    setForm(true);
  }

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
              setCode('');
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
                  Отвори в VS Code IDE
                </button>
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
        <div className="modal-backdrop">
          <section className="modal code-modal">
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
                <VsCodeIde
                  mode={type === 'themes' ? 'theme' : 'template'}
                  value={code}
                  onChange={setCode}
                  height="440px"
                />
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
  const [form, setForm] = useState(false);

  useEffect(() => {
    api('/users').then(setUsers).catch((e) => flash(e.message));
  }, []);

  async function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api('/users', { method: 'POST', body });
      setForm(false);
      setUsers(await api('/users'));
      flash('Профилът е създаден.');
    } catch (err) {
      flash(err.message);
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
      <section className="panel">
        {users.map((u) => (
          <div className="template-card" key={u.id}>
            <div>
              <h3>{u.name}</h3>
              <p>
                {u.email} · {roles[u.role]} · {u.active ? 'Активен' : 'Деактивиран'}
              </p>
            </div>
            {u.role !== 'owner' && (actor.role === 'owner' || u.role === 'editor') && (
              <button className="btn btn-light btn-small" onClick={() => toggle(u)}>
                {u.active ? 'Деактивирай' : 'Активирай'}
              </button>
            )}
          </div>
        ))}
      </section>
      {form && (
        <div className="modal-backdrop">
          <section className="modal">
            <form onSubmit={save}>
              <h2>Добави редактор</h2>
              <p className="sub">
                Създай му акаунт във Firebase Authentication, после добави същия имейл и роля тук.
              </p>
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
    </>
  );
}

function SettingsPanel({ flash, canConfigure, config, onConfig }) {
  const [form, setForm] = useState({});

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
    </>
  );
}

function MediaPanel({ flash }) {
  const [files, setFiles] = useState([]);

  useEffect(() => {
    api('/media').then(setFiles).catch((e) => flash(e.message));
  }, []);

  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    try {
      const response = await fetch(API + '/api/media', {
        method: 'POST',
        headers: { Authorization: `Bearer ${await firebaseAuth.currentUser.getIdToken()}` },
        body,
      });
      if (!response.ok) throw Error('Качването не успя.');
      setFiles(await api('/media'));
      flash('Файлът е качен.');
    } catch (err) {
      flash(err.message);
    }
  }

  return (
    <>
      <Heading
        title="Медийна библиотека"
        desc="Изображения и PDF файлове до 10 MB."
        action={
          <label className="btn btn-primary">
            ↑ Качи файл
            <input type="file" hidden accept="image/*,application/pdf" onChange={upload} />
          </label>
        }
      />
      <section className="panel">
        {files.length ? (
          <div className="media-grid">
            {files.map((f) => (
              <div className="media-card" key={f.name}>
                <div className="media-thumb">
                  {/\.(png|jpe?g|gif|webp|svg)$/i.test(f.name) ? (
                    <img src={f.url.startsWith('http') ? f.url : API + f.url} alt="" />
                  ) : (
                    'PDF'
                  )}
                </div>
                <div className="media-caption">{f.name}</div>
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Няма качени файлове" text="Качете изображения или PDF документи, за да ги използвате в страниците." />
        )}
      </section>
    </>
  );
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
  const [toast, setToast] = useState('');
  const [pages, setPages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [messages, setMessages] = useState([]);
  const [comments, setComments] = useState([]);
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState('');
  const [editorConfig, setEditorConfig] = useState(defaultEditorConfig);

  const isAdmin = user && user.role !== 'editor';
  const isOwner = user?.role === 'owner';

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(''), 2600);
  };

  const loadPages = () => api('/pages').then(setPages).catch((e) => flash(e.message));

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
    if (view === 'review' && isAdmin) {
      api('/reviews').then(setReviews).catch((e) => flash(e.message));
    }
    if (view === 'chat') {
      let live = true;
      const poll = () =>
        api('/chat')
          .then((x) => {
            if (live) setMessages(x);
          })
          .catch(() => {});
      poll();
      const t = setInterval(poll, 5000);
      return () => {
        live = false;
        clearInterval(t);
      };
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

  const nav = [
    ['home', 'fa-house', 'Табло'],
    ['pages', 'fa-file-lines', 'Страници'],
    ['review', 'fa-check-double', 'За одобрение'],
    ['chat', 'fa-comments', 'Общ чат'],
    ['media', 'fa-images', 'Медийна библиотека'],
    ...(isAdmin
      ? [
          ['themes', 'fa-palette', 'Теми'],
          ['templates', 'fa-layer-group', 'Шаблони'],
          ['users', 'fa-users', 'Потребители'],
          ['settings', 'fa-gear', 'Настройки'],
        ]
      : []),
  ];

  async function openComments(p) {
    setSelected(p);
    setModal('comments');
  }

  async function removePage(id) {
    if (!confirm('Да изтрия ли страницата?')) return;
    await api(`/pages/${id}`, { method: 'DELETE' });
    loadPages();
    flash('Изтрито.');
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

  async function sendChat(e) {
    e.preventDefault();
    const body = e.currentTarget.body.value.trim();
    if (!body) return;
    await api('/chat', { method: 'POST', body: { body } });
    e.currentTarget.reset();
    setMessages(await api('/chat'));
  }

  return (
    <div className="layout">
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
          {nav.map(([id, icon, label]) => (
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
            Работно пространство / <strong>{nav.find((x) => x[0] === view)?.[2]}</strong>
          </div>
          <div className="top-actions">
            <button
              className="btn btn-primary btn-small"
              onClick={() => {
                setSelected(null);
                setModal('editor');
              }}
            >
              ＋ Нова страница
            </button>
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
                      setSelected(p);
                      setModal('editor');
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
                      setSelected(null);
                      setModal('editor');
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
                      setSelected(null);
                      setModal('editor');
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
                    setSelected(p);
                    setModal('editor');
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
                      setSelected(p);
                      setModal('editor');
                    }}
                    comments={openComments}
                    remove={() => {}}
                    isAdmin={false}
                  />
                </section>
              )}
            </>
          )}

          {view === 'chat' && (
            <>
              <Heading
                title="Общ чат"
                desc="Обсъждайте идеи и координирайте редакциите в екипа."
              />
              <section className="panel chat-panel">
                <div className="chat-messages">
                  {messages.map((m) => (
                    <div className="chat-message" key={m.id}>
                      <div className="avatar">{initials(m.author)}</div>
                      <div>
                        <strong>
                          {m.author} <span className="role-chip">{roles[m.role]}</span>
                        </strong>
                        <small>{day(m.created_at)}</small>
                        <p>{m.body}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <form className="chat-form" onSubmit={sendChat}>
                  <textarea
                    name="body"
                    required
                    maxLength="3000"
                    rows="2"
                    placeholder="Напиши съобщение за екипа…"
                  />
                  <button className="btn btn-primary">Изпрати</button>
                </form>
              </section>
            </>
          )}

          {view === 'media' && <MediaPanel flash={flash} />}
          {view === 'themes' && (
            <EntityPanel
              type="themes"
              title="Теми"
              desc="Добави и опиши темите на сайта."
              flash={flash}
            />
          )}
          {view === 'templates' && (
            <EntityPanel
              type="templates"
              title="Шаблони"
              desc="Подготви шаблони за различните типове страници."
              flash={flash}
            />
          )}
          {view === 'users' && <UsersPanel flash={flash} actor={user} />}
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
          onMouseDown={(e) => e.target === e.currentTarget && modal !== 'editor' && setModal('')}
        >
          <motion.section
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.16 }}
            className="modal"
          >
            {modal === 'editor' ? (
              <PageEditorModal
                item={selected}
                user={user}
                onClose={() => setModal('')}
                onSaved={() => {
                  setModal('');
                  loadPages();
                }}
                flash={flash}
              />
            ) : modal === 'comments' ? (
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
