// One data layer for every page. With Supabase configured (config.js) it talks to the real database;
// without it, a demo backend keeps the same data in this browser so every screen can still be tried.
const cfg = window.AW_CONFIG || {};
export const LIVE = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
const sb = LIVE ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } }) : null;

const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const uuid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// ---------------------------------------------------------------- Supabase backend
const live = {
  async user() { const { data } = await sb.auth.getSession(); return data.session ? { email: data.session.user.email } : null; },
  onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => cb(s ? { email: s.user.email } : null)); },
  async sendLink(email) { ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } })); },
  async verifyCode(email, token) { ok(await sb.auth.verifyOtp({ email, token, type: 'email' })); },
  async signOut() { await sb.auth.signOut(); },
  async isAdmin() { return !!ok(await sb.rpc('is_admin')); },

  async getInvite(slug, token) { return ok(await sb.rpc('get_invite', { p_slug: slug, p_token: token || null })); },
  async submitRsvp(token, payload) { return ok(await sb.rpc('submit_rsvp', { p_token: token, p_payload: payload })); },
  async submitBrief(b) { ok(await sb.from('briefs').insert(b)); },

  async myInvites(email) {
    const invites = ok(await sb.from('invites').select('id,slug,status,tier,content,assets,updated_at').order('updated_at', { ascending: false }));
    const mem = ok(await sb.from('members').select('invite_id,role,side').eq('email', email.toLowerCase()));
    return invites.map(i => ({ ...i, my: mem.find(m => m.invite_id === i.id) || null }));
  },
  async bundle(inviteId) {
    const [invite, events, households, he, rsvps, meta, members] = await Promise.all([
      sb.from('invites').select('*').eq('id', inviteId).single().then(ok),
      sb.from('events').select('*').eq('invite_id', inviteId).order('sort').then(ok),
      sb.from('households').select('*').eq('invite_id', inviteId).order('created_at').then(ok),
      sb.from('household_events').select('household_id,event_id, households!inner(invite_id)').eq('households.invite_id', inviteId).then(ok),
      sb.from('rsvps').select('*, households!inner(invite_id)').eq('households.invite_id', inviteId).then(ok),
      sb.from('rsvp_meta').select('*, households!inner(invite_id)').eq('households.invite_id', inviteId).then(ok),
      sb.from('members').select('*').eq('invite_id', inviteId).then(ok)
    ]);
    households.forEach(h => { h.events = he.filter(x => x.household_id === h.id).map(x => x.event_id); });
    return { invite, events, households, rsvps, meta, members };
  },
  async saveHousehold(h) {
    const row = { invite_id: h.invite_id, name: h.name, side: h.side, allowed: h.allowed, lang: h.lang, phone: h.phone || '' };
    const saved = h.id ? ok(await sb.from('households').update(row).eq('id', h.id).select().single())
                       : ok(await sb.from('households').insert(row).select().single());
    if (h.events) {
      ok(await sb.from('household_events').delete().eq('household_id', saved.id));
      if (h.events.length) ok(await sb.from('household_events').insert(h.events.map(e => ({ household_id: saved.id, event_id: e }))));
    }
    return { ...saved, events: h.events || [] };
  },
  async patchHousehold(id, patch) { return ok(await sb.from('households').update(patch).eq('id', id).select().single()); },
  async deleteHousehold(id) { ok(await sb.from('households').delete().eq('id', id)); },
  async addMember(m) { ok(await sb.from('members').insert({ ...m, email: m.email.toLowerCase() })); },
  async removeMember(inviteId, email) { ok(await sb.from('members').delete().eq('invite_id', inviteId).eq('email', email)); },

  async listBriefs() { return ok(await sb.from('briefs').select('*').order('created_at', { ascending: false })); },
  async setBriefStatus(id, status) { ok(await sb.from('briefs').update({ status }).eq('id', id)); },
  async createInvite(row) { return ok(await sb.from('invites').insert(row).select().single()); },
  async saveInvite(id, patch) { return ok(await sb.from('invites').update(patch).eq('id', id).select().single()); },
  async saveEvents(inviteId, events) {
    const existing = ok(await sb.from('events').select('id').eq('invite_id', inviteId)).map(e => e.id);
    const keep = events.filter(e => e.id).map(e => e.id);
    const gone = existing.filter(id => !keep.includes(id));
    if (gone.length) ok(await sb.from('events').delete().in('id', gone));
    const rows = events.map((e, i) => ({ ...e, id: e.id || uuid(), invite_id: inviteId, sort: i }));
    if (rows.length) ok(await sb.from('events').upsert(rows));
    return rows;
  },
  async uploadAsset(inviteId, name, blob) {
    const path = `${inviteId}/${Date.now()}-${name}`;
    ok(await sb.storage.from('invite-assets').upload(path, blob, { contentType: blob.type || 'application/octet-stream', upsert: true }));
    return sb.storage.from('invite-assets').getPublicUrl(path).data.publicUrl;
  },
  resolveAsset: async url => url
};

// ---------------------------------------------------------------- Demo backend (this browser only)
const KEY = 'aw-demo-db-v1', UKEY = 'aw-demo-user';
const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full */ } };
async function db() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return s; } catch { /* ignore */ }
  const d = await (await fetch('data/invite.json')).json();
  const inv = { id: 'demo-invite', slug: 'ananya-karthik', status: 'live', tier: 'venue', brief_id: null, updated_at: now(),
    content: { hosts: d.hosts, blessing: d.blessing, headline: d.headline, city: d.city, mainDate: d.mainDate, rsvpBy: d.rsvpBy, contact: d.contact, travel: d.travel, defaultLang: 'en', sample: true },
    assets: {} };
  const events = d.events.map((e, i) => ({ id: 'ev-' + e.id, invite_id: inv.id, sort: i, private: !!e.private, name: e.name, start_local: e.start, end_local: e.end, venue: e.venue, address: e.address, dress: e.dress, color: e.color }));
  const households = d.households.map(h => ({ id: 'hh-' + h.token, invite_id: inv.id, token: h.token, name: h.name[h.lang], side: h.side, allowed: h.allowed, lang: h.lang, phone: '', sent_at: null, revoked: false, created_at: now(), events: h.events.map(e => 'ev-' + e) }));
  const s = { invites: [inv], events, households, rsvps: [], meta: [], changes: [], members: [{ invite_id: inv.id, email: '*', role: 'host', side: null }], briefs: [] };
  save(s); return s;
}
const evJson = e => ({ id: e.id, private: e.private, name: e.name, start: e.start_local, end: e.end_local, venue: e.venue, address: e.address, dress: e.dress, color: e.color });
const rsvpJson = (s, hid) => {
  const m = s.meta.find(x => x.household_id === hid); if (!m) return null;
  return { name: m.responder, diet: m.diet, acc: m.notes, wa: m.wa_opt_in, at: m.updated_at, changes: s.changes.filter(c => c.household_id === hid).length,
    ev: Object.fromEntries(s.rsvps.filter(r => r.household_id === hid).map(r => [r.event_id, { s: r.status, n: r.attending }])) };
};

// IndexedDB for uploaded files in demo mode (localStorage is too small for 3D scenes)
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('aw-demo-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbPut = async (k, v) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
const idbGet = async k => { const d = await idb(); return new Promise((res, rej) => { const r = d.transaction('f').objectStore('f').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); };

const demo = {
  async user() { try { return JSON.parse(localStorage.getItem(UKEY)); } catch { return null; } },
  onAuth() { /* demo: pages re-render after sign-in themselves */ },
  async sendLink(email) { localStorage.setItem(UKEY, JSON.stringify({ email: email.toLowerCase() })); },
  async verifyCode() { },
  async signOut() { localStorage.removeItem(UKEY); },
  async isAdmin() { return true; },

  async getInvite(slug, token) {
    const s = await db(); const inv = s.invites.find(i => i.slug === slug);
    if (!inv) return { error: 'not_found' };
    const pack = { slug: inv.slug, content: inv.content, assets: inv.assets, status: inv.status };
    const hh = token && s.households.find(h => h.token === token && h.invite_id === inv.id && !h.revoked);
    const evs = s.events.filter(e => e.invite_id === inv.id).sort((a, b) => a.sort - b.sort);
    if (!hh) {
      if (!token || inv.status !== 'live') return { invite: pack, household: { token: '', name: 'Preview', allowed: 4, lang: inv.content.defaultLang || 'en', side: '' }, events: evs.map(evJson), rsvp: null, preview: true };
      return { error: 'bad_link', contact: inv.content.contact, hosts: inv.content.hosts };
    }
    if (inv.status !== 'live') return { error: 'not_live' };
    return { invite: pack, household: { token: hh.token, name: hh.name, allowed: hh.allowed, lang: hh.lang, side: hh.side }, events: evs.filter(e => hh.events.includes(e.id)).map(evJson), rsvp: rsvpJson(s, hh.id), preview: false };
  },
  async submitRsvp(token, p) {
    const s = await db(); const hh = s.households.find(h => h.token === token && !h.revoked);
    if (!hh) return { error: 'bad_link' };
    const name = (p.name || '').trim(); if (!name) return { error: 'name' };
    for (const eid of hh.events) {
      const v = p.ev?.[eid]; if (!v || !['yes', 'no', 'maybe'].includes(v.s)) return { error: 'answers' };
      const n = v.s === 'yes' ? Math.min(Math.max(1, v.n | 0), hh.allowed) : 0;
      s.rsvps = s.rsvps.filter(r => !(r.household_id === hh.id && r.event_id === eid));
      s.rsvps.push({ household_id: hh.id, event_id: eid, status: v.s, attending: n, updated_at: now() });
    }
    s.meta = s.meta.filter(m => m.household_id !== hh.id);
    s.meta.push({ household_id: hh.id, responder: name, diet: p.diet || '', notes: p.acc || '', wa_opt_in: !!p.wa, updated_at: now() });
    s.changes.push({ household_id: hh.id, responder: name, snapshot: rsvpJson(s, hh.id), at: now() });
    save(s); return rsvpJson(s, hh.id);
  },
  async submitBrief(b) { const s = await db(); s.briefs.unshift({ ...b, id: uuid(), created_at: now(), status: 'new' }); save(s); },

  async myInvites(email) {
    const s = await db();
    return s.invites.map(i => ({ ...i, my: s.members.find(m => m.invite_id === i.id && (m.email === email || m.email === '*')) || { role: 'host', side: null } }));
  },
  async bundle(id) {
    const s = await db(); const hhs = s.households.filter(h => h.invite_id === id); const ids = hhs.map(h => h.id);
    return { invite: s.invites.find(i => i.id === id), events: s.events.filter(e => e.invite_id === id).sort((a, b) => a.sort - b.sort), households: structuredClone(hhs),
      rsvps: s.rsvps.filter(r => ids.includes(r.household_id)), meta: s.meta.filter(m => ids.includes(m.household_id)), members: s.members.filter(m => m.invite_id === id && m.email !== '*') };
  },
  async saveHousehold(h) {
    const s = await db(); let row = s.households.find(x => x.id === h.id);
    if (!row) { row = { id: uuid(), token: hex(16), sent_at: null, revoked: false, created_at: now(), events: [] }; s.households.push(row); }
    Object.assign(row, { invite_id: h.invite_id, name: h.name, side: h.side, allowed: h.allowed, lang: h.lang, phone: h.phone || '' });
    if (h.events) row.events = [...h.events];
    save(s); return structuredClone(row);
  },
  async patchHousehold(id, patch) { const s = await db(); const r = s.households.find(x => x.id === id); Object.assign(r, patch); save(s); return structuredClone(r); },
  async deleteHousehold(id) { const s = await db(); s.households = s.households.filter(h => h.id !== id); s.rsvps = s.rsvps.filter(r => r.household_id !== id); s.meta = s.meta.filter(m => m.household_id !== id); save(s); },
  async addMember(m) { const s = await db(); s.members.push({ ...m, email: m.email.toLowerCase() }); save(s); },
  async removeMember(inviteId, email) { const s = await db(); s.members = s.members.filter(m => !(m.invite_id === inviteId && m.email === email)); save(s); },

  async listBriefs() { return (await db()).briefs; },
  async setBriefStatus(id, status) { const s = await db(); const b = s.briefs.find(x => x.id === id); if (b) b.status = status; save(s); },
  async createInvite(row) {
    const s = await db(); if (s.invites.some(i => i.slug === row.slug)) throw new Error('That link name is already taken.');
    const inv = { id: uuid(), status: 'production', tier: 'signature', content: {}, assets: {}, brief_id: null, ...row, updated_at: now() }; s.invites.unshift(inv); save(s); return inv;
  },
  async saveInvite(id, patch) {
    const s = await db(); const i = s.invites.find(x => x.id === id);
    if (patch.slug && s.invites.some(x => x.slug === patch.slug && x.id !== id)) throw new Error('That link name is already taken.');
    Object.assign(i, patch, { updated_at: now() }); save(s); return i;
  },
  async saveEvents(inviteId, events) {
    const s = await db(); const rows = events.map((e, i) => ({ ...e, id: e.id || uuid(), invite_id: inviteId, sort: i }));
    const keep = rows.map(r => r.id);
    s.events = s.events.filter(e => e.invite_id !== inviteId).concat(rows);
    s.households.forEach(h => { if (h.invite_id === inviteId) h.events = h.events.filter(e => keep.includes(e)); });
    save(s); return rows;
  },
  async uploadAsset(inviteId, name, blob) { const k = `${inviteId}/${Date.now()}-${name}`; await idbPut(k, blob); return 'idb:' + k; },
  async resolveAsset(url) {
    if (!url || !url.startsWith('idb:')) return url;
    const b = await idbGet(url.slice(4)); return b ? URL.createObjectURL(b) : '';
  }
};

export const api = LIVE ? live : demo;
export const resetDemo = () => { localStorage.removeItem(KEY); };
