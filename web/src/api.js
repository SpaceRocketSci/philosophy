import { firebaseAuth } from './firebase.js';

export const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const defaultEditorConfig = {
  bold: true,
  italic: true,
  underline: true,
  strike: true,
  headings: true,
  lists: true,
  taskLists: true,
  links: true,
  images: true,
  tables: true,
  code: true,
  alignment: true,
  blockquote: true,
  highlight: true,
  textColor: true,
  scriptText: true,
  animations: true,
};

export async function api(path, options = {}) {
  const currentUser = firebaseAuth.currentUser;
  const token = currentUser ? await currentUser.getIdToken() : null;
  const multipart = options.body instanceof FormData;
  const headers = {
    ...(options.body && !multipart ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const response = await fetch(API + '/api' + path, {
    ...options,
    headers: { ...headers, ...options.headers },
    body: multipart
      ? options.body
      : options.body && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error || 'Заявката не е успешна.');
  return data;
}

export const roles = {
  owner: 'Собственик',
  admin: 'Администратор',
  editor: 'Редактор',
};

export const initials = (n) =>
  (n || '?')
    .split(' ')
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const day = (s) =>
  s ? new Date(s + 'Z').toLocaleDateString('bg-BG', { day: 'numeric', month: 'short' }) : '—';
