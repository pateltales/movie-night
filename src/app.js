import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
const auth = getAuth(app);

const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: u?.providerData?.map(p => ({ providerId: p.providerId, email: p.email })) || []
    }
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  return errInfo;
}

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};
const key = n => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ');
const hexOk = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : null;
const safeUrl = u => typeof u === 'string' && /^https:\/\/.{1,490}$/i.test(u) ? u : '';
const imdbV = v => { const n = Number(v); return v != null && v !== '' && n > 0 && n <= 10 ? n.toFixed(1) : null; };
const rtV = v => { if (v == null || v === '') return null; const n = Math.round(Number(String(v).replace('%', ''))); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null; };
const hashStr = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return Math.abs(h); };
const hue = s => hashStr(s) % 360;

function lum(hex) {
  const m = hexOk(hex);
  if (!m) return 0.12;
  const r = parseInt(m.slice(1, 3), 16) / 255;
  const g = parseInt(m.slice(3, 5), 16) / 255;
  const b = parseInt(m.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const STAR_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z"/></svg>`;
const TOMATO_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="14" r="8"/><path d="M12 6c0-2 2-3 4-3M12 6c0-2-2-3-4-3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>`;

const meta = m => {
  const i = imdbV(m.imdb), r = rtV(m.rt);
  return `<span class="meta2">${m.genre ? `<span class="gen">${esc(m.genre)}</span>` : ''}${i ? `<span class="i" title="IMDb rating">${STAR_SVG} ${i}</span>` : ''}${r !== null ? `<span class="t" title="Rotten Tomatoes">${TOMATO_SVG} ${r}%</span>` : ''}</span>`;
};

let currentUser = null;
let authReady = false;
let ev = null;
let evId = null;
let recs = [];
let votes = [];
let unsubs = [];
let mineUnsub = null;
let myEvents = [];
let lastWin = null;
let spinning = false;
let results = [];
let vphVal = null;
let filterPerson = null;
let sortMode = 'added';
let confirmReset = false;

/* ---------- Theme switcher ---------- */
const SUN_ICO = `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>`;
const MOON_ICO = `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>`;
function effectiveTheme() {
  const d = document.documentElement.dataset.theme;
  if (d === 'light' || d === 'dark') return d;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function syncThemeBtn() {
  const cur = effectiveTheme();
  $('#themeIco').innerHTML = cur === 'dark' ? SUN_ICO : MOON_ICO;
  $('#themeLbl').textContent = cur === 'dark' ? 'Light' : 'Dark';
  $('#themeBtn').setAttribute('aria-label', cur === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
}
$('#themeBtn').onclick = () => {
  const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  store.set('mn-theme', next);
  syncThemeBtn();
};
syncThemeBtn();

/* ---------- Toast ---------- */
let tt;
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => { t.hidden = true; }, 3400);
}

/* ---------- Auth Helpers (127.0.0.1 guard + embedded fallback) ---------- */
function standaloneUrl() {
  const u = new URL(window.location.href);
  if (u.hostname === '127.0.0.1') u.hostname = 'localhost';
  return u.toString();
}

function showAuthFallback(container, reason) {
  if (!container) return;
  container.hidden = false;
  container.innerHTML = `<span>${esc(reason)}</span>
    <a class="btn yel sm-btn" href="${esc(standaloneUrl())}" target="_blank" rel="noopener noreferrer">Open in Browser to Sign In</a>`;
}

async function ensureSignedIn(fallbackContainer) {
  if (auth.currentUser) return auth.currentUser;
  const u = new URL(window.location.href);
  if (u.hostname === '127.0.0.1') {
    u.hostname = 'localhost';
    window.location.replace(u.toString());
    return null;
  }
  try {
    const cred = await signInWithPopup(auth, new GoogleAuthProvider());
    if (fallbackContainer) fallbackContainer.hidden = true;
    return cred.user;
  } catch (err) {
    const code = err?.code || '';
    if (
      window.self !== window.top ||
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      showAuthFallback(
        fallbackContainer,
        code === 'auth/unauthorized-domain'
          ? 'Sign-in is still activating for this domain—wait a moment and reload, or open in a standalone tab.'
          : 'Sign-in popups can be blocked inside embedded previews. Open in a full browser tab to continue.'
      );
    } else {
      toast('Could not sign in: ' + (err?.message || 'please try again.'));
    }
    return null;
  }
}

$('#signInBtn').onclick = () => ensureSignedIn(evId ? $('#joinAuthFallback') : $('#homeAuthFallback'));
$('#joinSignInBtn').onclick = () => ensureSignedIn($('#joinAuthFallback'));
$('#signOutBtn').onclick = async () => {
  await signOut(auth);
  toast('Signed out.');
};

/* ---------- Poster generator (real artwork with graceful typographic fallback) ---------- */
function typoPoster(m) {
  const h = hue(m.title || '');
  const variant = hashStr((m.title || '') + (m.year || '')) % 4;
  const c = Array.isArray(m.colors) ? m.colors : [];
  let a = hexOk(c[0]) || `hsl(${h} 48% 22%)`;
  let b = hexOk(c[1]) || '#fff6ee';
  const ac = hexOk(c[2]) || `hsl(${(h + 38) % 360} 82% 56%)`;
  if (hexOk(a) && lum(a) > 0.55) a = `hsl(${h} 46% 22%)`;
  if (hexOk(b) && lum(b) < 0.45) b = '#fff6ee';
  const y = /^\d{4}$/.test(String(m.year)) ? m.year : '';
  return `<div class="poster v${variant}" style="--a:${a};--b:${b};--c:${ac}">
    <span class="p-art" aria-hidden="true"></span>
    <span class="p-grain" aria-hidden="true"></span>
    <div class="poster-top">
      <span class="g">${esc(m.genre || 'Feature Film').replace(/-/g, '&#8209;')}</span>
      ${y ? `<span class="y">${y}</span>` : ''}
    </div>
    <div class="poster-mid">
      <b>${esc(m.title)}</b>
      <span class="p-rule" aria-hidden="true"></span>
    </div>
    <span class="d">${m.director ? 'Dir. ' + esc(m.director) : 'Cinema Selection'}</span>
  </div>`;
}

function poster(m) {
  const img = safeUrl(m.posterUrl);
  if (!img) return typoPoster(m);
  const h = hue(m.title || '');
  const c = Array.isArray(m.colors) ? m.colors : [];
  const a = hexOk(c[0]) || `hsl(${h} 48% 22%)`;
  const b = hexOk(c[1]) || '#fff6ee';
  const ac = hexOk(c[2]) || `hsl(${(h + 38) % 360} 82% 56%)`;
  return `<div class="poster has-img" style="--a:${a};--b:${b};--c:${ac}">
    <img class="poster-img" src="${esc(img)}" alt="${esc(m.title)} poster" loading="lazy" data-fallback-title="${esc(m.title)}">
  </div>`;
}

/* Fallback broken poster images to typographic artwork */
document.addEventListener('error', e => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('poster-img')) return;
  const wrap = img.closest('.poster');
  if (!wrap) return;
  const title = img.dataset.fallbackTitle || 'Feature Film';
  wrap.outerHTML = typoPoster({ title });
}, true);

/* ---------- Home ---------- */
const pv = () => {
  $('#pvName').textContent = $('#eName').value.trim() || 'Friday horror night';
  const v = $('#eVoters').value, p = $('#ePer').value;
  $('#pvMeta').textContent = `${v} friend${v == 1 ? '' : 's'} · ${p} pick${p == 1 ? '' : 's'} each`;
};
document.querySelectorAll('.step button[data-t]').forEach(b => {
  b.onclick = () => {
    const i = $('#' + b.dataset.t);
    i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 0) + +b.dataset.d));
    pv();
  };
});
['eName', 'eVoters', 'ePer'].forEach(id => $('#' + id).addEventListener('input', pv));

function renderMine() {
  $('#mine').hidden = !myEvents.length;
  $('#mineList').innerHTML = myEvents
    .slice(0, 10)
    .map(m => `<a class="mine-stub" href="?e=${esc(m.id)}" data-ev="${esc(m.id)}"><span>${esc(m.name)}</span><span class="arr" aria-hidden="true">→</span></a>`)
    .join('');
}

$('#mineList').addEventListener('click', e => {
  const a = e.target.closest('[data-ev]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  goEvent(a.dataset.ev);
});

$('#cf').onsubmit = async e => {
  e.preventDefault();
  const name = $('#eName').value.trim().slice(0, 80);
  const voters = Math.max(2, Math.min(30, +$('#eVoters').value || 2));
  const perHead = Math.max(1, Math.min(10, +$('#ePer').value || 1));
  if (!name) return $('#eName').focus();

  $('#cBtn').disabled = true;
  $('#cMsg').textContent = '';
  const user = await ensureSignedIn($('#homeAuthFallback'));
  if (!user) {
    $('#cBtn').disabled = false;
    return;
  }

  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const rand = crypto.getRandomValues(new Uint8Array(12));
  const id = Array.from(rand, b => chars[b % chars.length]).join('');
  const payload = {
    name,
    voters,
    perHead,
    votesPerHead: Math.min(2, voters, 8),
    adminId: user.uid,
    adminName: String(user.displayName || 'Host').slice(0, 60),
    phase: 'collect',
    winner: null,
    createdAt: Date.now()
  };

  try {
    await setDoc(doc(db, 'events', id), payload);
    $('#eName').value = '';
    pv();
    goEvent(id);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `events/${id}`);
    $('#cMsg').textContent = 'Could not create the session. Please try again.';
  }
  $('#cBtn').disabled = false;
};

/* ---------- Event ---------- */
const isHost = () => Boolean(ev && currentUser && ev.adminId === currentUser.uid);
const whoName = () => $('#who').value.trim();
const people = () => {
  const m = new Map();
  for (const r of recs) {
    const k = r.byId || key(r.by);
    if (!m.has(k)) m.set(k, { key: k, name: r.by, n: 0 });
    m.get(k).n++;
  }
  return [...m.values()];
};
const linkFor = () => `${window.location.origin}${window.location.pathname}?e=${evId}`;

function stopEventListeners() {
  unsubs.forEach(u => { try { u(); } catch {} });
  unsubs = [];
  ev = null;
  recs = [];
  votes = [];
  lastWin = null;
  spinning = false;
  filterPerson = null;
  confirmReset = false;
}

function attachEventListeners(id) {
  stopEventListeners();
  if (!currentUser) {
    $('#evPhase').textContent = 'You’re invited';
    $('#evName').textContent = 'Movie Night Session';
    $('#evMeta').textContent = 'Sign in with Google to join the room';
    $('#evBar').hidden = true;
    $('#invite').hidden = true;
    $('#joinBand').hidden = false;
    $('#stage').hidden = true;
    $('#pickBand').hidden = true;
    $('#wallBand').hidden = true;
    $('#hostBand').hidden = true;
    if (window.self !== window.top) {
      showAuthFallback($('#joinAuthFallback'), 'Embedded previews may block Google popups.');
    }
    return;
  }

  $('#joinBand').hidden = true;
  $('#evBar').hidden = false;
  $('#wallBand').hidden = false;
  $('#evName').textContent = 'Loading…';
  $('#evMeta').textContent = '';

  const defaultName = store.get('mn-name') || (currentUser.displayName ? currentUser.displayName.split(' ')[0] : '');
  if (!$('#who').value) $('#who').value = defaultName.slice(0, 40);

  const loadTimer = setTimeout(() => {
    if (!ev) $('#evMeta').textContent = 'Still loading… check your connection.';
  }, 10000);

  unsubs.push(onSnapshot(
    doc(db, 'events', id),
    snap => {
      clearTimeout(loadTimer);
      if (!snap.exists()) {
        $('#evPhase').textContent = 'Not found';
        $('#evName').textContent = 'Session not found';
        $('#evMeta').textContent = 'Check the link, or ask the host for a new one.';
        $('#evBar').hidden = true;
        $('#pickBand').hidden = true;
        $('#wallBand').hidden = true;
        $('#hostBand').hidden = true;
        return;
      }
      ev = snap.data();
      render();
    },
    err => {
      clearTimeout(loadTimer);
      handleFirestoreError(err, OperationType.GET, `events/${id}`);
      $('#evMeta').textContent = 'Could not load this session.';
    }
  ));

  unsubs.push(onSnapshot(
    collection(db, 'events', id, 'recs'),
    snap => {
      recs = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.at || 0) - (b.at || 0));
      render();
    },
    err => handleFirestoreError(err, OperationType.LIST, `events/${id}/recs`)
  ));

  unsubs.push(onSnapshot(
    collection(db, 'events', id, 'votes'),
    snap => {
      votes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      render();
    },
    err => handleFirestoreError(err, OperationType.LIST, `events/${id}/votes`)
  ));
}

function openEvent(id) {
  evId = id;
  $('#vHome').hidden = true;
  $('#vEvent').hidden = false;
  $('#newEvLink').hidden = false;
  window.scrollTo(0, 0);
  $('#stubSerial').textContent = 'NO. ' + id.slice(-4).toUpperCase();
  $('#results').innerHTML = '';
  $('#manual').hidden = true;
  $('#q').value = '';
  if (authReady) attachEventListeners(id);
}

function sortedRecs(list, counts, showT) {
  const arr = [...list];
  if (showT && sortMode === 'added') {
    arr.sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0) || (a.at || 0) - (b.at || 0));
    return arr;
  }
  if (sortMode === 'imdb') arr.sort((a, b) => (Number(b.imdb) || -1) - (Number(a.imdb) || -1));
  else if (sortMode === 'rt') arr.sort((a, b) => (b.rt ?? -1) - (a.rt ?? -1));
  else if (sortMode === 'year') arr.sort((a, b) => (b.year || 0) - (a.year || 0));
  else if (sortMode === 'title') arr.sort((a, b) => String(a.title).localeCompare(String(b.title)));
  return arr;
}

function tally() {
  const recIds = new Set(recs.map(r => r.id));
  const c = {};
  for (const v of votes) {
    for (const id of v.picks || []) {
      if (recIds.has(id)) c[id] = (c[id] || 0) + 1;
    }
  }
  return c;
}

function render() {
  if (!ev || !currentUser) return;
  const ps = people();
  const done = ps.filter(p => p.n >= ev.perHead).length;
  const total = ev.voters * ev.perHead;
  const activeVoters = votes.filter(v => (v.picks || []).length).length;
  const pct = Math.min(100, Math.round(ev.phase === 'vote' ? (activeVoters / ev.voters) * 100 : (recs.length / total) * 100));

  const winMovie = ev.winner ? (recs.find(r => r.id === ev.winner.id) || ev.winner) : null;
  const freshSpin = Boolean(
    ev.winner &&
    winMovie &&
    !spinning &&
    lastWin !== ev.winner.at &&
    Date.now() - ev.winner.at < 15000 &&
    lastWin !== null &&
    ev.winner.method === 'random'
  );
  const hideWinNow = spinning || freshSpin;

  $('#evBar').hidden = false;
  $('#wallBand').hidden = false;
  $('#evName').textContent = ev.name;
  $('#evPhase').textContent = ev.phase === 'vote'
    ? 'Voting is open'
    : hideWinNow
      ? 'Drawing tonight’s feature'
      : ev.winner
        ? "Tonight's feature"
        : 'Now collecting picks';
  $('#evMeta').textContent = `${ev.voters} friend${ev.voters == 1 ? '' : 's'} · ${ev.perHead} pick${ev.perHead == 1 ? '' : 's'} each`;
  $('#evProg').textContent = ev.phase === 'vote'
    ? `${activeVoters} of ${ev.voters} people have voted`
    : `${done} of ${ev.voters} friends finished · ${recs.length} of ${total} movies in`;
  $('#evPct').textContent = pct + '%';
  $('#evTrack').style.width = pct + '%';

  $('#invite').hidden = !isHost();
  $('#invLink').textContent = linkFor();

  const n = whoName();
  const mineN = recs.filter(r => r.byId === currentUser.uid).length;
  const open = ev.phase === 'collect' && !ev.winner;
  $('#pickBand').hidden = !open && ev.phase !== 'vote';
  $('#sf').hidden = $('#results').hidden = !open;
  $('#manual').hidden = !open || !$('#manual').innerHTML;
  $('#pickH').textContent = ev.phase === 'vote' ? 'Cast your votes on the poster wall below' : 'Find a movie to recommend';

  const myVote = votes.find(v => v.id === currentUser.uid);
  const usedV = (myVote?.picks || []).length;
  const totalPips = ev.phase === 'vote' ? ev.votesPerHead : ev.perHead;
  const usedPips = !n ? 0 : ev.phase === 'vote' ? usedV : Math.min(mineN, ev.perHead);
  $('#left').textContent = !n
    ? 'Enter your name on your ticket to start.'
    : ev.phase === 'vote'
      ? `${usedV} of ${ev.votesPerHead} vote${ev.votesPerHead == 1 ? '' : 's'} cast`
      : mineN >= ev.perHead
        ? `All ${ev.perHead} pick${ev.perHead == 1 ? '' : 's'} pinned. Thanks, ${n}!`
        : `${ev.perHead - mineN} of ${ev.perHead} pick${ev.perHead == 1 ? '' : 's'} remaining`;
  $('#pips').innerHTML = n && totalPips <= 10
    ? Array.from({ length: totalPips }, (_, i) => `<span class="pip${i < usedPips ? ' used' : ''}"></span>`).join('')
    : '';
  $('#sMsg').hidden = ev.phase === 'vote';

  if (filterPerson && !ps.some(p => p.key === filterPerson)) filterPerson = null;
  $('#people').innerHTML = ps.length
    ? `<button type="button" class="pchip${!filterPerson ? ' active' : ''}" data-filter="">All <span class="cnt">${recs.length}</span></button>` +
      ps.map(p => `<button type="button" class="pchip${p.n >= ev.perHead ? ' ok' : ''}${filterPerson === p.key ? ' active' : ''}" data-filter="${esc(p.key)}">${esc(p.name)} <span class="cnt">${p.n}/${ev.perHead}</span></button>`).join('')
    : '';

  const counts = tally();
  const max = Math.max(1, ...Object.values(counts));
  const showT = Boolean(ev.winner && ev.winner.method === 'vote');
  const winId = hideWinNow ? null : (ev.winner && ev.winner.id);
  $('#wallTools').hidden = recs.length < 2;
  $('#wallH').textContent = recs.length ? `Recommendations (${recs.length})` : 'Recommendations';

  const visible = sortedRecs(
    filterPerson ? recs.filter(r => (r.byId || key(r.by)) === filterPerson) : recs,
    counts,
    showT
  );
  $('#wall').innerHTML = visible.length ? visible.map(r => {
    const mineV = (myVote?.picks || []).includes(r.id);
    const canX = open && (isHost() || r.byId === currentUser.uid);
    const isWin = r.id === winId;
    const vc = counts[r.id] || 0;
    return `<article class="rec${isWin ? ' win' : ''}">
      ${isWin ? `<span class="win-ribbon">Winner</span>` : ''}
      ${poster(r)}
      <div class="cap"><strong>${esc(r.title)}</strong>${r.year ? `<span class="mut mono sm">${esc(r.year)}</span>` : ''}</div>
      ${meta(r)}
      <div class="from"><span>by</span><span class="who-tag">${esc(r.by)}</span>${canX ? `<button type="button" class="x" data-del="${esc(r.id)}">Remove</button>` : ''}</div>
      ${ev.phase === 'vote' ? `<button type="button" class="vote${mineV ? ' on' : ''}" data-vote="${esc(r.id)}" aria-pressed="${mineV}">${mineV ? '✓ Voted' : 'Vote for this'}</button>` : ''}
      ${showT ? `<div class="tally-wrap"><div class="tally" title="${vc} votes"><i style="width:${(vc / max) * 100}%"></i></div><div class="sm mut mono">${vc} vote${vc == 1 ? '' : 's'}</div></div>` : ''}
    </article>`;
  }).join('') : `<div class="empty">
    <span class="empty-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>
    </span>
    <strong>The poster wall is empty</strong>
    <span class="sm">Search for a film above to pin the first recommendation, then share the invite link.</span>
  </div>`;

  renderHost(done);
  if (ev.winner && !spinning) {
    if (winMovie && lastWin !== ev.winner.at) {
      lastWin = ev.winner.at;
      freshSpin ? reel(winMovie) : showWin(winMovie);
    }
  } else if (!ev.winner) {
    $('#stage').hidden = true;
    lastWin = lastWin ?? 0;
  }
}

function showWin(w) {
  $('#stage').hidden = false;
  const counts = tally();
  const vc = counts[w.id] || 0;
  const sub = ev.winner.method === 'vote'
    ? (ev.winner.tie ? `Won a tie-breaker draw with ${vc} vote${vc == 1 ? '' : 's'}.` : `Won the group vote with ${vc} vote${vc == 1 ? '' : 's'}.`)
    : 'Selected by random reel draw.';
  $('#stageIn').innerHTML = `
    <div class="stage-kicker win-reveal">${ev.winner.method === 'vote' ? '★ The Vote Is In ★' : '★ Tonight’s Feature ★'}</div>
    <div class="stage-poster-frame win-reveal">${poster(w)}</div>
    <h2 class="win-reveal">${esc(w.title)}${w.year ? ' (' + esc(w.year) + ')' : ''}</h2>
    ${meta(w)}
    <div class="from"><span>recommended by</span><span class="who-tag">${esc(w.by)}</span></div>
    <div class="stage-sub">${esc(sub)}</div>`;
}

function reel(w) {
  const pool = recs.length ? recs : [w];
  spinning = true;
  $('#stage').hidden = false;
  const box = $('#stageIn');
  box.classList.add('reel');
  const steps = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 22;
  let i = 0;
  const tick = () => {
    if (i >= steps) {
      box.classList.remove('reel');
      spinning = false;
      render();
      showWin(w);
      $('#stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const r = pool[(i * 7 + 3) % pool.length];
    box.innerHTML = `
      <div class="stage-kicker">Rolling the 35mm reel…</div>
      <div class="stage-poster-frame">${poster(r)}</div>
      <h2>${esc(r.title)}</h2>`;
    i++;
    setTimeout(tick, 58 + i * i * 1.55);
  };
  $('#stage').scrollIntoView({ behavior: 'smooth', block: 'center' });
  tick();
}

function renderHost(done) {
  $('#hostBand').hidden = !isHost();
  if (!isHost()) return;
  const allIn = done >= ev.voters;
  const hasRecs = recs.length > 0;
  let msg, acts = '', badge = 'Collecting picks';
  if (ev.winner) {
    badge = 'Feature selected';
    msg = 'Tonight’s movie is locked in. Reopen picks anytime—all recommendations stay on the wall.';
    acts = confirmReset
      ? `<button type="button" class="btn yel" data-h="reset-ok">Confirm start over</button><button type="button" class="btn alt" data-h="reset-no">Keep winner</button>`
      : `<button type="button" class="btn alt" data-h="reset">Start over</button>`;
  } else if (ev.phase === 'vote') {
    badge = 'Voting live';
    const votedN = votes.filter(v => (v.picks || []).length).length;
    msg = `${votedN} of ${ev.voters} people have voted (up to ${ev.votesPerHead} vote${ev.votesPerHead == 1 ? '' : 's'} each). Close the vote to reveal the winner; ties are broken at random.`;
    acts = `<button type="button" class="btn yel" data-h="close">Close vote &amp; reveal</button>
      ${confirmReset
        ? `<button type="button" class="btn" data-h="reset-ok">Confirm cancel vote</button><button type="button" class="btn alt" data-h="reset-no">Keep voting</button>`
        : `<button type="button" class="btn alt" data-h="reset">Cancel vote</button>`}`;
  } else {
    badge = allIn ? 'Ready to pick' : 'Collecting picks';
    msg = allIn
      ? `Everyone's in: ${recs.length} movies from ${done} friends. Spin the reel for a random winner or open a vote.`
      : `Waiting on picks: ${done} of ${ev.voters} friends finished. You can draw or open a vote early whenever you're ready.`;
    const curVph = vphVal ?? Math.max(1, Math.min(ev.votesPerHead || 2, Math.max(1, recs.length), 8));
    acts = `<button type="button" class="btn yel" data-h="spin" ${hasRecs ? '' : 'disabled'}>Draw at random</button>
      <span class="acts-or">or</span>
      <div class="booth-vote-ctrl">
        <span class="booth-vote-lbl">Votes each</span>
        <div class="step" title="Votes per person">
          <button type="button" data-h="vm" aria-label="Fewer votes">−</button>
          <input id="vph" type="number" min="1" max="8" value="${curVph}" aria-label="Votes per person">
          <button type="button" data-h="vp" aria-label="More votes">+</button>
        </div>
        <button type="button" class="btn" data-h="vote" ${recs.length > 1 ? '' : 'disabled'}>Start a vote</button>
      </div>`;
  }
  $('#boothBadge').textContent = badge;
  $('#hostMsg').textContent = msg;
  const keep = document.activeElement && document.activeElement.id === 'vph';
  if (!keep) $('#hostActs').innerHTML = acts;
}

async function addMovie(m) {
  if (!currentUser || !ev) return;
  const n = whoName().slice(0, 40);
  if (!n) { toast('Enter your name on the ticket first.'); $('#who').focus(); return; }
  if (!(ev.phase === 'collect' && !ev.winner)) return toast('Picks are closed for this session.');
  const myRecs = recs.filter(r => r.byId === currentUser.uid);
  if (myRecs.length >= ev.perHead) {
    return toast(`You've used all ${ev.perHead} picks. Remove one to swap it.`);
  }
  const dup = recs.find(r => key(r.title) === key(m.title) && String(r.year || '') === String(m.year || ''));
  if (dup) return toast(`${dup.by} already recommended ${dup.title}.`);

  const usedSlots = new Set(myRecs.map(r => r.slot));
  let slot = -1;
  for (let s = 0; s < ev.perHead; s++) {
    if (!usedSlots.has(s)) { slot = s; break; }
  }
  if (slot < 0) return toast(`You've used all ${ev.perHead} picks. Remove one to swap it.`);

  const rid = `${currentUser.uid}_${slot}`;
  const payload = {
    slot,
    title: String(m.title).trim().slice(0, 120),
    year: /^\d{4}$/.test(String(m.year)) ? Number(m.year) : null,
    director: String(m.director || '').trim().slice(0, 100),
    genre: String(m.genre || '').trim().slice(0, 80),
    imdb: imdbV(m.imdb) ? Number(imdbV(m.imdb)) : null,
    rt: rtV(m.rt),
    posterUrl: safeUrl(m.posterUrl),
    colors: (Array.isArray(m.colors) ? m.colors : []).map(hexOk).filter(Boolean).slice(0, 3),
    by: n,
    byId: currentUser.uid,
    at: Date.now()
  };

  try {
    await setDoc(doc(db, 'events', evId, 'recs', rid), payload);
    toast(`Pinned “${payload.title}” for ${n}.`);
    $('#q').value = '';
    $('#results').innerHTML = '';
    $('#manual').hidden = true;
    $('#sMsg').textContent = 'Type another title or scroll down to see the wall.';
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `events/${evId}/recs/${rid}`);
    toast('Could not add that movie. Please try again.');
  }
}

/* ---------- Live Movie Search ---------- */
const CLOUD_RUN_API = 'https://movie-night-picker-292562535961.us-east1.run.app';
const SEARCH_API = (location.hostname === 'movies.pateltales.com' || location.hostname === 'movie.pateltales.com' || location.hostname.endsWith('.github.io'))
  ? `${CLOUD_RUN_API}/api/movies/search`
  : '/api/movies/search';

let ctrl, deb;
async function search(q) {
  q = q.trim();
  if (q.length < 2) return;
  manualFor(q);
  ctrl?.abort();
  ctrl = new AbortController();
  const my = ctrl;
  $('#sMsg').innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Searching for “${esc(q)}”…</span>`;
  try {
    const resp = await fetch(`${SEARCH_API}?q=${encodeURIComponent(q)}`, { signal: my.signal });
    if (!resp.ok) throw new Error('Search unavailable');
    const data = await resp.json();
    if (my !== ctrl) return;
    results = (Array.isArray(data.movies) ? data.movies : []).filter(m => m && m.title).slice(0, 6);
    $('#sMsg').textContent = results.length
      ? 'Tap a poster to pin it as your pick.'
      : `No matches found for “${q}”. You can still add it as typed below.`;
    $('#results').innerHTML = results.map((m, i) =>
      `<button type="button" class="res" data-i="${i}">${poster(m)}<span class="cap"><strong>${esc(m.title)}</strong><span class="mut mono sm">${esc(m.year || '')}</span></span>${meta(m)}</button>`
    ).join('');
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    $('#sMsg').textContent = 'Search failed. Try again, or add the title as typed below.';
  }
}

function manualFor(q) {
  const m = q.match(/^(.*?)\s*\(?((?:19|20)\d{2})\)?$/);
  const t = (m ? m[1] : q).trim() || q;
  const y = m ? m[2] : '';
  $('#manual').innerHTML = `<button type="button" class="btn alt sm-btn" id="addTyped">Add “${esc(t)}${y ? ' (' + esc(y) + ')' : ''}” as typed</button>`;
  $('#manual').hidden = false;
  $('#addTyped').onclick = () => addMovie({ title: t, year: y });
}

$('#sf').onsubmit = e => { e.preventDefault(); clearTimeout(deb); search($('#q').value); };
$('#q').addEventListener('input', () => {
  clearTimeout(deb);
  const v = $('#q').value;
  if (v.trim().length >= 2) deb = setTimeout(() => search(v), 260);
});
$('#results').addEventListener('click', e => {
  const b = e.target.closest('[data-i]');
  if (b) addMovie(results[+b.dataset.i]);
});
$('#who').addEventListener('input', () => { store.set('mn-name', whoName()); render(); });

$('#sortSel').addEventListener('change', e => { sortMode = e.target.value; render(); });
$('#people').addEventListener('click', e => {
  const btn = e.target.closest('[data-filter]');
  if (!btn) return;
  const val = btn.dataset.filter || null;
  filterPerson = filterPerson === val ? null : val;
  render();
});

$('#wall').addEventListener('click', async e => {
  if (!currentUser || !ev) return;
  const d = e.target.closest('[data-del]');
  const v = e.target.closest('[data-vote]');
  if (d) {
    const rid = d.dataset.del;
    try {
      await deleteDoc(doc(db, 'events', evId, 'recs', rid));
      toast('Removed pick.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `events/${evId}/recs/${rid}`);
      toast('Could not remove that pick.');
    }
  }
  if (v) {
    const n = whoName().slice(0, 40);
    if (!n) { toast('Enter your name on the ticket above to vote.'); $('#who').focus(); return; }
    const cur = (votes.find(x => x.id === currentUser.uid)?.picks || []).filter(id => recs.some(r => r.id === id));
    const id = v.dataset.vote;
    const next = cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    if (next.length > ev.votesPerHead) {
      return toast(`You have ${ev.votesPerHead} vote${ev.votesPerHead == 1 ? '' : 's'}. Unvote one first.`);
    }
    try {
      await setDoc(doc(db, 'events', evId, 'votes', currentUser.uid), {
        name: n,
        byId: currentUser.uid,
        picks: next,
        at: Date.now()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `events/${evId}/votes/${currentUser.uid}`);
      toast('Could not save your vote.');
    }
  }
});

function buildWinnerPayload(w, method, tie) {
  return {
    id: String(w.id),
    title: String(w.title || '').slice(0, 120),
    year: /^\d{4}$/.test(String(w.year)) ? Number(w.year) : null,
    director: String(w.director || '').slice(0, 100),
    genre: String(w.genre || '').slice(0, 80),
    imdb: imdbV(w.imdb) ? Number(imdbV(w.imdb)) : null,
    rt: rtV(w.rt),
    posterUrl: safeUrl(w.posterUrl),
    colors: (Array.isArray(w.colors) ? w.colors : []).map(hexOk).filter(Boolean).slice(0, 3),
    by: String(w.by || '').slice(0, 40),
    method,
    tie: Boolean(tie),
    at: Date.now()
  };
}

$('#hostActs').addEventListener('click', async e => {
  const b = e.target.closest('[data-h]');
  if (!b || !isHost()) return;
  const h = b.dataset.h;
  const ref = doc(db, 'events', evId);
  const pick = a => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
  try {
    if (h === 'vm' || h === 'vp') {
      const i = $('#vph');
      i.value = vphVal = Math.max(1, Math.min(8, (+i.value || 1) + (h === 'vp' ? 1 : -1)));
      return;
    }
    if (h === 'spin') {
      if (!recs.length) return;
      const w = pick(recs);
      lastWin = -1;
      await updateDoc(ref, { winner: buildWinnerPayload(w, 'random', false), phase: 'done' });
    }
    if (h === 'vote') {
      confirmReset = false;
      const vph = Math.max(1, Math.min(8, +$('#vph').value || 1));
      await updateDoc(ref, { phase: 'vote', votesPerHead: vph });
    }
    if (h === 'close') {
      const c = tally();
      const top = Math.max(0, ...Object.values(c));
      if (!top) return toast('No votes yet.');
      const tied = recs.filter(r => c[r.id] === top);
      if (!tied.length) return toast('No valid votes yet.');
      const w = pick(tied);
      confirmReset = false;
      await updateDoc(ref, { winner: buildWinnerPayload(w, 'vote', tied.length > 1), phase: 'done' });
      if (tied.length > 1) toast(`${tied.length} films tied on ${top} votes; one was drawn at random.`);
    }
    if (h === 'reset') { confirmReset = true; renderHost(people().filter(p => p.n >= ev.perHead).length); }
    if (h === 'reset-no') { confirmReset = false; renderHost(people().filter(p => p.n >= ev.perHead).length); }
    if (h === 'reset-ok') {
      confirmReset = false;
      await updateDoc(ref, { phase: 'collect', winner: null });
      for (const v of votes) {
        await deleteDoc(doc(db, 'events', evId, 'votes', v.id));
      }
      toast('Reopened picks; recommendations kept.');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `events/${evId}`);
    toast('That action could not be saved.');
  }
});
$('#hostActs').addEventListener('input', e => { if (e.target.id === 'vph') vphVal = Math.max(1, Math.min(8, +e.target.value || 1)); });

$('#copyBtn').onclick = async () => {
  try {
    await navigator.clipboard.writeText(linkFor());
    toast('Share link copied. Send it to your friends.');
  } catch {
    toast('Copy was blocked; select the link and copy it.');
  }
};

if (typeof navigator.share === 'function') {
  $('#shareBtn').hidden = false;
  $('#shareBtn').onclick = async () => {
    try {
      await navigator.share({
        title: ev ? ev.name : 'Movie Night Picker',
        text: ev ? `Add your movie picks for ${ev.name}!` : 'Join our Movie Night!',
        url: linkFor()
      });
    } catch {}
  };
}

/* ---------- Routing (?e=<id> primary, #ev-<id> backwards compatible) ---------- */
function readRouteEventId() {
  const qid = new URLSearchParams(window.location.search).get('e');
  if (qid && /^[a-z0-9]{8,32}$/.test(qid)) return qid;
  const hm = location.hash.match(/^#ev-([a-z0-9]{8,32})$/);
  return hm ? hm[1] : null;
}

function goEvent(id) {
  const url = `${window.location.pathname}?e=${id}`;
  history.pushState({ evId: id }, '', url);
  route();
}

function goHome() {
  history.pushState({}, '', window.location.pathname);
  route();
}

['#homeLink', '#newEvLink'].forEach(sel => {
  const el = $(sel);
  if (el) {
    el.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      goHome();
    });
  }
});

function route() {
  const id = readRouteEventId();
  if (id) {
    if (id !== evId) openEvent(id);
  } else {
    stopEventListeners();
    evId = null;
    $('#vEvent').hidden = true;
    $('#vHome').hidden = false;
    $('#newEvLink').hidden = true;
    renderMine();
  }
}
window.addEventListener('popstate', route);
window.addEventListener('hashchange', route);
pv();
route();

/* ---------- Auth state listener ---------- */
onAuthStateChanged(auth, user => {
  currentUser = user;
  authReady = true;

  $('#signInBtn').hidden = Boolean(user);
  $('#signOutBtn').hidden = !user;
  $('#userChip').hidden = !user;
  if (user) {
    const label = user.displayName ? user.displayName.split(' ')[0] : 'Member';
    $('#userName').textContent = label;
    $('#userAv').innerHTML = user.photoURL
      ? `<img src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">`
      : esc(label.charAt(0).toUpperCase());
    $('#homeAuthFallback').hidden = true;
    $('#joinAuthFallback').hidden = true;
  }

  /* Subscribe to current user's hosted events for Home screen */
  mineUnsub?.();
  mineUnsub = null;
  myEvents = [];
  if (user) {
    const mineQ = query(collection(db, 'events'), where('adminId', '==', user.uid));
    mineUnsub = onSnapshot(
      mineQ,
      snap => {
        myEvents = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        renderMine();
      },
      err => handleFirestoreError(err, OperationType.LIST, 'events')
    );
  } else {
    renderMine();
  }

  if (evId) attachEventListeners(evId);
});
