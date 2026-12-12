// AstraWeave guest invite: invite.html?i=<invite slug>&h=<household token>.
// Renders the 2D invite first, then lazy-loads AR (model-viewer) and the 360° venue viewer (three.js).
import { api } from './api.js';
const T = {
  en: {
    dear: n => `Dear ${n},`, rsvpNow: 'RSVP', seeAr: 'See us in your room', enter3d: 'Walk the venue in 3D',
    eventsH: 'Your celebrations', evLead: n => `You're invited to ${n} ${n === 1 ? 'ceremony' : 'ceremonies'}.`,
    dress: 'Dress', map: 'Directions', cal: 'Add to calendar', privateTag: 'Family only — please don’t share this address',
    arH: "We'll come to your home", arLead: n => `Point your phone at the floor and ${n} stand life-size in your room and invite you in person. Pick a ceremony to see its décor and outfits.`,
    arLoading: 'Preparing the scene…', arS1: 'Tap “See us in your room”.', arS2: 'Allow the camera and slowly move your phone so it finds the floor.',
    arS3: 'Tap the floor where you want us to stand. Walk around, step close, take a photo.',
    arQr: 'On a computer? Scan this with your phone’s camera to open the invitation there.',
    arNo: 'AR isn’t available on this device. Scan the code with your phone, or drag the scene to look around.',
    arLoad: 'Load the AR scene (3 MB)', arHot: 'You are invited',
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
    panoH: 'See the venue in 360°', panoLead: 'Stand in the middle of the venue and look around. Tap a pin to see that ceremony.', panoGo: 'Look around the venue',
    sampleBar: 'Sample invite · view as', madeWith: 'Made with AstraWeave', credits: 'Sample photos, video, décor and 360° views are AI-generated for this demo.', previewBar: 'Preview: showing every event. RSVP is switched off.', previewRsvp: 'This is a preview, so RSVP is switched off. Open a family’s own link to reply.', langLabel: 'Language', cerLabel: 'Ceremony', loadFail: 'We couldn’t load this invitation', loadFailMsg: 'Please check your connection and refresh the page.', notReady: 'This invitation isn’t ready yet', notReadyMsg: 'The family is still putting it together. Please check back soon.',
    panoMove: 'Move your phone', panoStill: 'Stop moving', panoFull: 'Full screen', panoExit: 'Exit full screen', panoHint: 'Drag to look around · pinch to zoom',
    vLoading: 'Getting ready…', vFloor: 'Point your phone at the floor, then tap where you want us to stand.', vLook: 'We’re right here in front of you. Move your phone to look around.', vTap: 'Tap to hear us.', vAgain: 'Hear us again', vMove: 'Move us', vDesk: 'Open this invitation on your phone to have us visit you.',
    panoSound: 'Hear our message', panoMute: 'Mute', vidSound: 'Play with sound', vidMute: 'Mute',
    calling: n => `${n} ${/&|and|और/.test(n) ? 'are' : 'is'} calling you`, answer: 'Answer', later: 'Later', playMsg: 'Play our message',
    msgDone: 'Now see us in your room', placeNow: 'Place us in your room', close: 'Close',
    sampleNote: 'Sample invite. The places and phone number are made up.', noLink: 'This invitation link isn’t active. Please ask the family for your invitation.',
    days: n => `${n} days to go`, netErr: 'Couldn’t send. Check your connection and try again.', locale: 'en-IN'
  },
  te: {
    dear: n => `ప్రియమైన ${n},`, rsvpNow: 'హాజరు తెలపండి', seeAr: 'మీ ఇంట్లో మమ్మల్ని చూడండి', enter3d: 'వేదికను 3Dలో చూడండి',
    eventsH: 'మీ వేడుకలు', evLead: n => `మీరు ${n} వేడుకలకు ఆహ్వానితులు.`,
    dress: 'దుస్తులు', map: 'దారి', cal: 'క్యాలెండర్‌లో చేర్చండి', privateTag: 'కుటుంబానికి మాత్రమే — ఈ చిరునామాను పంచుకోకండి',
    arH: 'మేమే మీ ఇంటికి వస్తాం', arLead: n => `మీ ఫోన్‌ను నేల వైపు చూపండి — ${n} నిలువెత్తుగా మీ గదిలోకే వచ్చి మిమ్మల్ని స్వయంగా ఆహ్వానిస్తారు. ఒక్కో వేడుకను ఎంచుకుని దాని అలంకరణ, దుస్తులు చూడండి.`,
    arLoading: 'దృశ్యం సిద్ధమవుతోంది…', arS1: '“మీ ఇంట్లో మమ్మల్ని చూడండి” నొక్కండి.', arS2: 'కెమెరాకు అనుమతి ఇచ్చి, నేల కనిపించే వరకు ఫోన్‌ను నెమ్మదిగా కదపండి.',
    arS3: 'మేము నిలబడాల్సిన చోట నేలపై నొక్కండి. చుట్టూ తిరగండి, దగ్గరగా రండి, ఫోటో తీసుకోండి.',
    arQr: 'కంప్యూటర్‌లో ఉన్నారా? ఈ కోడ్‌ను మీ ఫోన్ కెమెరాతో స్కాన్ చేయండి.',
    arNo: 'ఈ పరికరంలో AR అందుబాటులో లేదు. ఫోన్‌తో కోడ్‌ను స్కాన్ చేయండి.',
    arLoad: 'AR దృశ్యాన్ని లోడ్ చేయండి (3 MB)', arHot: 'మీకు ఆహ్వానం',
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
    panoH: 'వేదికను 360°లో చూడండి', panoLead: 'వేదిక మధ్యలో నిలబడి చుట్టూ చూడండి. వేడుక వివరాల కోసం పిన్‌ను నొక్కండి.', panoGo: 'వేదిక చుట్టూ చూడండి',
    sampleBar: 'నమూనా ఆహ్వానం · ఇలా చూడండి', madeWith: 'AstraWeave తో రూపొందించబడింది', credits: 'ఈ నమూనాలోని ఫోటోలు, వీడియో, అలంకరణలు మరియు 360° దృశ్యాలు AI తో రూపొందించబడ్డాయి.', previewBar: 'ప్రివ్యూ: అన్ని వేడుకలు చూపిస్తున్నాము. RSVP ఆపివేయబడింది.', previewRsvp: 'ఇది ప్రివ్యూ, కాబట్టి RSVP ఆపివేయబడింది. జవాబు ఇవ్వడానికి కుటుంబానికి పంపిన లింక్‌ను తెరవండి.', langLabel: 'భాష', cerLabel: 'వేడుక', loadFail: 'ఈ ఆహ్వానాన్ని తెరవలేకపోయాము', loadFailMsg: 'మీ ఇంటర్నెట్ కనెక్షన్ చూసి, పేజీని రిఫ్రెష్ చేయండి.', notReady: 'ఈ ఆహ్వానం ఇంకా సిద్ధం కాలేదు', notReadyMsg: 'కుటుంబం ఇంకా దీన్ని సిద్ధం చేస్తోంది. దయచేసి కొంచెం తర్వాత చూడండి.',
    panoMove: 'ఫోన్‌ను కదపండి', panoStill: 'ఆపండి', panoFull: 'పూర్తి స్క్రీన్', panoExit: 'పూర్తి స్క్రీన్ నుండి బయటకు', panoHint: 'చుట్టూ చూడటానికి లాగండి · జూమ్ కోసం పించ్ చేయండి',
    vLoading: 'సిద్ధమవుతోంది…', vFloor: 'ఫోన్‌ను నేల వైపు చూపించి, మేము ఎక్కడ నిలబడాలో అక్కడ నొక్కండి.', vLook: 'మేము మీ ముందే ఉన్నాము. చుట్టూ చూడటానికి ఫోన్‌ను కదపండి.', vTap: 'మా మాటలు వినడానికి నొక్కండి.', vAgain: 'మళ్లీ వినండి', vMove: 'మమ్మల్ని జరపండి', vDesk: 'మేము మీ ఇంటికి రావాలంటే ఈ ఆహ్వానాన్ని మీ ఫోన్‌లో తెరవండి.',
    panoSound: 'మా సందేశం వినండి', panoMute: 'మ్యూట్', vidSound: 'శబ్దంతో చూడండి', vidMute: 'మ్యూట్',
    calling: n => `${n} మీకు కాల్ చేస్తున్నారు`, answer: 'ఎత్తండి', later: 'తర్వాత', playMsg: 'మా సందేశం చూడండి',
    msgDone: 'ఇప్పుడు మీ ఇంట్లో మమ్మల్ని చూడండి', placeNow: 'మీ గదిలో మమ్మల్ని నిలబెట్టండి', close: 'మూసివేయండి',
    sampleNote: 'నమూనా ఆహ్వానం. ప్రదేశాలు, ఫోన్ నంబర్ కల్పితం.', noLink: 'ఈ ఆహ్వాన లింక్ పనిచేయడం లేదు. దయచేసి కుటుంబాన్ని అడగండి.',
    days: n => `ఇంకా ${n} రోజులు`, netErr: 'పంపలేకపోయాం. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి.', locale: 'te-IN'
  },
  hi: {
    dear: n => `प्रिय ${n},`, rsvpNow: 'जवाब दें', seeAr: 'हमें अपने घर में देखें', enter3d: 'वेन्यू 3D में देखें',
    eventsH: 'आपके समारोह', evLead: n => `आप ${n} ${n === 1 ? 'समारोह' : 'समारोहों'} में आमंत्रित हैं।`,
    dress: 'पोशाक', map: 'रास्ता', cal: 'कैलेंडर में जोड़ें', privateTag: 'केवल परिवार के लिए — यह पता साझा न करें',
    arH: 'हम आपके घर आएंगे', arLead: n => `फ़ोन को फ़र्श की ओर करें — ${n} पूरे कद में आपके कमरे में आकर आपको आमंत्रित करेंगे। हर रस्म की सजावट और पोशाक देखने के लिए उसे चुनें।`,
    arLoading: 'दृश्य तैयार हो रहा है…', arS1: '“हमें अपने घर में देखें” दबाएं।', arS2: 'कैमरे की अनुमति दें और फ़ोन को धीरे-धीरे घुमाएं ताकि फ़र्श मिल जाए।',
    arS3: 'जहां हमें खड़ा करना है, फ़र्श पर टैप करें। चारों ओर घूमें, पास आएं, फ़ोटो लें।',
    arQr: 'कंप्यूटर पर हैं? इस कोड को फ़ोन के कैमरे से स्कैन करें।',
    arNo: 'इस डिवाइस पर AR उपलब्ध नहीं है। फ़ोन से कोड स्कैन करें।',
    arLoad: 'AR दृश्य लोड करें (3 MB)', arHot: 'आप आमंत्रित हैं',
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
    panoH: 'वेन्यू 360° में देखें', panoLead: 'वेन्यू के बीच में खड़े होकर चारों ओर देखें। समारोह देखने के लिए पिन पर टैप करें।', panoGo: 'वेन्यू में चारों ओर देखें',
    sampleBar: 'नमूना निमंत्रण · इस रूप में देखें', madeWith: 'AstraWeave से बनाया गया', credits: 'इस नमूने की तस्वीरें, वीडियो, सजावट और 360° दृश्य AI से बनाए गए हैं।', previewBar: 'प्रीव्यू: सभी समारोह दिखाए जा रहे हैं। RSVP बंद है।', previewRsvp: 'यह प्रीव्यू है, इसलिए RSVP बंद है। जवाब देने के लिए परिवार को भेजा गया लिंक खोलें।', langLabel: 'भाषा', cerLabel: 'समारोह', loadFail: 'यह निमंत्रण खुल नहीं सका', loadFailMsg: 'अपना इंटरनेट कनेक्शन जाँचें और पेज रीफ़्रेश करें।', notReady: 'यह निमंत्रण अभी तैयार नहीं है', notReadyMsg: 'परिवार अभी इसे तैयार कर रहा है। कृपया थोड़ी देर बाद देखें।',
    panoMove: 'फ़ोन घुमाएं', panoStill: 'रोकें', panoFull: 'फ़ुल स्क्रीन', panoExit: 'फ़ुल स्क्रीन बंद करें', panoHint: 'चारों ओर देखने के लिए खींचें · ज़ूम के लिए पिंच करें',
    vLoading: 'तैयारी हो रही है…', vFloor: 'फ़ोन को फ़र्श की ओर करें, फिर जहाँ हमें खड़ा करना हो वहाँ टैप करें।', vLook: 'हम आपके सामने हैं। चारों ओर देखने के लिए फ़ोन घुमाएं।', vTap: 'हमें सुनने के लिए टैप करें।', vAgain: 'फिर से सुनें', vMove: 'हमें हटाएं', vDesk: 'हमें अपने घर बुलाने के लिए यह निमंत्रण अपने फ़ोन पर खोलें।',
    panoSound: 'हमारा संदेश सुनें', panoMute: 'म्यूट', vidSound: 'आवाज़ के साथ चलाएं', vidMute: 'म्यूट',
    calling: n => `${n} आपको कॉल कर रहे हैं`, answer: 'उठाएं', later: 'बाद में', playMsg: 'हमारा संदेश देखें',
    msgDone: 'अब हमें अपने घर में देखें', placeNow: 'हमें अपने कमरे में खड़ा करें', close: 'बंद करें',
    sampleNote: 'नमूना निमंत्रण। जगहें और फ़ोन नंबर काल्पनिक हैं।', noLink: 'यह निमंत्रण लिंक सक्रिय नहीं है। कृपया परिवार से पूछें।',
    days: n => `${n} दिन बाकी`, netErr: 'भेजा नहीं जा सका। इंटरनेट जांचकर फिर कोशिश करें।', locale: 'hi-IN'
  }
};

const $ = s => document.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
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
// Sample invite: each ceremony has its own décor, 360° view and outfits (files ev-<key>-*.{jpg,webp} shipped with the app)
const sampleScene = (k, who = ['mona', 'praneeth'], outfit = k) => ({
  backdrop: `ev-${k}-backdrop.jpg`, pano: `ev-${k}-360.jpg`, poster: `ev-${k}-couple.jpg`,
  people: who.map(n => ({ img: `ev-${outfit}-${n}.webp`, height: 1.72, name: n === 'mona' ? 'Mona' : 'Praneeth' }))
});
const SAMPLE = {
  portal: 'ev-pelli-couple.jpg', hero: 'ev-pelli-couple.jpg',
  // 15-second greeting (Telugu namaskaram, then English), streamed from the Higgsfield CDN
  greeting: { url: 'https://d8j0ntlcm91z4.cloudfront.net/user_3JRwDg6gkw1K6jBK8d5uDdNXMfC/hf_20261212_163622_accf59f1-e6f4-4824-bdfc-8706cd345ea0.mp4', poster: 'ev-pelli-couple.jpg' },
  // the same greeting filmed on green screen: they stand life-size in the guest's room and in each venue
  visit: 'https://d8j0ntlcm91z4.cloudfront.net/user_3JRwDg6gkw1K6jBK8d5uDdNXMfC/hf_20261212_174109_32e17cc5-5c5e-44d0-b434-c3373da7428a.mp4',
  scenes: {
    pellikoduku: sampleScene('pellikoduku', ['praneeth']),
    pellikuthuru: sampleScene('pellikuthuru', ['mona']),
    mehendi: sampleScene('mehendi'),
    pelli: sampleScene('pelli'),
    vindhu: { ...sampleScene('vindhu', ['mona', 'praneeth'], 'pelli') },   // same day, same outfits as the Pelli
    reception: sampleScene('reception'),
    satyanarayana: sampleScene('vratham')
  }
};
// A line-art icon for each ceremony, from its English name
const evIcon = e => {
  const n = (e?.name?.en || '').toLowerCase();
  return /haldi|nalugu|pellikoduku|pellikuthuru|pasupu/.test(n) ? 'i-haldi' : /mehendi|mehndi|sangeet/.test(n) ? 'i-mehendi'
    : /vindhu|bhojan|feast|lunch|dinner/.test(n) ? 'i-vindhu' : /reception/.test(n) ? 'i-reception'
    : /vrat|pooja|puja|satyanarayana/.test(n) ? 'i-vratham' : /pelli|wedding|muhurt|kalyan|vivah/.test(n) ? 'i-pelli' : 'bloom';
};
// The sample's events are matched to their scenes by the first word of the English name
const evKey = e => (e?.name?.en || '').toLowerCase().split(/[\s(·&]/)[0];
// Per-event scene: { backdrop, pano, poster, people: [{ img, height, name }], scene (prebuilt GLB) }
const eventScene = e => (e && ASSETS.eventScenes?.[e.id]) || (e && D?.sample ? SAMPLE.scenes[evKey(e)] : null) || null;
const greeting = () => ASSETS.greeting?.url ? ASSETS.greeting : (D?.sample ? SAMPLE.greeting : null);
// The AR scene for an event (or the invite's general scene): the producer's GLB if there is one, otherwise built here.
const sceneCache = {};
const sceneUrl = (ev = null) => sceneCache[(ev?.id || '_') + '|' + lang] ||= (async () => {  // the sign in the scene is in the guest's language
  const sc = eventScene(ev);
  const pre = await api.resolveAsset(sc ? sc.scene || '' : (own(ASSETS.scene) ? ASSETS.scene : ''));
  if (pre) return pre;
  const { buildScene, signLines } = await import('./scene-builder.js');
  let people = [], couple = null, backdrop = null, pic = null;
  if (sc) {
    people = await Promise.all((sc.people || []).map(async p => ({ ...p, img: await api.resolveAsset(p.img) })));
    backdrop = sc.backdrop ? await api.resolveAsset(sc.backdrop) : null;
    pic = sc.poster;
  } else {
    couple = own(ASSETS.couple) && ASSETS.coupleFull ? await api.resolveAsset(ASSETS.couple) : null;
    if ((ASSETS.people || []).length) people = await Promise.all(ASSETS.people.map(async p => ({ ...p, img: await api.resolveAsset(p.img) })));
  }
  pic = pic || greeting()?.poster || ASSETS.hero || ASSETS.couple;
  const portal = pic ? await api.resolveAsset(pic) : (D.sample ? SAMPLE.portal : null);
  const { glb } = await buildScene({ people, couple, backdrop, portal: portal || null, sign: signLines(D, lang, d => fmtDay(d + 'T12:00'), sc ? ev : null) });
  return URL.createObjectURL(await glb());
})();
const DEMO_TOKENS = [['sharma-7f3k', 'Sharma family'], ['rao-q8m2', 'Rao garu & family'], ['verma-2x9p', 'Verma ji']];
// The sample families' names in each language (a real family's name is shown as the hosts typed it)
const SAMPLE_NAMES = [
  { en: 'Sharma family', te: 'శర్మ కుటుంబం', hi: 'शर्मा परिवार' },
  { en: 'Rao garu & family', te: 'రావు గారు & కుటుంబం', hi: 'राव जी और परिवार' },
  { en: 'Verma ji', te: 'వర్మ గారు', hi: 'वर्मा जी' }];
const hhName = n => { const m = D?.sample && SAMPLE_NAMES.find(o => Object.values(o).includes(n)); return m ? m[lang] || m.en : tx(n); };

function stop(title, body) {
  $('#langs')?.setAttribute('hidden', '');
  document.querySelectorAll('body > section, #demo').forEach(n => n.remove());
  document.getElementById('top').insertAdjacentHTML('afterend', `<section class="band" id="stop"><div class="wrap"><h2 style="font-size:36px;color:var(--maroon)">${esc(title)}</h2><p class="lead">${body}</p></div></section>`);
}

async function boot() {
  const q = new URLSearchParams(location.search);
  const slug = (q.get('i') === 'ananya-karthik' ? 'mona-praneeth' : q.get('i')) || 'mona-praneeth'; // old demo links keep working
  let tok = q.get('h');
  if (!tok && slug === 'mona-praneeth' && !q.has('preview')) tok = DEMO_TOKENS[0][0];
  let r;
  try { r = await api.getInvite(slug, tok); }
  catch (e) { console.error(e); lang = store.get('aw-lang-' + slug) || 'en'; stop(L().loadFail, esc(L().loadFailMsg)); return; }
  lang = store.get('aw-lang-' + slug) || 'en';
  if (r.error) {
    const c = r.contact ? `${esc(r.contact.name?.en || '')} ${esc(r.contact.phone || '')}` : '';
    stop(r.error === 'not_live' ? L().notReady : L().noLink, r.error === 'not_live' ? esc(L().notReadyMsg) : c);
    return;
  }
  const c = r.invite.content;
  D = { ...c, id: r.invite.slug };
  H = r.household; PREVIEW = !!r.preview;
  events = r.events;
  ASSETS = r.invite.assets || {};
  const hero = own(ASSETS.hero || ASSETS.couple) ? await api.resolveAsset(ASSETS.hero || ASSETS.couple) : (c.sample ? SAMPLE.hero : '');
  if (hero) $('#hero-img').src = hero; else $('#hero .archwrap').remove();
  serverRsvp = r.rsvp;
  if (c.sample) {
    $('#demo-links').innerHTML = DEMO_TOKENS.map(([t, n]) => `<a href="?i=${encodeURIComponent(slug)}&h=${t}" data-n="${esc(n)}"${H.token === t ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join(' ');
  } else $('#demo').remove();
  if (PREVIEW) document.getElementById('top').insertAdjacentHTML('afterend', '<p id="pv" data-t="previewBar" style="margin:0;background:#f6e8e4;color:#6d3f43;text-align:center;padding:8px 16px;font-weight:500"></p>');
  lang = store.get('aw-lang-' + slug) || H.lang || c.defaultLang || 'en';
  document.querySelectorAll('#langs button').forEach(b => b.onclick = () => { lang = b.dataset.l; store.set('aw-lang-' + slug, lang); render(); window.dispatchEvent(new Event('aw-lang')); });
  setupRsvp();
  render();
  setupAr();
  setupGreeting();
  setupPano();
  const want = ({ vratham: 'satyanarayana', vratam: 'satyanarayana' })[q.get('ev')] || q.get('ev'); const wantEv = want && events.find(e => evKey(e) === want);
  if (wantEv) { const tryOpen = () => $('#mv-box model-viewer') ? switchArEvent(wantEv) : setTimeout(tryOpen, 300); tryOpen(); }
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
  $('#hello').textContent = l.dear(hhName(H.name));
  $('#credits').textContent = D.sample ? l.credits : '';
  document.querySelectorAll('#demo-links a').forEach(a => { a.textContent = hhName(a.dataset.n); });
  $('#demo')?.setAttribute('aria-label', l.sampleBar); $('#langs').setAttribute('aria-label', l.langLabel); $('#ar-evs').setAttribute('aria-label', l.cerLabel);
  const call = $('#call'); if (call) { call.setAttribute('aria-label', l.calling(tx(D.hosts))); call.querySelector('b').textContent = l.calling(tx(D.hosts)); $('#call-no').textContent = l.later; $('#call-yes').textContent = l.answer; }
  $('#blessing').textContent = tx(D.blessing);
  $('#headline').textContent = tx(D.headline);
  const days = Math.ceil((asDate(D.mainDate + 'T00:00') - Date.now()) / 864e5);
  $('#when').innerHTML = `<span>${esc(fmtDay(D.mainDate + 'T12:00'))}</span><span>${esc(tx(D.city))}</span>${days > 0 ? `<span>${esc(l.days(days))}</span>` : ''}`;
  $('#ev-lead').textContent = l.evLead(events.length);
  $('#ev-list').innerHTML = events.map(e => `
    <article class="ev" style="--c:${esc(e.color)}">
      <svg class="ic" aria-hidden="true"><use href="art.svg#${evIcon(e)}"/></svg>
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
  document.querySelectorAll('[data-ics]').forEach(b => b.onclick = () => downloadIcs(events.find(e => e.id === b.dataset.ics)));
  $('#rsvp-lead').textContent = l.rsvpLead(fmtDay(D.rsvpBy + 'T12:00'));
  $('#travel').textContent = tx(D.travel);
  $('#contact').innerHTML = D.contact ? `${esc(tx(D.contact.name))}<br><a href="tel:${esc((D.contact.phone || '').replace(/\s/g, ''))}">${esc(D.contact.phone || '')}</a>` : '';
  renderRsvp();
  const mvHot = document.getElementById('mv-hot'); if (mvHot) mvHot.textContent = arHot();
  const arGo = document.getElementById('ar-go'); if (arGo) arGo.textContent = l.seeAr;
}

function downloadIcs(e) {
  const z = s => asDate(s).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AstraWeave//Invite//EN', 'BEGIN:VEVENT',
    `UID:${D.id}-${e.id}@astraweave`, `DTSTAMP:${z(new Date(Date.now() + 19800000).toISOString().slice(0, 16))}`,
    `DTSTART:${z(e.start)}`, `DTEND:${z(e.end)}`,
    `SUMMARY:${tx(D.hosts)} · ${tx(e.name)}`, `LOCATION:${[tx(e.venue), e.address].filter(Boolean).join(', ').replace(/[,;]/g, m => '\\' + m)}`,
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
  $('#for').innerHTML = `<span>${l.forFam(esc(hhName(H.name)))} · ${esc(l.upTo(H.allowed))}</span><button type="button" id="not-you">${esc(l.notYou)}</button>`;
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
}
async function submitRsvp(ev) {
  ev.preventDefault();
  if (PREVIEW) { $('#rsvp-err').textContent = L().previewRsvp; return; }
  const l = L();
  draft.name = $('#f-name').value.trim(); draft.diet = $('#f-diet').value; draft.acc = $('#f-acc').value.trim(); draft.wa = $('#f-wa').checked;
  if (!draft.name) { $('#rsvp-err').textContent = l.errName; $('#f-name').focus(); return; }
  if (events.some(e => !draft.ev[e.id].s)) { $('#rsvp-err').textContent = l.errAns; return; }
  $('#rsvp-err').textContent = '';
  const btn = $('#rsvp-form button[type=submit]'); btn.disabled = true;
  try {
    const res = await api.submitRsvp(H.token, draft);
    if (res.error) { $('#rsvp-err').textContent = res.error === 'answers' ? l.errAns : res.error === 'name' ? l.errName : l.noLink; return; }
    serverRsvp = res; showDone(res, true);
  } catch (e) { console.error(e); $('#rsvp-err').textContent = l.netErr; }
  finally { btn.disabled = false; }
}
function showDone(rec, scroll = false) {
  const l = L();
  const line = e => { const v = rec.ev[e.id] || {}; return `<li><b>${esc(tx(e.name))}</b> — ${esc(v.s === 'yes' ? l.attending(v.n) : v.s === 'no' ? l.notAtt : l.tent)}</li>`; };
  $('#done').innerHTML = `<h3>${esc(l.doneH)}</h3><p>${esc(l.doneP)}</p><ul>${events.map(line).join('')}</ul><button class="btn" id="re-edit" style="color:var(--ivory)">${esc(l.edit)}</button>`;
  $('#done').hidden = false; $('#rsvp-form').hidden = true;
  if (scroll) $('#done').scrollIntoView({ behavior: 'smooth', block: 'center' });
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
  const list = events.filter(e => eventScene(e));
  arEv = list.find(e => evKey(e) === 'pelli') || list[0] || null;
  drawArEvents(list);
  const mv = document.createElement('model-viewer');
  Object.entries({
    src: await sceneUrl(arEv), alt: tx(D.hosts), ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-placement': 'floor', 'ar-scale': 'fixed',
    'camera-controls': '', 'touch-action': 'pan-y', 'camera-orbit': '0deg 80deg 7.4m', 'camera-target': '0.2m 1.1m 0m', 'field-of-view': '32deg',
    'shadow-intensity': '1', 'shadow-softness': '0.8', exposure: '0.9', 'environment-image': 'neutral', 'auto-rotate': '', 'auto-rotate-delay': '2500', 'rotation-per-second': '12deg',
    'interaction-prompt': 'none', 'xr-environment': ''
  }).forEach(([k, v]) => mv.setAttribute(k, v));
  mv.innerHTML = `<span slot="ar-button" hidden></span>
    <div slot="hotspot-title" data-position="0 2.45 -0.5" data-normal="0 0 1" id="mv-hot" style="background:#fffdfaee;color:#7a4e52;padding:6px 14px;border-radius:999px;font:500 14px var(--body);border:1px solid #ead2cd;white-space:nowrap;pointer-events:none">${esc(arHot())}</div>
    <div slot="progress-bar"></div>`;
  const go = document.createElement('button');
  go.className = 'btn primary'; go.id = 'ar-go'; go.textContent = L().seeAr;
  go.onclick = async () => {
    const g = greeting();
    // The visit: their green-screen greeting, standing life-size in the guest's room and speaking
    if (visitVideo() && (IOS || /Android/i.test(navigator.userAgent) || matchMedia('(pointer:coarse)').matches)) { startHomeVisit(mv); return; }
    if (!mv.canActivateAR) { $('#ar-note').textContent = L().arNo; $('#qr-wrap').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (g && IOS) { playGreeting({ then: () => mv.activateAR(), thenLabel: L().placeNow }); return; } // Quick Look can't play video
    if (g) await startPortalVideo(mv, g);
    mv.activateAR();
  };
  mv.addEventListener('ar-status', e => { if (e.detail.status === 'not-presenting') { stopPortalAudio(); const snd = $('#mv-snd'); if (snd) snd.textContent = '🔊 ' + L().vidSound; } });
  mv.addEventListener('load', () => { $('#mv-ph') && $('#mv-ph').remove(); });
  // Every scene's board plays the greeting (muted) in the 3D view; the sound button plays it with audio
  mv.addEventListener('load', () => previewVideo(mv));
  if (greeting()) {
    const snd = document.createElement('button'); snd.type = 'button'; snd.className = 'btn small'; snd.id = 'mv-snd'; snd.textContent = '🔊 ' + L().vidSound;
    snd.onclick = async () => { if (portalAudio) { stopPortalAudio(); snd.textContent = '🔊 ' + L().vidSound; return; } await startPortalVideo(mv, greeting()); snd.textContent = '🔇 ' + L().vidMute; };
    $('#mv-box').append(snd);
  }
  mv.addEventListener('error', () => { $('#mv-ph') && ($('#mv-ph').textContent = L().arNo); });
  mv.addEventListener('ar-status', e => { if (e.detail.status === 'failed') $('#ar-note').textContent = L().arNo; });
  $('#mv-box').append(mv, go);
}

// One AR scene per ceremony: tabs above the viewer switch the décor, outfits and board
let arEv = null;
const shortName = e => tx(e?.name || '').split(' · ')[0];
const arHot = () => arEv ? shortName(arEv) : L().arHot;
function drawArEvents(list = events.filter(e => eventScene(e))) {
  const box = $('#ar-evs'); if (!box) return;
  box.hidden = list.length < 2;
  box.innerHTML = list.map(e => `<button type="button" class="evtab" data-ev="${esc(e.id)}" aria-pressed="${arEv && arEv.id === e.id}" style="--c:${esc(e.color || '#b8893a')}">${esc(shortName(e))}</button>`).join('');
  $$('[data-ev]', box).forEach(b => b.onclick = () => switchArEvent(events.find(e => e.id === b.dataset.ev)));
}
async function switchArEvent(e) {
  const mv = $('#mv-box model-viewer'); if (!mv || !e || arEv?.id === e.id) return;
  arEv = e; drawArEvents(); stopPortalAudio();
  const snd = $('#mv-snd'); if (snd) snd.textContent = '🔊 ' + L().vidSound;
  const hot = $('#mv-hot'); if (hot) hot.textContent = arHot();
  $('#mv-box').classList.add('busy');
  try { mv.src = await sceneUrl(e); } finally { $('#mv-box').classList.remove('busy'); }
}

// ---------------- Greeting video ----------------
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let greetUrl = null, portalAudio = null;
async function greetingSrc() { return greetUrl ||= await api.resolveAsset(greeting().url); }

function setupGreeting() {
  const g = greeting(); if (!g) return;
  const acts = $('#hero .acts');
  acts.insertAdjacentHTML('afterbegin', `<button class="btn primary" id="g-play" type="button">▶ ${esc(L().playMsg)}</button>`);
  $('#g-play').onclick = () => playGreeting({});
  const key = 'aw-greeted-' + D.id + '-' + H.token;
  if (!store.get(key) && !PREVIEW) setTimeout(async () => {
    const poster = await api.resolveAsset(g.poster || ASSETS.hero || '') || $('#hero-img').src;
    document.body.insertAdjacentHTML('beforeend', `<div id="call" role="dialog" aria-label="${esc(L().calling(tx(D.hosts)))}">
      <img src="${esc(poster)}" alt=""><b>${esc(L().calling(tx(D.hosts)))}</b>
      <div class="row"><button class="btn" id="call-no" type="button">${esc(L().later)}</button><button class="btn primary" id="call-yes" type="button">${esc(L().answer)}</button></div></div>`);
    store.set(key, 1);
    $('#call-no').onclick = () => $('#call').remove();
    $('#call-yes').onclick = () => { $('#call').remove(); playGreeting({}); };
  }, 1400);
}

async function playGreeting({ then, thenLabel }) {
  const src = await greetingSrc();
  document.body.insertAdjacentHTML('beforeend', `<div id="gv" role="dialog"><video playsinline controls autoplay src="${esc(src)}"></video>
    <div class="row"><button class="btn" id="gv-x" type="button">${esc(L().close)}</button>
    <button class="btn primary" id="gv-next" type="button">${esc(thenLabel || L().msgDone)}</button></div></div>`);
  const v = $('#gv video'); v.play().catch(() => {});
  const close = () => { v.pause(); $('#gv')?.remove(); };
  $('#gv-x').onclick = close;
  $('#gv-next').onclick = () => { close(); if (then) then(); else document.getElementById('ar').scrollIntoView({ behavior: 'smooth' }); };
}

// The green-screen greeting used for the visit (the producer marks an upload as green-screen; the sample has one)
const visitVideo = () => ASSETS.greeting?.keyed ? ASSETS.greeting.url : (!ASSETS.greeting?.url && D?.sample ? SAMPLE.visit : null);
async function startHomeVisit(mv) {
  try {
    const [{ startVisit }, { boardCanvas, signLines }] = await Promise.all([import('./ar.js'), import('./scene-builder.js')]);
    const sc = eventScene(arEv), pic = sc?.poster || greeting()?.poster || ASSETS.hero;
    const photo = pic ? await new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); api.resolveAsset(pic).then(u => { i.src = u; }); }) : null;
    const card = boardCanvas(signLines(D, lang, d => fmtDay(d + 'T12:00'), sc ? arEv : null), undefined, photo);
    stopPortalAudio();
    await startVisit({ video: await api.resolveAsset(visitVideo()), card, L: L(), onRsvp: () => document.getElementById('rsvp').scrollIntoView({ behavior: 'smooth' }),
      onFail: () => { $('#ar-note').textContent = L().arNo; mv.canActivateAR && mv.activateAR(); } });
  } catch (e) { console.error(e); mv.canActivateAR && mv.activateAR(); }
}
async function previewVideo(mv) {
  const g = greeting(); if (!g) return;
  try {
    const m = mv.model?.materials.find(x => x.name === 'portal'); if (!m) return;
    const t = await mv.createVideoTexture(await greetingSrc()); m.pbrMetallicRoughness.baseColorTexture.setTexture(t);
  } catch (e) { console.warn('greeting preview', e); }
}
// Android WebXR: the greeting plays on the board's screen in the guest's room, with sound.
async function startPortalVideo(mv, g) {
  try {
    const src = await greetingSrc();
    const m = mv.model?.materials.find(x => x.name === 'portal');
    if (m) { const t = await mv.createVideoTexture(src); m.pbrMetallicRoughness.baseColorTexture.setTexture(t); }
    stopPortalAudio();
    portalAudio = Object.assign(document.createElement('video'), { src, playsInline: true, loop: true });
    portalAudio.style.display = 'none'; document.body.appendChild(portalAudio);
    await portalAudio.play();
  } catch (e) { console.warn('greeting in AR', e); }
}
function stopPortalAudio() { if (portalAudio) { portalAudio.pause(); portalAudio.remove(); portalAudio = null; } }

// ---------------- 360° venue ----------------
function panoScenes() {
  const mine = new Set(events.map(e => e.id));
  // One 360° view per ceremony the household is invited to, with a pin for that ceremony
  const perEvent = events.map(e => ({ e, sc: eventScene(e) })).filter(x => x.sc?.pano)
    .map(({ e, sc }) => ({ url: sc.pano, name: e.name, hotspots: [{ event: e.id, x: sc.pinX ?? 0.5, y: sc.pinY ?? 0.56 }] }));
  // Plus any extra 360° photos the producer uploaded, with pins placed by hand
  const extra = (ASSETS.panos || []).map(s => ({ ...s, hotspots: (s.hotspots || []).filter(h => mine.has(h.event)) }));
  return perEvent.concat(extra);
}
function setupPano() {
  const scenes = panoScenes();
  if (!scenes.length) { $('#pano').remove(); return; }
  $('#p-go').onclick = async () => {
    const host = $('#pano-host'); host.innerHTML = '';
    try {
      const { mountPano } = await import('./pano.js');
      const resolved = await Promise.all(scenes.map(async s => ({ ...s, url: await api.resolveAsset(s.url) })));
      const g = greeting();
      pano = await mountPano(host, {
        scenes: resolved, L, video: g ? await greetingSrc() : null, visit: visitVideo() ? await api.resolveAsset(visitVideo()) : null,
        label: h => tx(events.find(e => e.id === h.event)?.name || '').split(' · ')[0],
        sceneName: s => tx(s.name).split(' · ')[0],
        onHotspot: id => showPanoEvent(events.find(e => e.id === id))
      });
    } catch (e) { console.error(e); host.innerHTML = `<div class="cover"><span>${esc(L().w3dNoGl)}</span></div>`; }
  };
}
let pano = null;
function showPanoEvent(e) {
  if (!e) return;
  const box = $('#pano-sheet');
  box.innerHTML = `<button class="x" type="button" aria-label="${esc(L().close)}">×</button><h3>${esc(tx(e.name))}</h3>
    <p><b>${esc(fmtDay(e.start))}</b><br>${esc(fmtTime(e.start))} – ${esc(fmtTime(e.end))}</p><p>${esc(tx(e.venue))}</p>
    <p>${esc(L().dress)}: ${esc(tx(e.dress))}</p><p style="margin-top:10px"><a class="btn primary" href="#rsvp">${esc(L().rsvpNow)}</a></p>`;
  if (box.parentElement !== $('#pano-host')) $('#pano-host').appendChild(box);
  box.hidden = false; box.querySelector('.x').onclick = () => { box.hidden = true; };
}
window.addEventListener('aw-lang', async () => {
  drawArEvents(); const hot = $('#mv-hot'); if (hot) hot.textContent = arHot(); if (pano) pano.refresh();
  const b = $('#g-play'); if (b) b.textContent = '▶ ' + L().playMsg;
  const snd = $('#mv-snd'); if (snd) snd.textContent = (portalAudio ? '🔇 ' + L().vidMute : '🔊 ' + L().vidSound);
  const mv = $('#mv-box model-viewer');   // rebuild the 3D scene so the ceremony sign changes language too
  if (mv && mv.src) { const want = await sceneUrl(arEv); if (mv.src !== want) mv.src = want; }
});

boot();
