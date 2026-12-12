// Host dashboard: guest households, per-event access, WhatsApp share kit, RSVP summary, team.
import { api } from './api.js';
import { $, $$, esc, tx, toast, fmtDay, fmtTime, inviteUrl, copy, download, csvCell, parseCsv, shell } from './ui.js';

const LANGS = { en: 'English', te: 'Telugu', hi: 'Hindi' };
const SIDES = ['bride', 'groom', 'both'];
const sideLabel = s => ({ bride: "Bride's side", groom: "Groom's side", both: 'Both families' }[s] || s);
const MSG = {
  en: (n, hosts, link) => `Namaste ${n}! With great joy, ${hosts} invite you to their wedding. Here is your personal invitation, with the venue in 3D and a surprise you can see in your own home:\n${link}\nPlease RSVP from the same link. (This link is just for your family.)`,
  te: (n, hosts, link) => `నమస్కారం ${n}! ${hosts} వివాహానికి మిమ్మల్ని సాదరంగా ఆహ్వానిస్తున్నాము. మీ ప్రత్యేక ఆహ్వానం ఇదిగో — వేదికను 3Dలో చూడండి, మీ ఇంట్లోనే ఒక ఆశ్చర్యం కూడా:\n${link}\nఇదే లింక్‌లో హాజరు తెలపండి. (ఈ లింక్ మీ కుటుంబం కోసమే.)`,
  hi: (n, hosts, link) => `नमस्ते ${n}! ${hosts} अपने विवाह में आपको सादर आमंत्रित करते हैं। यह आपका निजी निमंत्रण है — वेन्यू 3D में देखें और अपने घर में एक सरप्राइज़ भी:\n${link}\nकृपया इसी लिंक से जवाब दें। (यह लिंक सिर्फ़ आपके परिवार के लिए है।)`
};

let user, B, role, side, tab = 'guests', filter = { q: '', side: '', status: '' };

const main = () => $('main');

async function start() {
  user = await shell({ title: 'Host dashboard', page: 'dash' });
  const invites = await api.myInvites(user.email);
  const want = new URLSearchParams(location.search).get('invite');
  const pick = invites.find(i => i.id === want) || (invites.length === 1 ? invites[0] : null);
  if (pick) return open(pick.id);
  main().innerHTML = `<div class="wrap"><h1>Your invitations</h1>
    ${invites.length ? '' : `<p class="muted">No invitations are linked to ${esc(user.email)} yet. Ask your AstraWeave producer to add this email as the host.</p>`}
    <div class="grid2" style="margin-top:16px">${invites.map(i => `<a class="card" style="text-decoration:none" href="?invite=${esc(i.id)}">
      <h2>${esc(tx(i.content.hosts) || i.slug)}</h2><p class="muted">${esc(fmtDay(i.content.mainDate))} · ${esc(i.my?.role || 'producer')}</p><span class="chip ${esc(i.status)}">${esc(i.status)}</span></a>`).join('')}</div></div>`;
}

async function open(id) {
  B = await api.bundle(id);
  const me = B.members.find(m => m.email === user.email);
  role = me?.role || 'host'; side = me?.side || null;
  history.replaceState(null, '', `?invite=${id}`);
  render();
}
const reload = async () => { B = await api.bundle(B.invite.id); render(); };

// ------------------------------------------------------------ numbers
function stats() {
  const per = B.events.map(e => {
    const invited = B.households.filter(h => h.events.includes(e.id) && !h.revoked);
    const rs = B.rsvps.filter(r => r.event_id === e.id && invited.some(h => h.id === r.household_id));
    return { e, invited: invited.length, seats: invited.reduce((t, h) => t + h.allowed, 0),
      yes: rs.filter(r => r.status === 'yes').length, guests: rs.reduce((t, r) => t + (r.status === 'yes' ? r.attending : 0), 0),
      no: rs.filter(r => r.status === 'no').length, maybe: rs.filter(r => r.status === 'maybe').length, pending: invited.length - rs.length };
  });
  const answered = new Set(B.meta.map(m => m.household_id));
  const live = B.households.filter(h => !h.revoked);
  return { per, households: live.length, sent: live.filter(h => h.sent_at).length, answered: live.filter(h => answered.has(h.id)).length,
    diets: B.meta.reduce((o, m) => { if (m.diet) o[m.diet] = (o[m.diet] || 0) + 1; return o; }, {}),
    wa: B.meta.filter(m => m.wa_opt_in).length };
}
const statusOf = h => B.meta.some(m => m.household_id === h.id) ? 'replied' : h.sent_at ? 'sent' : 'not sent';

// ------------------------------------------------------------ render
function render() {
  const c = B.invite.content, s = stats();
  main().innerHTML = `<div class="wrap">
    <div class="spread"><div><h1>${esc(tx(c.hosts))}</h1><p class="muted" style="margin:4px 0 0">${esc(fmtDay(c.mainDate))} · ${esc(tx(c.city))} · you are ${esc(role)}${side ? ' (' + esc(sideLabel(side)) + ')' : ''}</p></div>
      <div class="row"><span class="chip ${esc(B.invite.status)}">${esc(B.invite.status)}</span><a class="btn small" target="_blank" rel="noopener" href="${esc(inviteUrl(B.invite.slug, '', '&preview=1'))}">Preview invite</a></div></div>
    <div class="grid3" style="margin-top:18px">
      ${[['Households', s.households], ['Invites sent', s.sent], ['Replied', s.answered], ['WhatsApp opt-ins', s.wa]].map(([k, v]) => `<div class="card"><div class="big">${v}</div><div class="muted">${k}</div></div>`).join('')}
    </div>
    <div class="tabs" role="tablist">${[['guests', 'Guests'], ['rsvps', 'RSVPs'], ['team', 'Team']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
    <div id="tab"></div></div>`;
  $$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  ({ guests, rsvps, team })[tab]();
}

function guests() {
  const q = filter.q.toLowerCase();
  const list = B.households.filter(h => (!q || h.name.toLowerCase().includes(q)) && (!filter.side || h.side === filter.side) && (!filter.status || statusOf(h) === filter.status));
  $('#tab').innerHTML = `
    <div class="spread" style="margin-bottom:12px">
      <div class="row" style="flex:1">
        <input id="q" placeholder="Search households" value="${esc(filter.q)}" style="max-width:260px">
        <select id="fs" style="max-width:170px"><option value="">All sides</option>${SIDES.map(x => `<option value="${x}"${filter.side === x ? ' selected' : ''}>${sideLabel(x)}</option>`).join('')}</select>
        <select id="fst" style="max-width:150px"><option value="">Any status</option>${['not sent', 'sent', 'replied'].map(x => `<option${filter.status === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
      </div>
      <div class="row"><button class="btn small" id="imp">Import CSV</button><button class="btn small" id="exp">Export CSV</button><button class="btn small primary" id="add">Add household</button></div>
    </div>
    ${list.length ? `<div class="tbl card" style="padding:4px 12px"><table><thead><tr><th>Household</th><th class="hide-sm">Side</th><th class="num">Max</th><th class="hide-sm">Events</th><th>Status</th><th>Send</th></tr></thead><tbody>
    ${list.map(h => `<tr${h.revoked ? ' style="opacity:.5"' : ''}>
      <td><button class="btn ghost small" data-edit="${esc(h.id)}" style="padding:0;min-height:32px;text-align:left;white-space:normal">${esc(h.name)}</button><div class="muted" style="font-size:13px">${esc(LANGS[h.lang])}${h.phone ? ' · ' + esc(h.phone) : ''}</div></td>
      <td class="hide-sm">${esc(sideLabel(h.side))}</td><td class="num">${h.allowed}</td>
      <td class="hide-sm" style="font-size:13px">${h.events.length === B.events.length ? 'All' : B.events.filter(e => h.events.includes(e.id)).map(e => esc(tx(e.name).split(' · ')[0])).join(', ') || '<span style="color:var(--bad)">None</span>'}</td>
      <td><span class="chip">${h.revoked ? 'revoked' : statusOf(h)}</span></td>
      <td><div class="row" style="gap:4px;flex-wrap:nowrap">${h.revoked ? '' : `<button class="btn small mari" data-wa="${esc(h.id)}" title="Send on WhatsApp">WhatsApp</button><button class="btn small" data-copy="${esc(h.id)}">Copy link</button>`}</div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="card"><p>No households yet. Add one, or import a spreadsheet with columns <b>name, side, max guests, language, phone, events</b>.</p></div>`}
    <p class="muted" style="font-size:14px">WhatsApp opens on your phone with the message and that family’s private link filled in. It counts as sent once you tap it; WhatsApp doesn’t tell us if it was delivered.</p>`;
  $('#q').oninput = e => { filter.q = e.target.value; const p = e.target.selectionStart; guests(); $('#q').focus(); $('#q').setSelectionRange(p, p); };
  $('#fs').onchange = e => { filter.side = e.target.value; guests(); };
  $('#fst').onchange = e => { filter.status = e.target.value; guests(); };
  $('#add').onclick = () => editHousehold(null);
  $('#imp').onclick = importDialog;
  $('#exp').onclick = exportGuests;
  $$('[data-edit]').forEach(b => b.onclick = () => editHousehold(B.households.find(h => h.id === b.dataset.edit)));
  $$('[data-copy]').forEach(b => b.onclick = () => { const h = B.households.find(x => x.id === b.dataset.copy); copy(inviteUrl(B.invite.slug, h.token)); });
  $$('[data-wa]').forEach(b => b.onclick = () => sendWa(B.households.find(h => h.id === b.dataset.wa)));
}

async function sendWa(h) {
  const msg = (MSG[h.lang] || MSG.en)(h.name, tx(B.invite.content.hosts, h.lang), inviteUrl(B.invite.slug, h.token));
  const phone = (h.phone || '').replace(/\D/g, '');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  if (!h.sent_at) { await api.patchHousehold(h.id, { sent_at: new Date().toISOString() }); await reload(); }
}

function editHousehold(h) {
  const d = $('#hh-dlg'), isNew = !h;
  h = h || { invite_id: B.invite.id, name: '', side: side || 'bride', allowed: 2, lang: B.invite.content.defaultLang || 'en', phone: '', events: B.events.filter(e => !e.private).map(e => e.id) };
  d.innerHTML = `<form method="dialog" id="hh-form">
    <h2>${isNew ? 'Add household' : 'Edit household'}</h2>
    <label class="f"><span>Name on the invite</span><input id="h-name" required maxlength="120" value="${esc(h.name)}" placeholder="Sharma family"></label>
    <div class="grid3">
      <label class="f"><span>Side</span><select id="h-side"${side ? ' disabled' : ''}>${SIDES.map(x => `<option value="${x}"${h.side === x ? ' selected' : ''}>${sideLabel(x)}</option>`).join('')}</select></label>
      <label class="f"><span>Max guests</span><input id="h-allowed" type="number" min="1" max="50" value="${h.allowed}"></label>
      <label class="f"><span>Language</span><select id="h-lang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${h.lang === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    </div>
    <label class="f"><span>WhatsApp number (optional)</span><input id="h-phone" type="tel" inputmode="tel" value="${esc(h.phone)}" placeholder="+91 98xxx xxxxx"></label>
    <fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;margin-bottom:6px">Invited to</legend><div class="checks">
      ${B.events.map(e => `<label><input type="checkbox" value="${esc(e.id)}"${h.events.includes(e.id) ? ' checked' : ''}>${esc(tx(e.name).split(' · ')[0])}${e.private ? ' (private)' : ''}</label>`).join('')}</div></fieldset>
    <p id="h-err" style="color:var(--bad);margin:0" role="alert"></p>
    <div class="spread">
      <div class="row">${isNew ? '' : `<button type="button" class="btn small ghost" id="h-revoke">${h.revoked ? 'Restore link' : 'Revoke link'}</button><button type="button" class="btn small ghost" id="h-new">New link</button><button type="button" class="btn small ghost" id="h-del" style="color:var(--bad)">Delete</button>`}</div>
      <div class="row"><button type="button" class="btn" id="h-cancel">Cancel</button><button class="btn primary">Save</button></div>
    </div></form>`;
  d.showModal();
  $('#h-cancel').onclick = () => d.close();
  $('#hh-form').onsubmit = async e => {
    e.preventDefault();
    const row = { ...h, name: $('#h-name').value.trim(), side: $('#h-side').value, allowed: Math.max(1, Math.min(50, +$('#h-allowed').value || 1)), lang: $('#h-lang').value, phone: $('#h-phone').value.trim(),
      events: $$('#hh-form .checks input:checked').map(i => i.value) };
    if (!row.name) { $('#h-err').textContent = 'Add a name.'; return; }
    if (!row.events.length) { $('#h-err').textContent = 'Pick at least one event.'; return; }
    try { await api.saveHousehold(row); d.close(); toast(isNew ? 'Household added' : 'Saved'); await reload(); }
    catch (err) { $('#h-err').textContent = err.message; }
  };
  if (!isNew) {
    $('#h-del').onclick = async () => { if (!confirm(`Delete ${h.name} and their RSVP?`)) return; await api.deleteHousehold(h.id); d.close(); await reload(); };
    $('#h-revoke').onclick = async () => { await api.patchHousehold(h.id, { revoked: !h.revoked }); d.close(); toast(h.revoked ? 'Link restored' : 'Link revoked'); await reload(); };
    $('#h-new').onclick = async () => {
      if (!confirm('Make a new link? The old one stops working.')) return;
      const t = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
      await api.patchHousehold(h.id, { token: t, sent_at: null }); d.close(); toast('New link made. Send it again.'); await reload();
    };
  }
}

function importDialog() {
  const d = $('#imp-dlg');
  d.innerHTML = `<form method="dialog" id="imp-form"><h2>Import households</h2>
    <p class="muted" style="margin:0">A CSV with a header row: <b>name, side, max guests, language, phone, events</b>. Side is bride, groom or both. Language is en, te or hi. Events is <i>all</i>, or event names separated by semicolons, for example <i>Pelli; Reception</i>.</p>
    <input type="file" id="imp-file" accept=".csv,text/csv">
    <div id="imp-prev" class="muted"></div>
    <div class="spread"><button type="button" class="btn small ghost" id="imp-sample">Download a sample</button><div class="row"><button type="button" class="btn" id="imp-cancel">Cancel</button><button class="btn primary" id="imp-go" disabled>Import</button></div></div></form>`;
  d.showModal();
  let rows = [];
  $('#imp-cancel').onclick = () => d.close();
  $('#imp-sample').onclick = () => download('households-sample.csv', 'name,side,max guests,language,phone,events\nSharma family,bride,4,en,+91 90000 00001,all\nRao garu & family,groom,3,te,,Pelli; Vindhu Bhojanam; Reception\n');
  $('#imp-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const data = parseCsv(await f.text()); const head = data.shift().map(x => x.trim().toLowerCase());
    const col = k => head.findIndex(x => x.startsWith(k));
    const [cn, cs, ca, cl, cp, ce] = ['name', 'side', 'max', 'lang', 'phone', 'event'].map(col);
    const errors = [];
    rows = data.map((r, i) => {
      const evs = (r[ce] || 'all').trim().toLowerCase();
      const ids = evs === 'all' ? B.events.filter(e => !e.private).map(e => e.id)
        : evs.split(/[;|]/).map(x => x.trim()).filter(Boolean).map(n => (B.events.find(e => Object.values(e.name).some(v => { v = v.toLowerCase(); return v === n || v.split(/[\s(·]/)[0] === n; })) || B.events.find(e => Object.values(e.name).some(v => v.toLowerCase().startsWith(n))))?.id).filter(Boolean);
      const lang = (r[cl] || 'en').trim().toLowerCase().slice(0, 2);
      const row = { invite_id: B.invite.id, name: (r[cn] || '').trim(), side: side || (SIDES.includes((r[cs] || '').trim().toLowerCase()) ? r[cs].trim().toLowerCase() : 'bride'),
        allowed: Math.max(1, Math.min(50, parseInt(r[ca], 10) || 2)), lang: LANGS[lang] ? lang : 'en', phone: (r[cp] || '').trim(), events: ids };
      if (!row.name) errors.push(`Row ${i + 2}: no name`); else if (!ids.length) errors.push(`Row ${i + 2}: no matching events`);
      return row;
    }).filter(r => r.name && r.events.length);
    $('#imp-prev').innerHTML = `${rows.length} households ready.${errors.length ? `<br><span style="color:var(--bad)">${errors.slice(0, 8).map(esc).join('<br>')}${errors.length > 8 ? '<br>…' : ''}</span>` : ''}`;
    $('#imp-go').disabled = !rows.length;
  };
  $('#imp-form').onsubmit = async e => {
    e.preventDefault(); $('#imp-go').disabled = true;
    let n = 0;
    for (const r of rows) { try { await api.saveHousehold(r); n++; $('#imp-prev').textContent = `Imported ${n} of ${rows.length}…`; } catch (err) { console.error(err); } }
    d.close(); toast(`Imported ${n} households`); await reload();
  };
}

function exportGuests() {
  const head = ['household', 'side', 'max guests', 'language', 'phone', 'status', 'responder', 'food', 'notes', 'whatsapp updates', ...B.events.map(e => tx(e.name)), 'link'];
  const lines = B.households.map(h => {
    const m = B.meta.find(x => x.household_id === h.id) || {};
    return [h.name, h.side, h.allowed, h.lang, h.phone, h.revoked ? 'revoked' : statusOf(h), m.responder, m.diet, m.notes, m.wa_opt_in ? 'yes' : '',
      ...B.events.map(e => { if (!h.events.includes(e.id)) return ''; const r = B.rsvps.find(x => x.household_id === h.id && x.event_id === e.id); return r ? (r.status === 'yes' ? r.attending : r.status) : 'pending'; }),
      inviteUrl(B.invite.slug, h.token)].map(csvCell).join(',');
  });
  download(`${B.invite.slug}-guests.csv`, [head.map(csvCell).join(','), ...lines].join('\n'));
}

function rsvps() {
  const s = stats();
  $('#tab').innerHTML = `<div class="grid2">${s.per.map(p => `<div class="card">
      <div class="spread"><h3>${esc(tx(p.e.name))}</h3><span class="muted" style="font-size:14px">${esc(fmtDay(p.e.start_local))}, ${esc(fmtTime(p.e.start_local))}</span></div>
      <div class="row" style="margin:10px 0 8px;gap:18px"><div><div class="big">${p.guests}</div><div class="muted" style="font-size:14px">guests coming</div></div>
        <div class="muted" style="font-size:14px">${p.yes} yes · ${p.no} no · ${p.maybe} maybe · ${p.pending} waiting<br>${p.invited} households, up to ${p.seats} seats</div></div>
      <div class="bar" aria-hidden="true">${[[p.yes, 'var(--ok)'], [p.maybe, 'var(--mari)'], [p.no, '#b9a493']].map(([n, c]) => `<i style="width:${p.invited ? n / p.invited * 100 : 0}%;background:${c}"></i>`).join('')}</div>
    </div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h3>Food preferences</h3><p class="muted">${Object.entries(s.diets).map(([k, v]) => `${esc(k)}: ${v} households`).join(' · ') || 'No replies yet.'}</p></div>
    <div class="card" style="margin-top:14px"><div class="spread"><h3>Latest replies</h3><button class="btn small" id="exp2">Export CSV</button></div>
      <div class="tbl"><table><thead><tr><th>Household</th><th>Replied by</th><th class="hide-sm">Notes</th><th>When</th></tr></thead><tbody>
      ${[...B.meta].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map(m => { const h = B.households.find(x => x.id === m.household_id); return h ? `<tr><td>${esc(h.name)}</td><td>${esc(m.responder)}</td><td class="hide-sm">${esc(m.notes)}</td><td>${esc(new Date(m.updated_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }))}</td></tr>` : ''; }).join('') || '<tr><td colspan="4" class="muted">No replies yet.</td></tr>'}
      </tbody></table></div></div>`;
  $('#exp2').onclick = exportGuests;
}

function team() {
  const canAdd = role === 'host';
  $('#tab').innerHTML = `<div class="card"><h3>People who can manage guests</h3>
    <div class="tbl"><table><thead><tr><th>Email</th><th>Role</th><th>Sees</th><th></th></tr></thead><tbody>
    ${B.members.map(m => `<tr><td>${esc(m.email)}</td><td>${esc(m.role)}</td><td>${m.side ? esc(sideLabel(m.side)) : 'Everyone'}</td>
      <td>${canAdd && m.role !== 'host' ? `<button class="btn small ghost" data-rm="${esc(m.email)}">Remove</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Only you so far.</td></tr>'}
    </tbody></table></div>
    ${canAdd ? `<form id="m-form" class="grid3" style="margin-top:14px;align-items:end">
      <label class="f"><span>Email</span><input id="m-email" type="email" required placeholder="cousin@example.com"></label>
      <label class="f"><span>Role</span><select id="m-role"><option value="cohost">Co-host (other family)</option><option value="helper">Helper</option></select></label>
      <label class="f"><span>Can see</span><select id="m-side"><option value="">Everyone</option>${SIDES.slice(0, 2).map(x => `<option value="${x}">${sideLabel(x)} only</option>`).join('')}</select></label>
      <button class="btn primary">Add person</button></form>
      <p class="muted" style="font-size:14px">They sign in at this dashboard with that email. Co-hosts and helpers can add households and send invites, but can’t change the invitation itself.</p>` : '<p class="muted">Only the host can add people.</p>'}</div>`;
  if (canAdd) {
    $('#m-form').onsubmit = async e => {
      e.preventDefault();
      try { await api.addMember({ invite_id: B.invite.id, email: $('#m-email').value.trim(), role: $('#m-role').value, side: $('#m-side').value || null }); toast('Added'); await reload(); }
      catch (err) { toast(err.message); }
    };
    $$('[data-rm]').forEach(b => b.onclick = async () => { await api.removeMember(B.invite.id, b.dataset.rm); await reload(); });
  }
}

start().catch(e => { console.error(e); main().innerHTML = `<div class="wrap"><h1>Something went wrong</h1><p class="muted">${esc(e.message)}</p></div>`; });
