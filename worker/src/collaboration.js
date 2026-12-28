import * as Y from 'yjs';

const encode = value => {
  let binary = '';
  const bytes = new Uint8Array(value);
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
};
const decode = value => Uint8Array.from(atob(value), character => character.charCodeAt(0));

export class PageCollaborationRoom {
  constructor(state) {
    this.state = state;
    this.doc = null;
    this.docPromise = null;
  }

  async getDocument() {
    if (this.doc) return this.doc;
    if (!this.docPromise) this.docPromise = (async () => {
      const doc = new Y.Doc();
      const stored = await this.state.storage.get('document');
      if (stored) Y.applyUpdate(doc, decode(stored), 'storage');
      this.doc = doc;
      return doc;
    })();
    return this.docPromise;
  }

  peers() {
    return this.state.getWebSockets().flatMap(socket => {
      try { return [socket.deserializeAttachment()]; }
      catch { return []; }
    }).filter(Boolean);
  }

  broadcast(message, except = null) {
    const payload = JSON.stringify(message);
    for (const socket of this.state.getWebSockets()) {
      if (socket === except || socket.readyState !== WebSocket.OPEN) continue;
      try { socket.send(payload); } catch {}
    }
  }

  async fetch(request) {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('WebSocket required', { status: 426 });
    const doc = await this.getDocument();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    const identity = {
      connectionId: crypto.randomUUID(),
      userId: request.headers.get('x-cms-user-id'),
      name: request.headers.get('x-cms-user-name') || 'Редактор',
      color: request.headers.get('x-cms-user-color') || '#3f8968',
    };
    this.state.acceptWebSocket(server);
    server.serializeAttachment(identity);
    server.send(JSON.stringify({ type: 'sync', connectionId: identity.connectionId, update: encode(Y.encodeStateAsUpdate(doc)) }));
    server.send(JSON.stringify({ type: 'presence-list', peers: this.peers().filter(peer => peer.connectionId !== identity.connectionId) }));
    this.broadcast({ type: 'presence-list', peers: this.peers() }, server);
    this.broadcast({ type: 'presence', peer: { ...identity, x: null, y: null } }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket, rawMessage) {
    let message;
    try { message = JSON.parse(typeof rawMessage === 'string' ? rawMessage : new TextDecoder().decode(rawMessage)); }
    catch { return; }
    const identity = socket.deserializeAttachment();
    if (!identity) return;
    if (message.type === 'update' && typeof message.update === 'string') {
      try {
        const update = decode(message.update);
        if (update.byteLength > 2_000_000) return;
        const doc = await this.getDocument();
        Y.applyUpdate(doc, update, socket);
        await this.state.storage.put('document', encode(Y.encodeStateAsUpdate(doc)));
        this.broadcast({ type: 'update', update: message.update }, socket);
      } catch {}
      return;
    }
    if (message.type === 'seed' && typeof message.content === 'string') {
      const doc = await this.getDocument();
      const sharedHtml = doc.getText('page-html');
      if (sharedHtml.length || message.content.length > 200_000) return;
      doc.transact(() => sharedHtml.insert(0, message.content), 'seed');
      await this.state.storage.put('document', encode(Y.encodeStateAsUpdate(doc)));
      this.broadcast({ type: 'update', update: encode(Y.encodeStateAsUpdate(doc)) });
      return;
    }
    if (message.type === 'presence') {
      const x = Number(message.x), y = Number(message.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      this.broadcast({ type: 'presence', peer: { ...identity, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) } }, socket);
    }
  }

  webSocketClose(socket) {
    let identity;
    try { identity = socket.deserializeAttachment(); } catch { return; }
    if (identity) this.broadcast({ type: 'leave', connectionId: identity.connectionId });
  }

  webSocketError(socket) { this.webSocketClose(socket); }
}
