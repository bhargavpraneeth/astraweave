// Producer studio: briefs inbox, invitation editor (3 languages), events, couple cut-out → AR scene, people, publishing.
import { api, LIVE, resetDemo } from './api.js';
import { $, $$, esc, tx, toast, fmtDay, inviteUrl, copy, shell } from './ui.js';

const L3 = [['en', 'English'], ['te', 'Telugu'], ['hi', 'Hindi']];
const PIPE = ['production', 'review', 'approved', 'live', 'archived'];
const TIERS = { signature: 'Signature', signature_plus: 'Signature Plus', venue: 'Venue', bespoke: 'Bespoke' };
const COLORS = ['#d9a94a', '#7d9b77', '#c98b9e', '#a35d63', '#8a6f9e', '#6f93a8', '#d08a5a'];
let user, B, tab = 'details', dirty = false;
const main = () => $('main');

const slugify = s => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 50);

async function start() {
  user = await shell({ title: 'Producer studio', page: 'studio' });
  if (!(await api.isAdmin())) {
    main().innerHTML = `<div class="wrap"><h1>Studio is for producers</h1><p class="muted">${esc(user.email)} isn’t a producer. Add it in Supabase: <code>insert into admins (email) values ('${esc(user.email)}');</code> Hosts manage guests in the <a href="dashboard.html">dashboard</a>.</p></div>`;
    return;
  }
  const id = new URLSearchParams(location.search).get('invite');
  if (id) return open(id);
  home();
}

// ------------------------------------------------------------ home: briefs + invites
async function home() {
  history.replaceState(null, '', 'studio.html');
  const [briefs, invites] = await Promise.all([api.listBriefs(), api.myInvites(user.email)]);
  main().innerHTML = `<div class="wrap">
    <div class="spread"><h1>Studio</h1><div class="row"><button class="btn primary" id="new">New invitation</button>${LIVE ? '' : '<button class="btn small ghost" id="reset">Reset demo data</button>'}</div></div>
    <h2 style="margin-top:24px">Invitations</h2>
    <div class="grid2" style="margin-top:10px">${invites.map(i => `<a class="card" style="text-decoration:none" href="?invite=${esc(i.id)}">
      <div class="spread"><h3>${esc(tx(i.content.hosts) || i.slug)}</h3><span class="chip ${esc(i.status)}">${esc(i.status)}</span></div>
      <p class="muted" style="margin:6px 0 0">${esc(fmtDay(i.content.mainDate))} · ${esc(TIERS[i.tier] || i.tier)} · /${esc(i.slug)}</p></a>`).join('') || '<p class="muted">None yet.</p>'}</div>
    <h2 style="margin-top:28px">Briefs from the website</h2>
    <div class="card tbl" style="margin-top:10px;padding:4px 12px"><table><thead><tr><th>Couple</th><th>Wedding</th><th class="hide-sm">Contact</th><th>Tier</th><th>Status</th><th></th></tr></thead><tbody>
    ${briefs.map(b => `<tr><td><b>${esc(b.names)}</b><div class="muted" style="font-size:13px">${esc(b.events || '')}${b.notes ? ' · ' + esc(b.notes) : ''}</div></td>
      <td>${esc(fmtDay(b.wedding_date))}<div class="muted" style="font-size:13px">${esc(b.city)}</div></td>
      <td class="hide-sm">${esc(b.email)}<br>${esc(b.phone)}</td><td>${esc(TIERS[b.tier] || b.tier)}</td>
      <td><select data-bs="${esc(b.id)}" style="min-height:36px;padding:4px 8px">${['new', 'contacted', 'converted', 'closed'].map(s => `<option${b.status === s ? ' selected' : ''}>${s}</option>`).join('')}</select></td>
      <td><button class="btn small" data-start="${esc(b.id)}">Start invite</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No briefs yet. They arrive from the form on the home page.</td></tr>'}
    </tbody></table></div></div>`;
  $('#new').onclick = () => createInvite({});
  if ($('#reset')) $('#reset').onclick = () => { if (confirm('Reset all demo data in this browser?')) { resetDemo(); location.reload(); } };
  $$('[data-bs]').forEach(s => s.onchange = async () => { await api.setBriefStatus(s.dataset.bs, s.value); toast('Updated'); });
  $$('[data-start]').forEach(b => b.onclick = () => createInvite(briefs.find(x => x.id === b.dataset.start)));
}

async function createInvite(brief) {
  const names = brief.names || 'Bride & Groom';
  const year = (brief.wedding_date || '').slice(0, 4) || new Date().getFullYear() + 1;
  let slug = slugify(names.replace('&', ' ')) + '-' + year;
  const content = { hosts: { en: names, te: '', hi: '' }, blessing: { en: 'With the blessings of our families', te: 'మా కుటుంబాల ఆశీస్సులతో', hi: 'हमारे परिवारों के आशीर्वाद से' },
    headline: { en: 'invite you to celebrate the beginning of our forever', te: 'మా జీవిత ప్రయాణ ప్రారంభ వేడుకకు మిమ్మల్ని ఆహ్వానిస్తున్నాము', hi: 'हमारे नए जीवन की शुरुआत के उत्सव में आपको आमंत्रित करते हैं' },
    city: { en: brief.city || '', te: '', hi: '' }, mainDate: brief.wedding_date || '', rsvpBy: '', contact: { name: { en: '' }, phone: brief.phone || '' }, travel: { en: '' }, defaultLang: 'en' };
  for (let n = 0; n < 5; n++) {
    try {
      const inv = await api.createInvite({ slug: n ? `${slug}-${n + 1}` : slug, tier: brief.tier && TIERS[brief.tier] ? brief.tier : 'signature', status: 'production', content, assets: {}, brief_id: brief.id || null });
      if (brief.id) await api.setBriefStatus(brief.id, 'converted');
      return open(inv.id);
    } catch (e) { if (!/taken|duplicate|unique/i.test(e.message)) { toast(e.message); return; } }
  }
  toast('Could not find a free link name. Change it on the next screen.');
}

// ------------------------------------------------------------ editor
async function open(id) {
  B = await api.bundle(id);
  history.replaceState(null, '', `?invite=${id}`);
  render();
}
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

function render() {
  const i = B.invite;
  main().innerHTML = `<div class="wrap">
    <p style="margin:0"><a href="studio.html">← All invitations</a></p>
    <div class="spread" style="margin-top:6px"><div><h1>${esc(tx(i.content.hosts) || i.slug)}</h1><p class="muted" style="margin:4px 0 0">/${esc(i.slug)} · ${esc(TIERS[i.tier])}</p></div>
      <div class="row"><span class="chip ${esc(i.status)}">${esc(i.status)}</span><a class="btn small" target="_blank" rel="noopener" href="${esc(inviteUrl(i.slug, '', '&preview=1'))}">Preview</a></div></div>
    <div class="tabs" role="tablist">${[['details', 'Details'], ['events', 'Events'], ['scenes', 'Event scenes'], ['ar', 'Default AR'], ['media', 'Greeting & 360°'], ['people', 'People'], ['publish', 'Publish']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div id="tab"></div></div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { if (dirty && !confirm('Leave without saving?')) return; dirty = false; tab = b.dataset.tab; render(); });
  ({ details, events, scenes, ar, media, people, publish })[tab]();
}

const i18nRow = (key, label, obj = {}, area = false) => `<div class="k" style="font-weight:600">${label}</div>${L3.map(([l, n]) => area
  ? `<textarea data-i="${key}.${l}" aria-label="${label} (${n})" rows="2">${esc(obj?.[l] || '')}</textarea>`
  : `<input data-i="${key}.${l}" aria-label="${label} (${n})" value="${esc(obj?.[l] || '')}">`).join('')}`;
const readI18n = (root, key) => Object.fromEntries(L3.map(([l]) => [l, $(`[data-i="${key}.${l}"]`, root).value.trim()]).filter(([, v]) => v));

function details() {
  const i = B.invite, c = i.content;
  $('#tab').innerHTML = `<form id="d-form" class="card" style="display:grid;gap:16px">
    <div class="grid3">
      <label class="f"><span>Link name</span><input id="d-slug" value="${esc(i.slug)}" pattern="[a-z0-9\\-]{3,60}" required></label>
      <label class="f"><span>Package</span><select id="d-tier">${Object.entries(TIERS).map(([k, v]) => `<option value="${k}"${i.tier === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f"><span>Default language</span><select id="d-lang">${L3.map(([k, v]) => `<option value="${k}"${(c.defaultLang || 'en') === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="f"><span>Main wedding date</span><input id="d-date" type="date" value="${esc(c.mainDate || '')}" required></label>
      <label class="f"><span>RSVP by</span><input id="d-rsvp" type="date" value="${esc(c.rsvpBy || '')}"></label>
      <label class="f"><span>Family contact phone</span><input id="d-phone" type="tel" value="${esc(c.contact?.phone || '')}"></label>
    </div>
    <div class="i18n"><div class="h"></div>${L3.map(([, n]) => `<div class="h">${n}</div>`).join('')}
      ${i18nRow('hosts', 'Couple', c.hosts)}${i18nRow('blessing', 'Blessing line', c.blessing)}${i18nRow('headline', 'Invitation line', c.headline, true)}
      ${i18nRow('city', 'City', c.city)}${i18nRow('cname', 'Contact name', c.contact?.name)}${i18nRow('travel', 'Travel & stay', c.travel, true)}</div>
    <p class="muted" style="margin:0;font-size:14px">Empty Telugu or Hindi fields fall back to English. Have a native speaker check every translation before going live.</p>
    <div class="row"><button class="btn primary">Save details</button><span id="d-msg" class="muted" role="status"></span></div></form>`;
  const f = $('#d-form');
  f.oninput = () => { dirty = true; };
  f.onsubmit = async e => {
    e.preventDefault();
    const content = { ...c, hosts: readI18n(f, 'hosts'), blessing: readI18n(f, 'blessing'), headline: readI18n(f, 'headline'), city: readI18n(f, 'city'),
      contact: { name: readI18n(f, 'cname'), phone: $('#d-phone').value.trim() }, travel: readI18n(f, 'travel'),
      mainDate: $('#d-date').value, rsvpBy: $('#d-rsvp').value, defaultLang: $('#d-lang').value };
    if (!content.hosts.en) { $('#d-msg').textContent = 'Add the couple’s names in English.'; return; }
    try { B.invite = await api.saveInvite(i.id, { slug: $('#d-slug').value.trim(), tier: $('#d-tier').value, content }); dirty = false; toast('Saved'); render(); }
    catch (err) { $('#d-msg').textContent = /duplicate|unique|taken/i.test(err.message) ? 'That link name is taken.' : err.message; }
  };
}

function events() {
  let list = B.events.map(e => ({ ...e }));
  const draw = () => {
    $('#tab').innerHTML = `<div style="display:grid;gap:12px">${list.map((e, k) => `<div class="ev-card" style="--c:${esc(e.color)}" data-k="${k}">
      <div class="spread"><b>${esc(tx(e.name) || 'New event')}</b><div class="row">
        <button type="button" class="btn small ghost" data-up="${k}" aria-label="Move up"${k ? '' : ' disabled'}>↑</button>
        <button type="button" class="btn small ghost" data-down="${k}" aria-label="Move down"${k < list.length - 1 ? '' : ' disabled'}>↓</button>
        <button type="button" class="btn small ghost" data-del="${k}" style="color:var(--bad)">Remove</button></div></div>
      <div class="i18n"><div class="h"></div>${L3.map(([, n]) => `<div class="h">${n}</div>`).join('')}
        ${i18nRow(`n${k}`, 'Name', e.name)}${i18nRow(`v${k}`, 'Venue', e.venue)}${i18nRow(`d${k}`, 'Dress code', e.dress)}</div>
      <div class="grid3">
        <label class="f"><span>Starts</span><input type="datetime-local" data-f="start_local" value="${esc(e.start_local)}"></label>
        <label class="f"><span>Ends</span><input type="datetime-local" data-f="end_local" value="${esc(e.end_local)}"></label>
        <label class="f"><span>Map address</span><input data-f="address" value="${esc(e.address)}"></label>
        <label class="f"><span>Colour</span><select data-f="color">${COLORS.map(c => `<option value="${c}"${e.color === c ? ' selected' : ''} style="background:${c};color:#fff">${c}</option>`).join('')}</select></label>
        <label class="checks" style="align-self:end"><label><input type="checkbox" data-f="private"${e.private ? ' checked' : ''}>Private (family only)</label></label>
      </div></div>`).join('')}
      <div class="row"><button class="btn" id="e-add">Add event</button><button class="btn primary" id="e-save">Save events</button><span class="muted" id="e-msg" role="status"></span></div>
      <p class="muted" style="font-size:14px;margin:0">Times are India time. Removing an event also removes it from every household and its RSVPs.</p></div>`;
    $('#tab').oninput = () => { dirty = true; };
    $$('[data-up]').forEach(b => b.onclick = () => { read(); const k = +b.dataset.up; [list[k - 1], list[k]] = [list[k], list[k - 1]]; draw(); });
    $$('[data-down]').forEach(b => b.onclick = () => { read(); const k = +b.dataset.down; [list[k + 1], list[k]] = [list[k], list[k + 1]]; draw(); });
    $$('[data-del]').forEach(b => b.onclick = () => { read(); list.splice(+b.dataset.del, 1); dirty = true; draw(); });
    $('#e-add').onclick = () => { read(); const d = B.invite.content.mainDate || new Date().toISOString().slice(0, 10); list.push({ name: { en: '' }, venue: { en: '' }, dress: { en: '' }, start_local: d + 'T18:00', end_local: d + 'T22:00', address: '', color: COLORS[list.length % COLORS.length], private: false }); draw(); };
    $('#e-save').onclick = async () => {
      read();
      const bad = list.find(e => !e.name.en || !e.start_local || !e.end_local);
      if (bad) { $('#e-msg').textContent = 'Every event needs an English name, a start and an end.'; return; }
      try {
        const rows = list.map(e => ({ ...(e.id ? { id: e.id } : {}), name: e.name, venue: e.venue, dress: e.dress, start_local: e.start_local.slice(0, 16), end_local: e.end_local.slice(0, 16), address: e.address, color: e.color, private: e.private }));
        await api.saveEvents(B.invite.id, rows); dirty = false; toast('Events saved'); B = await api.bundle(B.invite.id); render();
      } catch (err) { $('#e-msg').textContent = err.message; }
    };
  };
  const read = () => $$('.ev-card').forEach(card => {
    const k = +card.dataset.k, e = list[k];
    e.name = readI18n(card, `n${k}`); e.venue = readI18n(card, `v${k}`); e.dress = readI18n(card, `d${k}`);
    $$('[data-f]', card).forEach(inp => { e[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value; });
  });
  draw();
}

function ar() {
  const a = B.invite.assets || {};
  let cut = null;
  $('#tab').innerHTML = `<div class="grid2">
    <div class="card" style="display:grid;gap:12px"><h3>1. The couple</h3>
      <p class="muted" style="margin:0">Used for any ceremony without its own scene (see Event scenes). Upload a photo of the couple with the background removed (a transparent PNG). It goes on the welcome board in the AR scene. If it’s head-to-toe, they can also stand life-size beside the board.</p>
      <div class="cut" id="cut-prev">${a.couple ? '<img alt="Current cut-out" id="cut-img">' : '<span class="muted">No photo yet. The sample illustration is used.</span>'}</div>
      <input type="file" id="cut-file" accept="image/png,image/webp">
      <label class="checks"><label><input type="checkbox" id="cut-full"${a.coupleFull ? ' checked' : ''}>Head-to-toe photo: also stand them life-size beside the board</label></label>
      <h3>2. Welcome board language</h3>
      <select id="sign-lang">${L3.map(([k, v]) => `<option value="${k}"${(B.invite.content.defaultLang || 'en') === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
      <button class="btn primary" id="build">Build AR scene</button><p class="muted" id="b-msg" role="status" style="margin:0"></p></div>
    <div class="card" style="display:grid;gap:10px"><h3>Preview</h3>
      <div id="mv-slot">${a.scene ? '' : '<p class="muted">Build the scene to preview it here. Guests see exactly this in AR and in the 3D venue.</p>'}</div>
      <p class="muted" style="font-size:14px;margin:0">Check it on a phone too: open the preview link, scroll to “See us in your room”.</p></div></div>`;
  if (a.couple) api.resolveAsset(a.couple).then(u => { if ($('#cut-img')) $('#cut-img').src = u; });
  if (a.scene) showModel(a.scene);
  $('#cut-file').onchange = e => {
    cut = e.target.files[0]; if (!cut) return;
    if (cut.size > 8e6) { toast('That file is over 8 MB. Please use a smaller image.'); cut = null; return; }
    $('#cut-prev').innerHTML = `<img alt="New cut-out" src="${URL.createObjectURL(cut)}">`;
  };
  $('#build').onclick = async () => {
    const btn = $('#build'), msg = $('#b-msg'); btn.disabled = true;
    try {
      const assets = { ...B.invite.assets };
      assets.coupleFull = $('#cut-full').checked;
      if (cut) { msg.textContent = 'Uploading the photo…'; const u = await api.uploadAsset(B.invite.id, 'couple.png', cut); assets.couple = u; assets.hero = u; }
      B.invite = await api.saveInvite(B.invite.id, { assets });
      await rebuildScene($('#sign-lang').value, t => { msg.textContent = t; });
      msg.textContent = 'Done. The new scene is live on this invitation.';
      showModel(B.invite.assets.scene);
    } catch (err) { console.error(err); msg.textContent = 'Could not build: ' + err.message; }
    finally { btn.disabled = false; }
  };
}
// Builds the AR scene from the saved photo / greeting and uploads it. With a greeting video the
// couple appears on an arch-shaped screen (the video plays there in Android AR); otherwise as a standee.
async function rebuildScene(lang = B.invite.content.defaultLang || 'en', say = () => {}) {
  say('Building the scene…');
  const a = B.invite.assets || {};
  const { buildScene, signLines } = await import('./scene-builder.js');
  const couple = a.couple && a.coupleFull ? await api.resolveAsset(a.couple) : null;
  const pic = a.greeting?.poster || a.hero || a.couple;
  const portal = pic ? await api.resolveAsset(pic) : null;
  const { glb } = await buildScene({ couple, portal, sign: signLines(B.invite.content, lang, d => fmtDay(d, { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[lang])) });
  const blob = await glb();
  say(`Uploading the scene (${(blob.size / 1e6).toFixed(1)} MB)…`);
  const scene = await api.uploadAsset(B.invite.id, 'scene.glb', blob);
  B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, scene } });
}

// ------------------------------------------------------------ per-event scenes
// assets.eventScenes[eventId] = { backdrop, pano, poster, bride, groom, height, people: [...], scene }
const SCENE_FILES = [
  ['backdrop', 'Décor photo', 'Front-facing photo of the stage or décor, landscape (4:3). The bottom fifth (the floor) is cropped off.', 'image/jpeg,image/webp,image/png', 12e6],
  ['pano', '360° photo', 'A 2:1 panorama of the venue. Guests get a pin for this ceremony in the middle of it.', 'image/jpeg,image/webp,image/png', 30e6],
  ['bride', 'Bride, head to toe', 'Transparent PNG in this event’s outfit.', 'image/png,image/webp', 8e6],
  ['groom', 'Groom, head to toe', 'Transparent PNG in this event’s outfit.', 'image/png,image/webp', 8e6],
  ['poster', 'Board photo (optional)', 'Shown on the welcome board. Without one, the greeting poster is used.', 'image/jpeg,image/webp,image/png', 8e6]
];
function scenes() {
  const all = structuredClone(B.invite.assets?.eventScenes || {});
  if (!B.events.length) { $('#tab').innerHTML = '<p class="muted">Add the events first.</p>'; return; }
  $('#tab').innerHTML = `<p class="muted" style="margin:0 0 12px">Give each ceremony its own AR scene and 360° view: the décor behind the couple, the venue in 360°, and the outfits they wear for it. Events without a scene use the default AR scene.</p>
    <div style="display:grid;gap:14px">${B.events.map(e => {
      const sc = all[e.id] || {};
      return `<div class="ev-card" style="--c:${esc(e.color)}" data-sc="${esc(e.id)}">
        <div class="spread"><b>${esc(tx(e.name))}</b><span class="chip ${sc.scene ? 'live' : ''}">${sc.scene ? 'AR scene built' : 'No scene yet'}</span></div>
        <div class="grid3">${SCENE_FILES.map(([k, label, help, accept]) => `<label class="f"><span>${label}${sc[k] ? ' ✓' : ''}</span>
          <input type="file" data-k="${k}" accept="${accept}"><small class="muted">${help}</small></label>`).join('')}
          <label class="f"><span>Their height (metres)</span><input type="number" data-h step="0.01" min="1.2" max="2.1" value="${esc(sc.height || 1.7)}"><small class="muted">Both stand at this height, life-size.</small></label></div>
        <div class="row"><button class="btn primary" data-build>Save and build AR scene</button>${sc.scene ? '<button class="btn small" data-view>Preview</button><button class="btn small ghost" data-clear style="color:var(--bad)">Remove scene</button>' : ''}<span class="muted" data-msg role="status"></span></div>
        <div data-slot></div></div>`;
    }).join('')}</div>`;
  $$('[data-sc]').forEach(card => {
    const id = card.dataset.sc, ev = B.events.find(e => e.id === id), say = t => { $('[data-msg]', card).textContent = t; };
    $('[data-view]', card)?.addEventListener('click', () => showModel(all[id].scene, $('[data-slot]', card)));
    $('[data-clear]', card)?.addEventListener('click', async () => {
      if (!confirm('Remove this ceremony’s AR scene and 360° view?')) return;
      delete all[id]; B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, eventScenes: all } }); scenes();
    });
    $('[data-build]', card).onclick = async () => {
      const btn = $('[data-build]', card); btn.disabled = true;
      try {
        const sc = { ...(all[id] || {}) };
        for (const [k, label, , , max] of SCENE_FILES) {
          const f = $(`[data-k="${k}"]`, card).files[0]; if (!f) continue;
          if (f.size > max) throw new Error(`${label} is over ${max / 1e6} MB.`);
          say(`Uploading ${label.toLowerCase()}…`);
          sc[k] = await api.uploadAsset(B.invite.id, `${id.slice(0, 8)}-${k}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`, f);
        }
        sc.height = Math.min(2.1, Math.max(1.2, +$('[data-h]', card).value || 1.7));
        sc.people = [['bride', 'Bride'], ['groom', 'Groom']].filter(([k]) => sc[k]).map(([k, name]) => ({ img: sc[k], height: sc.height, name }));
        if (!sc.backdrop && !sc.people.length) throw new Error('Add at least a décor photo or a cut-out.');
        say('Building the scene…');
        const { buildScene, signLines } = await import('./scene-builder.js');
        const lang = B.invite.content.defaultLang || 'en';
        const people = await Promise.all(sc.people.map(async p => ({ ...p, img: await api.resolveAsset(p.img) })));
        const pic = sc.poster || B.invite.assets?.greeting?.poster || B.invite.assets?.hero;
        const { glb } = await buildScene({ people, backdrop: sc.backdrop ? await api.resolveAsset(sc.backdrop) : null, portal: pic ? await api.resolveAsset(pic) : null,
          sign: signLines(B.invite.content, lang, d => fmtDay(d, { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[lang]), ev) });
        const blob = await glb();
        say(`Uploading the scene (${(blob.size / 1e6).toFixed(1)} MB)…`);
        sc.scene = await api.uploadAsset(B.invite.id, `${id.slice(0, 8)}-scene.glb`, blob);
        all[id] = sc;
        B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, eventScenes: all } });
        toast('Scene saved'); scenes();
      } catch (err) { console.error(err); say('Could not build: ' + err.message); btn.disabled = false; }
    };
  });
}

// ------------------------------------------------------------ greeting video + 360° venue
function media() {
  const a = B.invite.assets || {};
  const panos = structuredClone(a.panos || []);
  $('#tab').innerHTML = `<div class="grid2">
    <div class="card" style="display:grid;gap:12px;align-content:start"><h3>Greeting video</h3>
      <p class="muted" style="margin:0">15–30 seconds of the couple speaking to the camera: “Namaste! We’d love you to be with us…”. Film upright on a phone held still on a tripod, head to toe. For the life-size visit, stand in front of an evenly lit green cloth. Under 50 MB.</p>
      <div id="g-prev">${a.greeting ? '<video controls playsinline style="width:100%;max-height:360px;border-radius:12px;background:#000"></video>' : '<p class="muted">No greeting yet.</p>'}</div>
      <input type="file" id="g-file" accept="video/mp4,video/webm,video/quicktime">
      <label class="checks"><label><input type="checkbox" id="g-keyed"${a.greeting?.keyed ? ' checked' : ''}>Filmed against a green screen: guests see the couple life-size in their room and in each venue, speaking</label></label>
      <div class="row"><button class="btn primary" id="g-save" disabled>Upload greeting</button>${a.greeting ? '<button class="btn ghost" id="g-del" style="color:var(--bad)">Remove</button>' : ''}</div>
      <p class="muted" id="g-msg" role="status" style="margin:0">Guests get it as an incoming call when they open the invite. On Android it plays inside the arch in their room; on iPhone it plays just before the AR scene.</p></div>
    <div class="card" style="display:grid;gap:12px;align-content:start"><h3>360° venue photos</h3>
      <p class="muted" style="margin:0">Upload a 360° photo (2:1 panorama, JPG) from a 360° camera or a phone panorama app. Then add a pin for each ceremony by choosing it and tapping the photo.</p>
      <div class="grid2"><input type="file" id="p-file" accept="image/jpeg,image/webp,image/png"><input id="p-name" placeholder="Name, e.g. Main lawn"></div>
      <button class="btn" id="p-add" disabled>Add 360° photo</button><p class="muted" id="p-msg" role="status" style="margin:0"></p>
      <div id="p-list"></div></div></div>
    <div class="card" id="p-edit" style="margin-top:14px" hidden></div>`;

  if (a.greeting) api.resolveAsset(a.greeting.url).then(u => { const v = $('#g-prev video'); if (v) v.src = u; });
  let gfile = null;
  $('#g-file').onchange = e => {
    gfile = e.target.files[0]; if (!gfile) return;
    if (gfile.size > 50e6) { toast('That video is over 50 MB. Trim it or export at 1080p.'); gfile = null; return; }
    $('#g-prev').innerHTML = `<video controls playsinline style="width:100%;max-height:360px;border-radius:12px;background:#000" src="${URL.createObjectURL(gfile)}"></video>`;
    $('#g-save').disabled = false;
  };
  $('#g-save').onclick = async () => {
    const say = t => { $('#g-msg').textContent = t; }; $('#g-save').disabled = true;
    try {
      say('Taking a poster frame…');
      const poster = await posterFrame($('#g-prev video'));
      say('Uploading the video…');
      const ext = (gfile.name.split('.').pop() || 'mp4').toLowerCase();
      const url = await api.uploadAsset(B.invite.id, 'greeting.' + ext, gfile);
      const purl = await api.uploadAsset(B.invite.id, 'greeting-poster.jpg', poster);
      B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, greeting: { url, poster: purl, keyed: $('#g-keyed').checked } } });
      await rebuildScene(undefined, say);
      say('Done. The greeting is live, and the AR scene now has the video screen.'); toast('Greeting saved');
    } catch (err) { console.error(err); say('Could not upload: ' + err.message); $('#g-save').disabled = false; }
  };
  $('#g-keyed').onchange = async e => {
    if (!B.invite.assets?.greeting) return;
    B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, greeting: { ...B.invite.assets.greeting, keyed: e.target.checked } } }); toast('Saved');
  };
  if ($('#g-del')) $('#g-del').onclick = async () => {
    if (!confirm('Remove the greeting video?')) return;
    const assets = { ...B.invite.assets }; delete assets.greeting;
    B.invite = await api.saveInvite(B.invite.id, { assets });
    await rebuildScene(undefined, t => { $('#g-msg').textContent = t; }); media();
  };

  // 360° photos
  let pfile = null;
  $('#p-file').onchange = e => { pfile = e.target.files[0]; $('#p-add').disabled = !pfile; };
  $('#p-add').onclick = async () => {
    const say = t => { $('#p-msg').textContent = t; };
    if (pfile.size > 30e6) { say('Please use a photo under 30 MB.'); return; }
    const img = await createImageBitmap(pfile).catch(() => null);
    if (!img) { say('That file isn’t an image this browser can read.'); return; }
    if (Math.abs(img.width / img.height - 2) > 0.15) say(`This photo is ${img.width}×${img.height}. 360° photos are twice as wide as they are tall, so it may look stretched.`);
    $('#p-add').disabled = true;
    try {
      const url = await api.uploadAsset(B.invite.id, 'venue-360.' + (pfile.type.split('/')[1] || 'jpg'), pfile);
      panos.push({ url, name: { en: $('#p-name').value.trim() || `View ${panos.length + 1}` }, hotspots: [] });
      await savePanos(); say('Added. Now place the ceremony pins below.'); drawList(); editPano(panos.length - 1);
    } catch (err) { say('Could not upload: ' + err.message); }
    finally { $('#p-add').disabled = false; }
  };
  const savePanos = async () => { B.invite = await api.saveInvite(B.invite.id, { assets: { ...B.invite.assets, panos } }); };
  const evName = id => tx(B.events.find(e => e.id === id)?.name || '').split(' · ')[0] || 'Removed event';
  function drawList() {
    $('#p-list').innerHTML = panos.map((p, k) => `<div class="spread" style="border-top:1px solid var(--line);padding:8px 0"><div><b>${esc(tx(p.name))}</b><div class="muted" style="font-size:13px">${p.hotspots.length} pins${p.hotspots.length ? ': ' + p.hotspots.map(h => esc(evName(h.event))).join(', ') : ''}</div></div>
      <div class="row"><button class="btn small" data-pe="${k}">Edit pins</button><button class="btn small ghost" data-pd="${k}" style="color:var(--bad)">Delete</button></div></div>`).join('') || '<p class="muted">No 360° photos yet.</p>';
    $$('[data-pe]').forEach(b => b.onclick = () => editPano(+b.dataset.pe));
    $$('[data-pd]').forEach(b => b.onclick = async () => { if (!confirm('Delete this 360° photo?')) return; panos.splice(+b.dataset.pd, 1); await savePanos(); $('#p-edit').hidden = true; drawList(); });
  }
  let viewer = null;
  async function editPano(k) {
    const p = panos[k], box = $('#p-edit'); box.hidden = false;
    viewer?.destroy();
    box.innerHTML = `<div class="spread"><h3>Pins on “${esc(tx(p.name))}”</h3><div class="row">
        <label class="f" style="min-width:220px"><span>Ceremony to place</span><select id="pe-ev">${B.events.map(e => `<option value="${esc(e.id)}">${esc(tx(e.name).split(' · ')[0])}</option>`).join('')}</select></label></div></div>
      <p class="muted" style="margin:6px 0 10px">Drag to look around. Tap the photo where this ceremony happens to drop its pin there. Tapping again for the same ceremony moves its pin.</p>
      <div id="pe-host" style="position:relative;height:460px;border-radius:14px;overflow:hidden;background:#14060a"></div>
      <div id="pe-pins" class="row" style="margin-top:10px"></div>`;
    const pinsList = () => {
      $('#pe-pins').innerHTML = p.hotspots.map((h, i) => `<span class="chip">${esc(evName(h.event))} <button class="btn ghost small" data-hx="${i}" aria-label="Remove pin" style="min-height:24px;padding:0 4px">×</button></span>`).join('') || '<span class="muted">No pins yet.</span>';
      $$('[data-hx]').forEach(b => b.onclick = async () => { p.hotspots.splice(+b.dataset.hx, 1); await savePanos(); viewer.refresh(); pinsList(); drawList(); });
    };
    pinsList();
    const { mountPano } = await import('./pano.js');
    viewer = await mountPano($('#pe-host'), {
      scenes: [{ ...p, url: await api.resolveAsset(p.url) }], edit: true, label: h => evName(h.event),
      onPick: async f => {
        const ev = $('#pe-ev').value;
        p.hotspots = p.hotspots.filter(h => h.event !== ev).concat({ event: ev, x: +f.x.toFixed(4), y: +f.y.toFixed(4) });
        viewer.setScenes([{ ...p, url: await api.resolveAsset(p.url) }], 0); await savePanos(); pinsList(); drawList(); toast('Pin placed');
      }
    });
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  drawList();
}

// First good frame of the greeting (about 1 s in), as a JPEG, for the AR screen and the incoming-call card
function posterFrame(video) {
  return new Promise((res, rej) => {
    const v = video; const go = () => {
      const c = document.createElement('canvas'); const k = Math.min(1, 1080 / Math.max(v.videoWidth, v.videoHeight));
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => b ? res(b) : rej(new Error('No frame')), 'image/jpeg', 0.85);
    };
    const seek = () => { v.currentTime = Math.min(1, (v.duration || 2) / 2); v.addEventListener('seeked', go, { once: true }); };
    if (v.readyState >= 1) seek(); else v.addEventListener('loadedmetadata', seek, { once: true });
    setTimeout(() => rej(new Error('This video format can’t be read in this browser. Try an MP4.')), 15000);
  });
}

async function showModel(url, slot = $('#mv-slot')) {
  await import('https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer-module.min.js');
  const src = await api.resolveAsset(url);
  slot.innerHTML = `<model-viewer src="${esc(src)}" camera-controls auto-rotate camera-orbit="0deg 80deg 7.4m" camera-target="0.2m 1.1m 0m" field-of-view="32deg" shadow-intensity="1" exposure="0.9" environment-image="neutral" ar ar-modes="webxr scene-viewer quick-look" ar-placement="floor"></model-viewer>`;
}

function people() {
  $('#tab').innerHTML = `<div class="card"><h3>Hosts and helpers</h3>
    <div class="tbl"><table><thead><tr><th>Email</th><th>Role</th><th>Sees</th><th></th></tr></thead><tbody>
    ${B.members.map(m => `<tr><td>${esc(m.email)}</td><td>${esc(m.role)}</td><td>${m.side ? esc(m.side) + ' side' : 'Everyone'}</td><td><button class="btn small ghost" data-rm="${esc(m.email)}">Remove</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Nobody yet. Add the couple or the parent who booked as host.</td></tr>'}
    </tbody></table></div>
    <form id="p-form" class="grid3" style="margin-top:14px;align-items:end">
      <label class="f"><span>Email</span><input id="p-email" type="email" required></label>
      <label class="f"><span>Role</span><select id="p-role"><option value="host">Host</option><option value="cohost">Co-host</option><option value="helper">Helper</option></select></label>
      <label class="f"><span>Can see</span><select id="p-side"><option value="">Everyone</option><option value="bride">Bride's side only</option><option value="groom">Groom's side only</option></select></label>
      <button class="btn primary">Add</button></form>
    <p class="muted" style="font-size:14px">Hosts sign in at <a href="dashboard.html">the dashboard</a> with this email to add guests, send invites and see RSVPs.</p></div>`;
  $('#p-form').onsubmit = async e => {
    e.preventDefault();
    try { await api.addMember({ invite_id: B.invite.id, email: $('#p-email').value.trim(), role: $('#p-role').value, side: $('#p-side').value || null }); B = await api.bundle(B.invite.id); render(); toast('Added'); }
    catch (err) { toast(/duplicate|unique/i.test(err.message) ? 'Already added' : err.message); }
  };
  $$('[data-rm]').forEach(b => b.onclick = async () => { await api.removeMember(B.invite.id, b.dataset.rm); B = await api.bundle(B.invite.id); render(); });
}

function publish() {
  const i = B.invite, at = PIPE.indexOf(i.status);
  const checks = [
    ['Couple names in English', !!i.content.hosts?.en], ['Wedding date', !!i.content.mainDate], ['At least one event', B.events.length > 0],
    ['AR scene built', !!i.assets?.scene], ['A host is assigned', B.members.some(m => m.role === 'host')], ['Households added (host can do this)', B.households.length > 0]
  ];
  $('#tab').innerHTML = `<div class="grid2"><div class="card" style="display:grid;gap:12px"><h3>Status</h3>
      <div class="steps">${PIPE.map((s, k) => `<button class="btn small${s === i.status ? ' primary' : ''}" data-st="${s}">${k + 1}. ${s}</button>`).join('')}</div>
      <p class="muted" style="margin:0">Guests can open the invitation only when it is <b>live</b>. Before that, only you and the people on the People tab can preview it (signed in).</p>
      ${at < 3 ? '<button class="btn mari" id="go-live">Make it live</button>' : ''}</div>
    <div class="card"><h3>Ready to go live?</h3><ul style="padding-left:18px;margin:8px 0 0">${checks.map(([t, okk]) => `<li style="color:${okk ? 'var(--ok)' : 'var(--bad)'}">${okk ? '✓' : '✗'} <span style="color:var(--ink)">${t}</span></li>`).join('')}</ul></div>
    <div class="card" style="grid-column:1/-1"><h3>Links</h3>
      <p><b>Client preview:</b> <a target="_blank" rel="noopener" href="${esc(inviteUrl(i.slug, '', '&preview=1'))}">${esc(inviteUrl(i.slug, '', '&preview=1'))}</a> <button class="btn small" id="cp">Copy</button></p>
      <p class="muted" style="margin:0">Each household gets its own private link from the <a href="dashboard.html?invite=${esc(i.id)}">dashboard</a>.</p></div></div>`;
  $$('[data-st]').forEach(b => b.onclick = async () => { B.invite = await api.saveInvite(i.id, { status: b.dataset.st }); toast('Status: ' + b.dataset.st); render(); });
  if ($('#go-live')) $('#go-live').onclick = async () => {
    const missing = checks.slice(0, 4).filter(c => !c[1]).map(c => c[0]);
    if (missing.length && !confirm('Still missing: ' + missing.join(', ') + '. Make it live anyway?')) return;
    B.invite = await api.saveInvite(i.id, { status: 'live' }); toast('Live'); render();
  };
  $('#cp').onclick = () => copy(inviteUrl(i.slug, '', '&preview=1'));
}

start().catch(e => { console.error(e); main().innerHTML = `<div class="wrap"><h1>Something went wrong</h1><p class="muted">${esc(e.message)}</p></div>`; });
