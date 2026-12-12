// Producer studio: briefs inbox, invitation editor (3 languages), events, couple cut-out → AR scene, people, publishing.
import { api, LIVE, resetDemo } from './lib/api.js';
import { $, $$, esc, tx, toast, fmtDay, inviteUrl, copy, shell } from './lib/ui.js';

const L3 = [['en', 'English'], ['te', 'Telugu'], ['hi', 'Hindi']];
const PIPE = ['production', 'review', 'approved', 'live', 'archived'];
const TIERS = { signature: 'Signature', signature_plus: 'Signature Plus', venue: 'Venue', bespoke: 'Bespoke' };
const COLORS = ['#f2b705', '#3f8f3a', '#c2185b', '#b3121f', '#7a1530', '#1f5fa8', '#6a3fa0'];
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
    <div class="tabs" role="tablist">${[['details', 'Details'], ['events', 'Events'], ['ar', 'Couple & AR'], ['people', 'People'], ['publish', 'Publish']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div id="tab"></div></div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { if (dirty && !confirm('Leave without saving?')) return; dirty = false; tab = b.dataset.tab; render(); });
  ({ details, events, ar, people, publish })[tab]();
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
      <p class="muted" style="margin:0">Upload one full-length photo of the couple standing together, facing the camera, with the background removed (a transparent PNG). About 1000 × 1600 px works well.</p>
      <div class="cut" id="cut-prev">${a.couple ? '<img alt="Current cut-out" id="cut-img">' : '<span class="muted">No photo yet. The sample illustration is used.</span>'}</div>
      <input type="file" id="cut-file" accept="image/png,image/webp">
      <h3>2. Sign language</h3>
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
      msg.textContent = 'Building the scene…';
      const { buildScene, signLines } = await import('./lib/scene-builder.js');
      let coupleSrc = cut;
      if (!coupleSrc && a.couple) coupleSrc = await api.resolveAsset(a.couple);
      const lang = $('#sign-lang').value;
      const { glb } = await buildScene({ couple: coupleSrc, sign: signLines(B.invite.content, lang, d => fmtDay(d, { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }[lang])) });
      const blob = await glb();
      msg.textContent = `Uploading (${(blob.size / 1e6).toFixed(1)} MB)…`;
      const assets = { ...a };
      if (cut) { const u = await api.uploadAsset(B.invite.id, 'couple.png', cut); assets.couple = u; assets.hero = u; }
      assets.scene = await api.uploadAsset(B.invite.id, 'scene.glb', blob);
      B.invite = await api.saveInvite(B.invite.id, { assets });
      msg.textContent = 'Done. The new scene is live on this invitation.';
      showModel(assets.scene);
    } catch (err) { console.error(err); msg.textContent = 'Could not build: ' + err.message; }
    finally { btn.disabled = false; }
  };
}
async function showModel(url) {
  await import('https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer-module.min.js');
  const src = await api.resolveAsset(url);
  $('#mv-slot').innerHTML = `<model-viewer src="${esc(src)}" camera-controls auto-rotate camera-orbit="20deg 78deg 5.2m" camera-target="0.3m 1.2m 0.2m" field-of-view="32deg" shadow-intensity="1" exposure="0.9" environment-image="neutral" ar ar-modes="webxr scene-viewer quick-look" ar-placement="floor"></model-viewer>`;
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
