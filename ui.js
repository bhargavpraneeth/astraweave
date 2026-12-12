// Small helpers shared by the dashboard and the studio.
import { api, LIVE } from './api.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const tx = (o, l = 'en') => typeof o === 'string' ? o : (o && (o[l] || o.en)) || '';

export function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), ms);
}

const IST = s => { const [d, t = '00:00'] = s.split('T'); const [y, m, dd] = d.split('-').map(Number); const [hh, mm] = t.split(':').map(Number); return new Date(Date.UTC(y, m - 1, dd, hh - 5, mm - 30)); };
export const fmtDay = (s, locale = 'en-IN') => s ? IST(s.length === 10 ? s + 'T12:00' : s).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '';
export const fmtTime = (s, locale = 'en-IN') => s ? IST(s).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '';

export function inviteUrl(slug, token, extra = '') {
  const base = new URL('invite.html', location.href);
  base.search = `?i=${encodeURIComponent(slug)}${token ? '&h=' + encodeURIComponent(token) : ''}${extra}`;
  return base.toString();
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { prompt('Copy this:', text); }
}

export function download(name, text, type = 'text/csv') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

/** Header with nav + sign-in gate. Resolves with the signed-in user. */
export async function shell({ title, page }) {
  document.body.insertAdjacentHTML('afterbegin', `
    ${LIVE ? '' : '<div class="banner">Demo mode: data is saved only in this browser. Add your Supabase keys to config.js to go live.</div>'}
    <header class="app"><div class="wrap"><b>AstraWeave <span style="font-family:var(--body);font-size:15px;opacity:.8">${esc(title)}</span></b>
      <nav><a href="index.html">Home</a><a href="dashboard.html"${page === 'dash' ? ' aria-current="page"' : ''}>Dashboard</a><a href="studio.html"${page === 'studio' ? ' aria-current="page"' : ''}>Studio</a><button id="sign-out" hidden>Sign out</button></nav></div></header>`);
  let user = await api.user();
  if (!user) user = await gate();
  $('#sign-out').hidden = false;
  $('#sign-out').onclick = async () => { await api.signOut(); location.reload(); };
  return user;
}

function gate() {
  return new Promise(resolve => {
    const main = $('main');
    main.innerHTML = `<div class="wrap"><form class="gate card" id="g-form">
      <h1>Sign in</h1>
      <p class="muted">Enter your email. ${LIVE ? 'We’ll send you a sign-in link and a 6-digit code.' : 'Demo mode signs you in straight away.'}</p>
      <label class="f"><span>Email</span><input id="g-email" type="email" autocomplete="email" required></label>
      <button class="btn primary" id="g-send">${LIVE ? 'Email me a link' : 'Sign in'}</button>
      <div id="g-code" hidden class="row" style="gap:10px">
        <label class="f" style="flex:1"><span>Or enter the code from the email</span><input id="g-otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></label>
        <button type="button" class="btn" id="g-verify" style="align-self:end">Verify</button>
      </div>
      <p id="g-msg" class="muted" role="status"></p></form></div>`;
    api.onAuth(u => { if (u) location.reload(); });
    $('#g-form').onsubmit = async e => {
      e.preventDefault();
      const email = $('#g-email').value.trim(); if (!email) return;
      $('#g-send').disabled = true;
      try {
        await api.sendLink(email);
        if (!LIVE) { resolve(await api.user()); return; }
        $('#g-msg').textContent = 'Check your inbox. Open the link on this device, or type the code here.';
        $('#g-code').hidden = false;
      } catch (err) { $('#g-msg').textContent = err.message; }
      finally { $('#g-send').disabled = false; }
    };
    $('#g-verify').onclick = async () => {
      try { await api.verifyCode($('#g-email').value.trim(), $('#g-otp').value.trim()); location.reload(); }
      catch (err) { $('#g-msg').textContent = err.message; }
    };
  });
}
