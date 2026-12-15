/* Cliente mínimo de la API websocket de Home Assistant (sin dependencias). */
'use strict';

class HAClient {
  constructor() {
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Map();
    this.states = {};
    this.onStatus = () => {};
    this.onStates = () => {};
    this.token = null;
    this.retryTimer = null;
    this.connected = false;
  }

  wsUrl() {
    return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/websocket';
  }

  connect(token) {
    this.token = token;
    clearTimeout(this.retryTimer);
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try { ws = new WebSocket(this.wsUrl()); } catch (e) { reject(e); return; }
      this.ws = ws;
      ws.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch { return; }
        if (m.type === 'auth_required') {
          ws.send(JSON.stringify({ type: 'auth', access_token: token }));
        } else if (m.type === 'auth_ok') {
          this.connected = true;
          this.onStatus('online');
          this._afterAuth().then(() => { settled = true; resolve(); }, (e) => { settled = true; reject(e); });
        } else if (m.type === 'auth_invalid') {
          settled = true;
          this.token = null;
          reject(new Error('La llave (token) no es válida'));
          ws.close();
        } else if (m.type === 'result') {
          const p = this.pending.get(m.id);
          if (p) {
            this.pending.delete(m.id);
            m.success ? p.resolve(m.result) : p.reject(new Error((m.error && m.error.message) || 'Error de Home Assistant'));
          }
        } else if (m.type === 'event') {
          const h = this.eventHandlers.get(m.id);
          if (h) h(m.event);
        }
      };
      ws.onclose = () => {
        const was = this.connected;
        this.connected = false;
        for (const p of this.pending.values()) p.reject(new Error('Se cortó la conexión'));
        this.pending.clear();
        this.eventHandlers.clear();
        this.onStatus('offline');
        if (!settled) { settled = true; reject(new Error('No pude conectar con Home Assistant')); }
        if (this.token && was) this._scheduleRetry();
      };
      ws.onerror = () => {};
    });
  }

  _scheduleRetry() {
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => {
      if (!this.token) return;
      this.connect(this.token).catch(() => this._scheduleRetry());
    }, 5000);
  }

  async _afterAuth() {
    const list = await this.send({ type: 'get_states' });
    this.states = {};
    for (const s of list) this.states[s.entity_id] = s;
    this.onStates(null);
    this.subscribe({ type: 'subscribe_events', event_type: 'state_changed' }, (ev) => {
      const d = ev.data || {};
      if (!d.entity_id) return;
      if (d.new_state) this.states[d.entity_id] = d.new_state;
      else delete this.states[d.entity_id];
      this.onStates(d.entity_id);
    });
  }

  send(msg) {
    return new Promise((resolve, reject) => {
      if (!this.ws || this.ws.readyState !== 1) { reject(new Error('Sin conexión con Home Assistant')); return; }
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ ...msg, id }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error('Home Assistant no respondió')); }
      }, 20000);
    });
  }

  subscribe(msg, handler) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const id = this.nextId++;
    this.eventHandlers.set(id, handler);
    this.pending.set(id, { resolve: () => {}, reject: () => {} });
    this.ws.send(JSON.stringify({ ...msg, id }));
  }

  callService(domain, service, data = {}, target = null, returnResponse = false) {
    const msg = { type: 'call_service', domain, service, service_data: data };
    if (target) msg.target = target;
    if (returnResponse) msg.return_response = true;
    return this.send(msg);
  }

  async getUserData(key) {
    const r = await this.send({ type: 'frontend/get_user_data', key });
    return r ? r.value : null;
  }

  setUserData(key, value) {
    return this.send({ type: 'frontend/set_user_data', key, value });
  }

  entities(domain) {
    return Object.values(this.states).filter((s) => s.entity_id.startsWith(domain + '.'));
  }

  disconnect() {
    this.token = null;
    clearTimeout(this.retryTimer);
    if (this.ws) this.ws.close();
  }
}
