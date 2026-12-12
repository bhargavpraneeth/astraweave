// AstraWeave guest invite: invite.html?i=<invite slug>&h=<household token>.
// Renders the 2D invite first, then lazy-loads AR (model-viewer) and the 3D world (three.js).
import { api } from './lib/api.js';
const T = {
  en: {
    dear: n => `Dear ${n},`, rsvpNow: 'RSVP', seeAr: 'See us in your room', enter3d: 'Walk the venue in 3D',
    eventsH: 'Your celebrations', evLead: n => `You're invited to ${n} ${n === 1 ? 'ceremony' : 'ceremonies'}.`,
    dress: 'Dress', map: 'Directions', cal: 'Add to calendar', privateTag: 'Family only — please don’t share this address',
    arH: "We'll come to your home", arLead: n => `Point your phone at the floor and ${n} appear life-size in your room, under a marigold arch, to invite you in person.`,
    arLoading: 'Preparing the scene…', arS1: 'Tap “See us in your room”.', arS2: 'Allow the camera and slowly move your phone so it finds the floor.',
    arS3: 'Tap the floor where you want us to stand. Walk around, step close, take a photo.',
    arQr: 'On a computer? Scan this with your phone’s camera to open the invitation there.',
    arNo: 'AR isn’t available on this device. Scan the code with your phone, or drag the scene to look around.',
    arLoad: 'Load the AR scene (0.8 MB)', arHot: 'You are invited',
    venueH: 'Walk into the celebration', venueLead: 'Step into the courtyard at dusk. Tap a lantern to see each ceremony. With a VR headset, step right in.',
    w3dHint: 'Drag to look around · about 0.7 MB', enterVr: 'Enter VR', w3dFail: 'Your phone is showing the simple version. Everything you need is on this page.',
    w3dNoGl: '3D isn’t supported on this device. Everything you need is on this page.', w3dTap: 'Tap a lantern to see a ceremony',
    rsvpH: 'Will you join us?', rsvpLead: (d) => `Please reply by ${d}. You can change your answer any time from this link.`,
    forFam: n => `Responding for the <b>${n}</b>`, notYou: 'Not this family? Ask for your own invite',
    notYouMsg: 'Please ask the family for your own invitation link.', upTo: n => `Up to ${n} guests`,
    yes: 'Joyfully attending', no: 'Will miss it', maybe: 'Not sure yet', guests: 'Guests',
    fName: 'Your name', fDiet: 'Food preference', dVeg: 'Vegetarian', dNon: 'Non-vegetarian', dJain: 'Jain', dVegan: 'Vegan',
    fAcc: 'Anything we should arrange? (wheelchair access, allergies, a ride from the airport)',
    fWa: 'Send me reminders and updates on WhatsApp', send: 'Send RSVP', update: 'Update RSVP',
    errName: 'Please add your name.', errAns: 'Please answer for each celebration.',
    doneH: 'Thank you!', doneP: 'Here’s what we have:', edit: 'Change my answer', attending: n => `attending · ${n}`, notAtt: 'not attending', tent: 'not sure yet',
    infoH: 'Getting there', travelH: 'Travel & stay', contactH: 'Questions?', call: 'Call',
    sampleNote: 'Sample invite with a fictional couple, places and phone number.', noLink: 'This invitation link isn’t active. Please ask the family for your invitation.',
    days: n => `${n} days to go`, netErr: 'Couldn’t send. Check your connection and try again.', locale: 'en-IN'
  },
  te: {
    dear: n => `ప్రియమైన ${n},`, rsvpNow: 'హాజరు తెలపండి', seeAr: 'మీ ఇంట్లో మమ్మల్ని చూడండి', enter3d: 'వేదికను 3Dలో చూడండి',
    eventsH: 'మీ వేడుకలు', evLead: n => `మీరు ${n} వేడుకలకు ఆహ్వానితులు.`,
    dress: 'దుస్తులు', map: 'దారి', cal: 'క్యాలెండర్‌లో చేర్చండి', privateTag: 'కుటుంబానికి మాత్రమే — ఈ చిరునామాను పంచుకోకండి',
    arH: 'మేమే మీ ఇంటికి వస్తాం', arLead: n => `మీ ఫోన్‌ను నేల వైపు చూపండి — ${n} బంతి పూల తోరణం కింద మీ గదిలో నిలబడి మిమ్మల్ని స్వయంగా ఆహ్వానిస్తారు.`,
    arLoading: 'దృశ్యం సిద్ధమవుతోంది…', arS1: '“మీ ఇంట్లో మమ్మల్ని చూడండి” నొక్కండి.', arS2: 'కెమెరాకు అనుమతి ఇచ్చి, నేల కనిపించే వరకు ఫోన్‌ను నెమ్మదిగా కదపండి.',
    arS3: 'మేము నిలబడాల్సిన చోట నేలపై నొక్కండి. చుట్టూ తిరగండి, దగ్గరగా రండి, ఫోటో తీసుకోండి.',
    arQr: 'కంప్యూటర్‌లో ఉన్నారా? ఈ కోడ్‌ను మీ ఫోన్ కెమెరాతో స్కాన్ చేయండి.',
    arNo: 'ఈ పరికరంలో AR అందుబాటులో లేదు. ఫోన్‌తో కోడ్‌ను స్కాన్ చేయండి.',
    arLoad: 'AR దృశ్యాన్ని లోడ్ చేయండి (0.8 MB)', arHot: 'మీకు ఆహ్వానం',
    venueH: 'వేడుకలోకి అడుగుపెట్టండి', venueLead: 'సాయంత్రపు ప్రాంగణంలోకి రండి. ప్రతి వేడుక వివరాల కోసం ఒక లాంతరును నొక్కండి. VR హెడ్‌సెట్ ఉంటే నేరుగా లోపలికి రండి.',
    w3dHint: 'చుట్టూ చూడటానికి లాగండి · సుమారు 0.7 MB', enterVr: 'VRలోకి ప్రవేశించండి', w3dFail: 'మీ ఫోన్‌లో సరళమైన వెర్షన్ చూపుతున్నాం. అన్ని వివరాలు ఈ పేజీలోనే ఉన్నాయి.',
    w3dNoGl: 'ఈ పరికరంలో 3D పనిచేయదు. అన్ని వివరాలు ఈ పేజీలోనే ఉన్నాయి.', w3dTap: 'వేడుక చూడటానికి లాంతరును నొక్కండి',
    rsvpH: 'మీరు వస్తారా?', rsvpLead: (d) => `దయచేసి ${d} లోగా తెలపండి. ఈ లింక్ నుండి ఎప్పుడైనా మార్చవచ్చు.`,
    forFam: n => `<b>${n}</b> తరఫున స్పందిస్తున్నారు`, notYou: 'ఈ కుటుంబం కాదా? మీ ఆహ్వానం అడగండి',
    notYouMsg: 'దయచేసి మీ సొంత ఆహ్వాన లింక్ కోసం కుటుంబాన్ని అడగండి.', upTo: n => `గరిష్ఠంగా ${n} మంది`,
    yes: 'తప్పకుండా వస్తాం', no: 'రాలేకపోతున్నాం', maybe: 'ఇంకా తెలియదు', guests: 'అతిథులు',
    fName: 'మీ పేరు', fDiet: 'ఆహార అభిరుచి', dVeg: 'శాకాహారం', dNon: 'మాంసాహారం', dJain: 'జైన్', dVegan: 'వీగన్',
    fAcc: 'మేము ఏమైనా ఏర్పాటు చేయాలా? (వీల్‌చెయిర్, అలర్జీలు, విమానాశ్రయం నుండి వాహనం)',
    fWa: 'వాట్సాప్‌లో గుర్తుచేతలు, సమాచారం పంపండి', send: 'పంపండి', update: 'మార్పు పంపండి',
    errName: 'దయచేసి మీ పేరు రాయండి.', errAns: 'దయచేసి ప్రతి వేడుకకు సమాధానం ఇవ్వండి.',
    doneH: 'ధన్యవాదాలు!', doneP: 'మీ సమాధానం:', edit: 'సమాధానం మార్చండి', attending: n => `వస్తున్నారు · ${n}`, notAtt: 'రావడం లేదు', tent: 'ఇంకా తెలియదు',
    infoH: 'చేరుకోవడం', travelH: 'ప్రయాణం & బస', contactH: 'సందేహాలు?', call: 'ఫోన్',
    sampleNote: 'కల్పిత జంట, ప్రదేశాలు, ఫోన్ నంబర్‌తో నమూనా ఆహ్వానం.', noLink: 'ఈ ఆహ్వాన లింక్ పనిచేయడం లేదు. దయచేసి కుటుంబాన్ని అడగండి.',
    days: n => `ఇంకా ${n} రోజులు`, netErr: 'పంపలేకపోయాం. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి.', locale: 'te-IN'
  },
  hi: {
    dear: n => `प्रिय ${n},`, rsvpNow: 'जवाब दें', seeAr: 'हमें अपने घर में देखें', enter3d: 'वेन्यू 3D में देखें',
    eventsH: 'आपके समारोह', evLead: n => `आप ${n} ${n === 1 ? 'समारोह' : 'समारोहों'} में आमंत्रित हैं।`,
    dress: 'पोशाक', map: 'रास्ता', cal: 'कैलेंडर में जोड़ें', privateTag: 'केवल परिवार के लिए — यह पता साझा न करें',
    arH: 'हम आपके घर आएंगे', arLead: n => `फ़ोन को फ़र्श की ओर करें — ${n} गेंदे के तोरण के नीचे आपके कमरे में खड़े होकर आपको आमंत्रित करेंगे।`,
    arLoading: 'दृश्य तैयार हो रहा है…', arS1: '“हमें अपने घर में देखें” दबाएं।', arS2: 'कैमरे की अनुमति दें और फ़ोन को धीरे-धीरे घुमाएं ताकि फ़र्श मिल जाए।',
    arS3: 'जहां हमें खड़ा करना है, फ़र्श पर टैप करें। चारों ओर घूमें, पास आएं, फ़ोटो लें।',
    arQr: 'कंप्यूटर पर हैं? इस कोड को फ़ोन के कैमरे से स्कैन करें।',
    arNo: 'इस डिवाइस पर AR उपलब्ध नहीं है। फ़ोन से कोड स्कैन करें।',
    arLoad: 'AR दृश्य लोड करें (0.8 MB)', arHot: 'आप आमंत्रित हैं',
    venueH: 'उत्सव में कदम रखें', venueLead: 'शाम के आंगन में आइए। हर समारोह देखने के लिए एक लालटेन पर टैप करें। VR हेडसेट हो तो सीधे अंदर आएं।',
    w3dHint: 'चारों ओर देखने के लिए खींचें · लगभग 0.7 MB', enterVr: 'VR में जाएं', w3dFail: 'आपके फ़ोन पर सरल संस्करण दिख रहा है। सारी जानकारी इसी पेज पर है।',
    w3dNoGl: 'इस डिवाइस पर 3D नहीं चलता। सारी जानकारी इसी पेज पर है।', w3dTap: 'समारोह देखने के लिए लालटेन पर टैप करें',
    rsvpH: 'क्या आप आएंगे?', rsvpLead: (d) => `कृपया ${d} तक जवाब दें। इसी लिंक से कभी भी बदल सकते हैं।`,
    forFam: n => `<b>${n}</b> की ओर से जवाब`, notYou: 'यह परिवार नहीं? अपना निमंत्रण मांगें',
    notYouMsg: 'कृपया अपने निमंत्रण लिंक के लिए परिवार से पूछें।', upTo: n => `अधिकतम ${n} मेहमान`,
    yes: 'ज़रूर आएंगे', no: 'नहीं आ पाएंगे', maybe: 'अभी पक्का नहीं', guests: 'मेहमान',
    fName: 'आपका नाम', fDiet: 'भोजन', dVeg: 'शाकाहारी', dNon: 'मांसाहारी', dJain: 'जैन', dVegan: 'वीगन',
    fAcc: 'कुछ इंतज़ाम करना हो? (व्हीलचेयर, एलर्जी, एयरपोर्ट से गाड़ी)',
    fWa: 'मुझे व्हाट्सऐप पर रिमाइंडर और अपडेट भेजें', send: 'जवाब भेजें', update: 'बदलाव भेजें',
    errName: 'कृपया अपना नाम लिखें।', errAns: 'कृपया हर समारोह के लिए जवाब दें।',
    doneH: 'धन्यवाद!', doneP: 'आपका जवाब:', edit: 'जवाब बदलें', attending: n => `आ रहे हैं · ${n}`, notAtt: 'नहीं आ रहे', tent: 'अभी पक्का नहीं',
    infoH: 'कैसे पहुंचें', travelH: 'यात्रा और ठहरना', contactH: 'कोई सवाल?', call: 'कॉल',
    sampleNote: 'काल्पनिक जोड़े, जगहों और फ़ोन नंबर के साथ नमूना निमंत्रण।', noLink: 'यह निमंत्रण लिंक सक्रिय नहीं है। कृपया परिवार से पूछें।',
    days: n => `${n} दिन बाकी`, netErr: 'भेजा नहीं जा सका। इंटरनेट जांचकर फिर कोशिश करें।', locale: 'hi-IN'
  }
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }
};

let D, H, lang, events, serverRsvp = null;
const L = () => T[lang];
const tx = o => typeof o === 'string' ? o : (o && (o[lang] || o.en)) || '';

// Local wall-clock date strings in the invite's time zone (IST, UTC+05:30).
const parseLocal = s => { const [d, t = '00:00'] = s.split('T'); const [y, m, dd] = d.split('-').map(Number); const [hh, mm] = t.split(':').map(Number); return { y, m, dd, hh, mm }; };
const asDate = s => { const p = parseLocal(s); return new Date(Date.UTC(p.y, p.m - 1, p.dd, p.hh - 5, p.mm - 30)); };
const fmtDay = s => asDate(s).toLocaleDateString(L().locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
const fmtTime = s => asDate(s).toLocaleTimeString(L().locale, { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

let ASSETS = {}, PREVIEW = false, sceneP = null;
const own = u => u && !u.startsWith('assets/'); // uploaded files only; old demo paths aren't shipped
// The AR / 3D scene: the uploaded GLB if the producer built one, otherwise built here in the browser.
const sceneUrl = () => sceneP ||= (async () => {
  const u = await api.resolveAsset(own(ASSETS.scene) ? ASSETS.scene : '');
  if (u) return u;
  const { buildScene, signLines } = await import('./lib/scene-builder.js');
  const couple = own(ASSETS.couple) ? await api.resolveAsset(ASSETS.couple) : null;
  const { glb } = await buildScene({ couple, sign: signLines(D, lang, d => fmtDay(d + 'T12:00')) });
  return URL.createObjectURL(await glb());
})();
const DEMO_TOKENS = [['sharma-7f3k', 'Sharma family'], ['rao-q8m2', 'Rao garu & family'], ['verma-2x9p', 'Verma ji']];

function stop(title, body) {
  document.querySelectorAll('body > section, #demo').forEach(n => n.remove());
  document.getElementById('top').insertAdjacentHTML('afterend', `<section class="band" id="stop"><div class="wrap"><h2 style="font-size:36px;color:var(--maroon)">${esc(title)}</h2><p class="lead">${body}</p></div></section>`);
}

async function boot() {
  const q = new URLSearchParams(location.search);
  const slug = q.get('i') || 'ananya-karthik';
  let tok = q.get('h');
  if (!tok && slug === 'ananya-karthik' && !q.has('preview')) tok = DEMO_TOKENS[0][0];
  let r;
  try { r = await api.getInvite(slug, tok); }
  catch (e) { console.error(e); stop('We couldn’t load this invitation', 'Please check your connection and refresh the page.'); return; }
  lang = store.get('aw-lang') || 'en';
  if (r.error) {
    const c = r.contact ? `${esc(r.contact.name?.en || '')} ${esc(r.contact.phone || '')}` : '';
    stop(r.error === 'not_live' ? 'This invitation isn’t ready yet' : T.en.noLink, r.error === 'not_live' ? 'The family is still putting it together. Please check back soon.' : c);
    return;
  }
  const c = r.invite.content;
  D = { ...c, id: r.invite.slug };
  H = r.household; PREVIEW = !!r.preview;
  events = r.events;
  ASSETS = r.invite.assets || {};
  const hero = own(ASSETS.hero || ASSETS.couple) ? await api.resolveAsset(ASSETS.hero || ASSETS.couple) : '';
  if (hero) $('#hero-img').src = hero;
  serverRsvp = r.rsvp;
  if (c.sample) {
    $('#demo-links').innerHTML = DEMO_TOKENS.map(([t, n]) => `<a href="?i=${encodeURIComponent(slug)}&h=${t}"${H.token === t ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join(' ');
  } else $('#demo').remove();
  if (PREVIEW) document.getElementById('top').insertAdjacentHTML('afterend', '<p id="pv" style="margin:0;background:#f39a0b;color:#2b1205;text-align:center;padding:8px 16px;font-weight:600">Preview: showing every event. RSVP is switched off.</p>');
  lang = store.get('aw-lang-' + slug) || H.lang || c.defaultLang || 'en';
  document.querySelectorAll('#langs button').forEach(b => b.onclick = () => { lang = b.dataset.l; store.set('aw-lang-' + slug, lang); render(); window.dispatchEvent(new Event('aw-lang')); });
  setupRsvp();
  render();
  setupAr();
  $('#w-start').onclick = startWorld;
  if (location.hash === '#ar') document.getElementById('ar').scrollIntoView();
}

function render() {
  const l = L();
  document.documentElement.lang = lang;
  document.querySelectorAll('#langs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang));
  document.querySelectorAll('[data-t]').forEach(el => { const v = l[el.dataset.t]; if (typeof v === 'string') el.textContent = v; });
  $('#top-names').textContent = tx(D.hosts);
  document.querySelector('[data-t=arLead]').textContent = l.arLead(tx(D.hosts));
  $('#names').textContent = tx(D.hosts);
  document.title = `${tx(D.hosts)}`;
  $('#hello').textContent = l.dear(tx(H.name));
  $('#blessing').textContent = tx(D.blessing);
  $('#headline').textContent = tx(D.headline);
  const days = Math.ceil((asDate(D.mainDate + 'T00:00') - Date.now()) / 864e5);
  $('#when').innerHTML = `<span>${esc(fmtDay(D.mainDate + 'T12:00'))}</span><span>${esc(tx(D.city))}</span>${days > 0 ? `<span>${esc(l.days(days))}</span>` : ''}`;
  $('#ev-lead').textContent = l.evLead(events.length);
  $('#ev-list').innerHTML = events.map(e => `
    <article class="ev" style="--c:${esc(e.color)}">
      <h3>${esc(tx(e.name))}</h3>
      <div class="d">${esc(fmtDay(e.start))}<br>${esc(fmtTime(e.start))} – ${esc(fmtTime(e.end))}</div>
      <div class="v">${esc(tx(e.venue))}</div>
      <div class="dr">${esc(l.dress)}: ${esc(tx(e.dress))}</div>
      ${e.private ? `<span class="tag">${esc(l.privateTag)}</span>` : ''}
      <div class="row">
        <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address)}" target="_blank" rel="noopener">${esc(l.map)}</a>
        <button class="btn" data-ics="${esc(e.id)}">${esc(l.cal)}</button>
      </div>
    </article>`).join('');
  document.querySelectorAll('[data-ics]').forEach(b => b.onclick = () => downloadIcs(D.events.find(e => e.id === b.dataset.ics)));
  $('#rsvp-lead').textContent = l.rsvpLead(fmtDay(D.rsvpBy + 'T12:00'));
  $('#travel').textContent = tx(D.travel);
  $('#contact').innerHTML = D.contact ? `${esc(tx(D.contact.name))}<br><a href="tel:${esc((D.contact.phone || '').replace(/\s/g, ''))}">${esc(D.contact.phone || '')}</a>` : '';
  renderRsvp();
  const mvHot = document.getElementById('mv-hot'); if (mvHot) mvHot.textContent = l.arHot;
  const arGo = document.getElementById('ar-go'); if (arGo) arGo.textContent = l.seeAr;
}

function downloadIcs(e) {
  const z = s => asDate(s).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AstraWeave//Invite//EN', 'BEGIN:VEVENT',
    `UID:${D.id}-${e.id}@astraweave`, `DTSTAMP:${z(new Date(Date.now() + 19800000).toISOString().slice(0, 16))}`,
    `DTSTART:${z(e.start)}`, `DTEND:${z(e.end)}`,
    `SUMMARY:${tx(D.hosts)} · ${tx(e.name)}`, `LOCATION:${tx(e.venue)}, ${e.address}`.replace(/,/g, '\\,'),
    `DESCRIPTION:${(L().dress + ': ' + tx(e.dress)).replace(/,/g, '\\,')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${D.id}-${e.id}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------------- RSVP ----------------
let draft;
function setupRsvp() {
  const saved = serverRsvp;
  draft = { name: '', diet: 'veg', acc: '', wa: false, ev: Object.fromEntries(events.map(e => [e.id, { s: '', n: H.allowed }])) };
  if (saved) {
    Object.assign(draft, { name: saved.name, diet: saved.diet || 'veg', acc: saved.acc || '', wa: !!saved.wa });
    for (const [k, v] of Object.entries(saved.ev || {})) if (draft.ev[k]) draft.ev[k] = { s: v.s, n: v.s === 'yes' ? v.n : H.allowed };
  }
  $('#f-name').value = draft.name; $('#f-diet').value = draft.diet; $('#f-acc').value = draft.acc; $('#f-wa').checked = draft.wa;
  $('#rsvp-form').addEventListener('submit', submitRsvp);
  if (saved) showDone(saved);
}
function renderRsvp() {
  if (!draft) return;
  const l = L();
  $('#for').innerHTML = `<span>${l.forFam(esc(tx(H.name)))} · ${esc(l.upTo(H.allowed))}</span><button type="button" id="not-you">${esc(l.notYou)}</button>`;
  $('#not-you').onclick = () => { $('#rsvp-err').textContent = l.notYouMsg; };
  $('#rsvp-events').innerHTML = events.map(e => {
    const v = draft.ev[e.id];
    const opt = (val, label) => `<label><input type="radio" name="s-${esc(e.id)}" value="${val}"${v.s === val ? ' checked' : ''}><span>${esc(label)}</span></label>`;
    return `<fieldset data-e="${esc(e.id)}"><legend>${esc(tx(e.name))}<small>${esc(fmtDay(e.start))}</small></legend>
      <div class="seg">${opt('yes', l.yes)}${opt('no', l.no)}${opt('maybe', l.maybe)}</div>
      <div class="count" ${v.s === 'yes' ? '' : 'hidden'}><span>${esc(l.guests)}</span>
        <button type="button" data-d="-1" aria-label="−">−</button><output>${v.n}</output><button type="button" data-d="1" aria-label="+">+</button></div>
    </fieldset>`;
  }).join('') + '<div style="height:4px"></div>';
  document.querySelectorAll('#rsvp-events fieldset').forEach(fs => {
    const id = fs.dataset.e, v = draft.ev[id];
    fs.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => { v.s = r.value; fs.querySelector('.count').hidden = v.s !== 'yes'; });
    fs.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      v.n = Math.max(1, Math.min(H.allowed, v.n + Number(b.dataset.d))); fs.querySelector('output').textContent = v.n;
    });
  });
  const btn = $('#rsvp-form button[type=submit]');
  btn.textContent = serverRsvp ? l.update : l.send;
  btn.disabled = PREVIEW;
}
async function submitRsvp(ev) {
  ev.preventDefault();
  if (PREVIEW) return;
  const l = L();
  draft.name = $('#f-name').value.trim(); draft.diet = $('#f-diet').value; draft.acc = $('#f-acc').value.trim(); draft.wa = $('#f-wa').checked;
  if (!draft.name) { $('#rsvp-err').textContent = l.errName; $('#f-name').focus(); return; }
  if (events.some(e => !draft.ev[e.id].s)) { $('#rsvp-err').textContent = l.errAns; return; }
  $('#rsvp-err').textContent = '';
  const btn = $('#rsvp-form button[type=submit]'); btn.disabled = true;
  try {
    const res = await api.submitRsvp(H.token, draft);
    if (res.error) { $('#rsvp-err').textContent = res.error === 'answers' ? l.errAns : res.error === 'name' ? l.errName : l.noLink; return; }
    serverRsvp = res; showDone(res);
  } catch (e) { console.error(e); $('#rsvp-err').textContent = l.netErr; }
  finally { btn.disabled = false; }
}
function showDone(rec) {
  const l = L();
  const line = e => { const v = rec.ev[e.id] || {}; return `<li><b>${esc(tx(e.name))}</b> — ${esc(v.s === 'yes' ? l.attending(v.n) : v.s === 'no' ? l.notAtt : l.tent)}</li>`; };
  $('#done').innerHTML = `<h3>${esc(l.doneH)}</h3><p>${esc(l.doneP)}</p><ul>${events.map(line).join('')}</ul><button class="btn" id="re-edit" style="color:var(--ivory)">${esc(l.edit)}</button>`;
  $('#done').hidden = false; $('#rsvp-form').hidden = true;
  $('#re-edit').onclick = () => { $('#done').hidden = true; $('#rsvp-form').hidden = false; renderRsvp(); };
}
window.addEventListener('aw-lang', () => { if (serverRsvp && !$('#done').hidden) showDone(serverRsvp); });

// ---------------- AR ----------------
function setupAr() {
  // QR for opening this exact household link on a phone
  try {
    const url = location.origin + location.pathname + location.search + '#ar';
    const qr = window.qrcode ? window.qrcode(0, 'M') : null;
    if (qr) { qr.addData(url); qr.make(); $('#qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    else $('#qr-wrap').hidden = true;
  } catch { $('#qr-wrap').hidden = true; }
  const saveData = navigator.connection && navigator.connection.saveData;
  if (saveData) {
    $('#mv-ph').innerHTML = `<button class="btn primary" id="mv-load">${esc(L().arLoad)}</button>`;
    $('#mv-load').onclick = loadAr; return;
  }
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); loadAr(); } }, { rootMargin: '600px' });
  io.observe($('#ar'));
}
async function loadAr() {
  $('#mv-ph').textContent = L().arLoading;
  try { await import('https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer-module.min.js'); }
  catch { $('#mv-ph').textContent = L().arNo; return; }
  const mv = document.createElement('model-viewer');
  Object.entries({
    src: await sceneUrl(), alt: tx(D.hosts), ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-placement': 'floor', 'ar-scale': 'fixed',
    'camera-controls': '', 'touch-action': 'pan-y', 'camera-orbit': '20deg 78deg 5.2m', 'camera-target': '0.3m 1.2m 0.2m', 'field-of-view': '32deg',
    'shadow-intensity': '1', 'shadow-softness': '0.8', exposure: '0.9', 'environment-image': 'neutral', 'auto-rotate': '', 'auto-rotate-delay': '2500', 'rotation-per-second': '12deg',
    'interaction-prompt': 'none', 'xr-environment': ''
  }).forEach(([k, v]) => mv.setAttribute(k, v));
  mv.innerHTML = `<span slot="ar-button" hidden></span>
    <div slot="hotspot-title" data-position="0 2.75 -0.1" data-normal="0 0 1" id="mv-hot" style="background:#4a0a17e6;color:#fff3dc;padding:6px 12px;border-radius:999px;font:600 14px var(--body);white-space:nowrap;pointer-events:none">${esc(L().arHot)}</div>
    <div slot="progress-bar"></div>`;
  const go = document.createElement('button');
  go.className = 'btn primary'; go.id = 'ar-go'; go.textContent = L().seeAr;
  go.onclick = () => {
    if (mv.canActivateAR) mv.activateAR();
    else { $('#ar-note').textContent = L().arNo; $('#qr-wrap').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  };
  mv.addEventListener('load', () => { $('#mv-ph') && $('#mv-ph').remove(); }, { once: true });
  mv.addEventListener('error', () => { $('#mv-ph') && ($('#mv-ph').textContent = L().arNo); });
  mv.addEventListener('ar-status', e => { if (e.detail.status === 'failed') $('#ar-note').textContent = L().arNo; });
  $('#mv-box').append(mv, go);
}

// ---------------- 3D world ----------------
async function startWorld() {
  const msg = $('#w-msg');
  const gl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
  if (!gl) { msg.textContent = L().w3dNoGl; return; }
  $('#w-cover').innerHTML = `<span>${esc(L().arLoading)}</span>`;
  try {
    const { mountWorld } = await import('./world.js');
    await mountWorld($('#world'), {
      events, tx: o => tx(o), fmtDay, fmtTime, L, sceneUrl: await sceneUrl(),
      fpsCheck: !new URLSearchParams(location.search).has('test'),
      onFallback: () => { msg.textContent = L().w3dFail; }
    });
    $('#w-cover').remove();
  } catch (err) {
    console.error(err);
    $('#w-cover').innerHTML = `<span>${esc(L().w3dNoGl)}</span>`;
  }
}

boot();
