/* ==========================================================================
   MOVIE WEBSITE — script.js
   Interactivity for the Movie Website:

     1. toast            small, non-blocking confirmation
     2. showAlert()      themed alert / confirm dialog (replaces window.alert)
     3. filtering        genre browser + search box
     4. AUTH             login + register form (sign in / create account)
     5. FULL REVIEW      one dialog, filled from the FILMS table
     6. actions          every clickable element
     7. helpers          back-to-top, scroll spy
     8. accounts         (API switch, off in this copy)
     9. NEW FEATURES     watchlist, sort, light/dark theme, community reviews
   ========================================================================== */

'use strict';

/* ---------- element references ---------- */
const cards        = Array.from(document.querySelectorAll('.card'));
const genreButtons = Array.from(document.querySelectorAll('.genre'));
const noResults    = document.getElementById('noResults');
const resultCount  = document.getElementById('resultCount');
const searchInput  = document.getElementById('searchInput');
const toastEl      = document.getElementById('toast');
const toTop        = document.getElementById('toTop');
const genreHint    = document.getElementById('genreHint');

let activeGenre = 'all';
let query       = '';

/* ==========================================================================
   1. TOAST — small, non-blocking confirmation at the bottom
   ========================================================================== */
let toastTimer = null;

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/* ==========================================================================
   2. showAlert() — the custom alert / confirm dialog
   --------------------------------------------------------------------------
   showAlert({icon, title, message, facts, okText, cancelText})
     -> returns a Promise that resolves true (OK) or false (cancel / Esc)
   Pass cancelText:null for a plain one-button "alert".
   ========================================================================== */
const modalOverlay = document.getElementById('modalOverlay');
const modalIcon    = document.getElementById('modalIcon');
const modalTitle   = document.getElementById('modalTitle');
const modalMessage = document.getElementById('modalMessage');
const modalFacts   = document.getElementById('modalFacts');
const modalOk      = document.getElementById('modalOk');
const modalCancel  = document.getElementById('modalCancel');

function showAlert({
  icon = '\u2139\uFE0F',
  title = '',
  message = '',
  facts = [],
  okText = 'OK',
  cancelText = null
} = {}) {

  /* safety net: if the dialog markup is missing, fall back to the native alert */
  if (!modalOverlay) {
    const text = [title, message, ...facts.map(([a, b]) => `${a}: ${b}`)]
      .filter(Boolean).join('\n\n');
    window.alert(text);
    return Promise.resolve(true);
  }

  return new Promise(resolve => {

    const lastFocused = document.activeElement;

    modalIcon.textContent = icon;
    modalTitle.textContent = title;

    modalMessage.textContent = message;
    modalMessage.style.display = message ? '' : 'none';

    modalFacts.innerHTML = '';
    facts.forEach(([label, value]) => {
      const row     = document.createElement('div');
      const labelEl = document.createElement('span');
      const valueEl = document.createElement('strong');
      labelEl.textContent = label;
      valueEl.textContent = value;
      row.append(labelEl, valueEl);
      modalFacts.appendChild(row);
    });
    modalFacts.style.display = facts.length ? '' : 'none';

    modalOk.textContent = okText;
    modalCancel.textContent = cancelText || 'Cancel';
    modalCancel.style.display = cancelText ? '' : 'none';

    function finish(result) {
      modalOverlay.classList.remove('open');
      document.body.classList.remove('no-scroll');
      modalOverlay.removeEventListener('click', onClickOverlay);
      modalOk.removeEventListener('click', onOk);
      modalCancel.removeEventListener('click', onCancel);
      document.removeEventListener('keydown', onKey);
      if (lastFocused && lastFocused.focus) lastFocused.focus();
      setTimeout(() => resolve(result), 180);
    }

    function onOk() { finish(true); }
    function onCancel() { finish(false); }

    function onClickOverlay(event) {
      if (event.target === modalOverlay) finish(false);   /* click the dim area = cancel */
    }

    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish(false);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        finish(document.activeElement !== modalCancel);
      } else if (event.key === 'Tab') {
        const buttons = [modalCancel, modalOk].filter(b => b.style.display !== 'none');
        if (buttons.length < 2) return;
        event.preventDefault();
        const index = buttons.indexOf(document.activeElement);
        buttons[(index + 1) % buttons.length].focus();
      }
    }

    modalOk.addEventListener('click', onOk);
    modalCancel.addEventListener('click', onCancel);
    modalOverlay.addEventListener('click', onClickOverlay);
    document.addEventListener('keydown', onKey);

    modalOverlay.classList.add('open');
    document.body.classList.add('no-scroll');

    modalOk.focus();
    requestAnimationFrame(() => {
      if (!modalOverlay.contains(document.activeElement)) modalOk.focus();
    });
    setTimeout(() => {
      if (!modalOverlay.contains(document.activeElement)) modalOk.focus();
    }, 60);
  });
}

/* ==========================================================================
   3. FILTERING — genre browser + search box
   ========================================================================== */
function applyFilters() {
  let visible = 0;
  const wl = activeGenre === 'watchlist' ? getWatchlist() : null;

  cards.forEach(card => {
    const matchesGenre  = activeGenre === 'all'
      || (wl ? wl.includes(card.dataset.title) : card.dataset.genre === activeGenre);
    const matchesSearch = card.dataset.title.toLowerCase().includes(query);
    const show = matchesGenre && matchesSearch;

    card.classList.toggle('is-hidden', !show);
    if (show) visible++;
  });

  if (activeGenre === 'all' && query === '') {
    resultCount.innerHTML = `Showing all <strong>${visible}</strong> films`;
  } else {
    const label = activeGenre === 'all' ? 'all genres'
                : activeGenre === 'watchlist' ? 'your watchlist' : activeGenre;
    const q = query ? ` matching \u201C${searchInput.value.trim()}\u201D` : '';
    resultCount.innerHTML = `<strong>${visible}</strong> of ${cards.length} films in ${label}${q}`;
  }

  noResults.innerHTML = (activeGenre === 'watchlist' && query === '')
    ? '<strong>Your watchlist is empty</strong>Tap the \u2661 on a poster to save a film here.'
    : '<strong>No films found</strong>Try another genre or clear your search.';
  noResults.classList.toggle('show', visible === 0);
  return visible;
}

/* the little label inside the genre bar */
function setGenreHint(text) {
  if (genreHint) genreHint.textContent = text;
}

genreButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.filter === 'watchlist' && !getSession()) {
      toast('Sign in to use your watchlist');
      openAuth('login');
      return;
    }
    activeGenre = btn.dataset.filter;
    genreButtons.forEach(b => b.classList.toggle('active', b === btn));

    const shown = applyFilters();
    const name  = btn.dataset.label || btn.textContent.trim();

    setGenreHint(shown === 0 ? `No films in ${name}` : `${name} · ${shown} film${shown === 1 ? '' : 's'}`);
    toast(shown === 0 ? `No films in ${name}` : `${name}: ${shown} film${shown === 1 ? '' : 's'}`);
  });
});

searchInput.addEventListener('input', () => {
  query = searchInput.value.trim().toLowerCase();
  applyFilters();
});

/* ==========================================================================
   4. AUTH — the LOGIN / REGISTER form
   --------------------------------------------------------------------------
   NOTE: this is a static, front-end-only demo. Accounts live in localStorage
   and the password is only lightly obfuscated — a real app must check the
   password on a server the browser cannot read or edit.
   ========================================================================== */
const authOverlay = document.getElementById('authOverlay');
const authBtn     = document.getElementById('authBtn');
const authTabs    = Array.from(document.querySelectorAll('.auth-tab'));
const authPanels  = Array.from(document.querySelectorAll('.auth-form'));
const authSubtitle = document.getElementById('authSubtitle');

const USERS_KEY   = 'moviewebsite.users';
const SESSION_KEY = 'moviewebsite.session';

/* demo obfuscation only — NOT real security */
const enc = (s) => {
  try { return btoa(unescape(encodeURIComponent(s))); }
  catch { return String(s); }
};

const readUsers  = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; } };
const writeUsers = (u)  => localStorage.setItem(USERS_KEY, JSON.stringify(u));

function setSession(user, remember) {
  const payload = JSON.stringify({ name: user.name, email: user.email });
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, payload);
}

function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY))
        || JSON.parse(sessionStorage.getItem(SESSION_KEY))
        || null;
  } catch { return null; }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

/* --- validation helpers --- */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function setError(input, message) {
  const helper = document.querySelector(`[data-error-for="${input.id}"]`);
  if (helper) helper.textContent = message || '';
  input.classList.toggle('invalid', Boolean(message));
}

function clearAllErrors(form) {
  form.querySelectorAll('input').forEach(i => setError(i, ''));
  form.querySelectorAll('.field-error').forEach(e => { e.textContent = ''; });
}

/* --- open / close --- */
function switchAuthTab(name) {
  authTabs.forEach(t => {
    const on = t.dataset.authTab === name;
    t.classList.toggle('active', on);
    t.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  authPanels.forEach(p => p.classList.toggle('active', p.dataset.panel === name));
  if (authSubtitle) {
    authSubtitle.textContent = name === 'register'
      ? 'Create an account in a few seconds'
      : 'Sign in to your account';
  }
  const panel = authPanels.find(p => p.dataset.panel === name);
  const first = panel && panel.querySelector('input');
  if (first) setTimeout(() => first.focus(), 60);
}

function openAuth(tab = 'login') {
  clearAllErrors(document.getElementById('loginForm'));
  clearAllErrors(document.getElementById('registerForm'));
  switchAuthTab(tab);
  authOverlay.classList.add('open');
  authOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
}

function closeAuth() {
  authOverlay.classList.remove('open');
  authOverlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
}

/* --- nav state: "Sign in" or the member's first name --- */
function updateNav() {
  const user = getSession();
  if (!user) {
    authBtn.textContent = 'Sign in';
    authBtn.dataset.action = 'auth';
    authBtn.classList.remove('signed-in');
    authBtn.title = 'Sign in or create an account';
  } else {
    const first = (user.name || 'Member').split(' ')[0];
    authBtn.textContent = first;
    authBtn.dataset.action = 'signout';
    authBtn.classList.add('signed-in');
    authBtn.title = `${user.email} — click to sign out`;
  }
  refreshUserUI();          /* hearts + watchlist count follow whoever is signed in */
}

/* --- tabs + close wiring --- */
authTabs.forEach(tab => tab.addEventListener('click', () => switchAuthTab(tab.dataset.authTab)));

document.querySelectorAll('[data-auth-tab]').forEach(el => {
  if (el.classList.contains('auth-tab')) return;      /* already handled above */
  el.addEventListener('click', () => switchAuthTab(el.dataset.authTab));
});

document.getElementById('authClose').addEventListener('click', closeAuth);
authOverlay.addEventListener('click', e => { if (e.target === authOverlay) closeAuth(); });

/* show / hide password */
document.querySelectorAll('.pw-toggle').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.togglePw);
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus();
  });
});

/* --- LOGIN submit --- */
document.getElementById('loginForm').addEventListener('submit', async event => {
  event.preventDefault();

  const emailEl = document.getElementById('loginEmail');
  const passEl  = document.getElementById('loginPassword');
  const email   = emailEl.value.trim().toLowerCase();
  const pass    = passEl.value;
  let ok = true;

  clearAllErrors(event.currentTarget);

  if (!email) { setError(emailEl, 'Enter your email.'); ok = false; }
  else if (!EMAIL_RE.test(email)) { setError(emailEl, 'That email doesn\u2019t look right.'); ok = false; }

  if (!pass) { setError(passEl, 'Enter your password.'); ok = false; }

  if (!ok) return;

  const remember = document.getElementById('rememberMe').checked;

  /* When the page is served by the app server, accounts are real rows in
     Postgres. The browser-only path below stays as the offline fallback. */
  if (backendAvailable()) {
    const result = await apiSignIn(email, pass);

    if (result.offline) {
      setError(passEl, 'Cannot reach the server. Please try again in a moment.');
      return;
    }
    if (!result.ok) {
      setError(result.field === 'email' ? emailEl : passEl, result.message);
      return;
    }

    setToken(result.token, remember);
    setSession(result.user, remember);
    updateNav();
    closeAuth();
    toast(`Welcome back, ${(result.user.name || 'friend').split(' ')[0]}!`);
    return;
  }

  const user = readUsers().find(u => u.email === email);

  if (!user) {
    setError(emailEl, 'No account found with that email.');
    return;
  }
  if (user.pass !== enc(pass)) {
    setError(passEl, 'Incorrect password. Please try again.');
    return;
  }

  setSession(user, document.getElementById('rememberMe').checked);
  updateNav();
  closeAuth();
  toast(`Welcome back, ${(user.name || 'friend').split(' ')[0]}!`);
});

/* --- REGISTER submit --- */
document.getElementById('registerForm').addEventListener('submit', async event => {
  event.preventDefault();

  const nameEl  = document.getElementById('regName');
  const emailEl = document.getElementById('regEmail');
  const passEl  = document.getElementById('regPassword');
  const confEl  = document.getElementById('regConfirm');
  const termsEl = document.getElementById('regTerms');

  const name  = nameEl.value.trim();
  const email = emailEl.value.trim().toLowerCase();
  const pass  = passEl.value;
  const conf  = confEl.value;
  let ok = true;

  clearAllErrors(event.currentTarget);

  if (name.length < 2) { setError(nameEl, 'Enter your full name.'); ok = false; }

  if (!email) { setError(emailEl, 'Enter your email.'); ok = false; }
  else if (!EMAIL_RE.test(email)) { setError(emailEl, 'That email doesn\u2019t look right.'); ok = false; }
  else if (!backendAvailable() && readUsers().some(u => u.email === email)) { setError(emailEl, 'That email is already registered.'); ok = false; }

  if (pass.length < 6) { setError(passEl, 'Use at least 6 characters.'); ok = false; }

  if (conf !== pass || !conf) { setError(confEl, 'Passwords don\u2019t match.'); ok = false; }

  if (!termsEl.checked) {
    const helper = document.querySelector('[data-error-for="regTerms"]');
    if (helper) helper.textContent = 'Please accept the terms to continue.';
    ok = false;
  }

  if (!ok) return;

  /* Real accounts when the API is behind the page. */
  if (backendAvailable()) {
    const result = await apiSignUp(name, email, pass);

    if (result.offline) {
      setError(emailEl, 'Cannot reach the server. Please try again in a moment.');
      return;
    }
    if (!result.ok) {
      setError(result.field === 'email' ? emailEl : passEl, result.message);
      return;
    }

    setToken(result.token, true);
    setSession(result.user, true);
    updateNav();
    closeAuth();
    toast(`Account created — welcome, ${name.split(' ')[0]}!`);
    return;
  }

  const user = { name, email, pass: enc(pass), joined: new Date().toISOString() };
  const users = readUsers();
  users.push(user);
  writeUsers(users);

  setSession(user, true);
  updateNav();
  closeAuth();
  toast(`Account created — welcome, ${name.split(' ')[0]}!`);
});

/* forgot password — just an explanation in this demo */
document.getElementById('forgotLink').addEventListener('click', () => {
  showAlert({
    icon: '\uD83D\uDD11',
    title: 'Reset your password',
    message: 'This demo has no email server, so resets are not sent. Create a new account, or sign in with the password you used before.',
    okText: 'Got it',
    cancelText: null
  });
});

/* ==========================================================================
   5. FULL REVIEW — one dialog, filled from the FILMS table
   --------------------------------------------------------------------------
   Titles, years and credits match the poster artwork on each card.
   ========================================================================== */
const FILMS_BASE = {
  "The Time Machine": { title: "The Time Machine", poster: "images/poster-01.jpg", year: 1960, genre: "Sci-Fi", cert: "G", runtime: "1h 43m", score: 7.5, director: "George Pal", cast: "Rod Taylor, Alan Young, Yvette Mimieux" },
  "Just One Drink": { title: "Just One Drink", poster: "images/poster-02.jpg", year: 2015, genre: "Thriller", cert: "R", runtime: "19m", score: 7.4, director: "Andrew de Burgh", cast: "Barbara Nedeljakova, Andrew de Burgh, Isaac Anderson" },
  "Norman": { title: "Norman", poster: "images/poster-03.jpg", year: 2014, genre: "Drama", cert: "R", runtime: "1h 38m", score: 6.6, director: "Jonathan Segal", cast: "Dan Byrd, Emily VanCamp, Adam Goldberg, Richard Jenkins" },
  "Mystery of the Wax Museum": { title: "Mystery of the Wax Museum", poster: "images/poster-04.jpg", year: 1933, genre: "Mystery", cert: "PG", runtime: "1h 17m", score: 7.0, director: "Michael Curtiz", cast: "Lionel Atwill, Fay Wray, Glenda Farrell" },
  "Apache": { title: "Apache", poster: "images/poster-05.jpg", year: 1954, genre: "Western", cert: "PG", runtime: "1h 31m", score: 6.9, director: "Robert Aldrich", cast: "Burt Lancaster, Jean Peters" },
  "Home": { title: "Home", poster: "images/poster-06.jpg", year: 2019, genre: "Documentary", cert: "PG", runtime: "35m", score: 8.0, director: "Scott Altman", cast: "Glen Hansard, Dave Fanning, Jim Sheridan" },
  "Bobo & Bibi in Miami": { title: "Bobo & Bibi in Miami", poster: "images/poster-07.jpg", year: 2025, genre: "Animation", cert: "TV-G", runtime: "9m", score: 9.8, director: "Shammi Shinh", cast: "Bobo, Bibi" },
  "Fading Petals": { title: "Fading Petals", poster: "images/poster-08.jpg", year: 2022, genre: "Horror", cert: "PG", runtime: "1h 33m", score: 6.2, director: "Bradley Charlton", cast: "Melanie Revill, Charlotte Reidie, Tom Metcalf" },
  "Lost Then Found": { title: "Lost Then Found", poster: "images/poster-09.jpg", year: 2024, genre: "Drama", cert: "PG", runtime: "Short", score: 7.8, director: "Lucas Thorley", cast: "Violet Farrow, Mia Farrow, Therese Thorley" },
  "High Society": { title: "High Society", poster: "images/poster-10.jpg", year: 1956, genre: "Comedy", cert: "PG", runtime: "1h 51m", score: 6.9, director: "Charles Walters", cast: "Bing Crosby, Grace Kelly, Frank Sinatra" },
  "Dracula": { title: "Dracula", poster: "images/poster-11.jpg", year: 1931, genre: "Horror", cert: "PG", runtime: "1h 15m", score: 7.4, director: "Tod Browning", cast: "Bela Lugosi, Helen Chandler, Dwight Frye" },
  "Anchors Aweigh": { title: "Anchors Aweigh", poster: "images/poster-12.jpg", year: 1945, genre: "Romance", cert: "PG", runtime: "2h 20m", score: 6.7, director: "George Sidney", cast: "Frank Sinatra, Kathryn Grayson, Gene Kelly" }
};

const FILMS_DETAIL = {
  "The Time Machine": {
    synopsis: "A Victorian inventor builds a machine that carries him past two world wars and into the year 802,701, where humanity has quietly split in two.",
    review: [
      "George Pal's adaptation of the H.G. Wells novella is the warmest of the great time-travel pictures. Rod Taylor plays the inventor as a Victorian enthusiast rather than a brooding scientist, and the film's curiosity is infectious: it wants to see the future, not fear it.",
      "The celebrated time-lapse sequence — the shop-window mannequin changing dress as the decades rush past, the sun arcing overhead — won the Academy Award for special effects and still earns it. When George finally lands in the year 802,701 the film shifts gear into something stranger and sadder, and the Eloi/Morlock reveal lands with real unease.",
      "It is a film of its moment in places — the Morlocks are rubberier than they are frightening — but its generosity of spirit is exactly what makes it last."
    ],
    verdict: "A humane, inventive take on Wells that has outlived most of its contemporaries."
  },
  "Just One Drink": {
    synopsis: "A recent graduate accepts a Facebook invitation to a Hollywood apartment for a New Year's Eve party. His host is a beautiful widow with a secret.",
    review: [
      "Nineteen minutes is not much room for a thriller, and Just One Drink uses every one of them. Andrew de Burgh's debut sets up the invitation, the apartment and the party, then lets the evening go quietly wrong.",
      "Barbara Nedeljakova is the whole engine of the film. Her Tamara is charming, watchful and never quite readable, and the red-soaked photography gives the whole thing the feel of a bad dream you agreed to.",
      "It is a calling card, plainly — but a confident one, with the shape of a good short story: a sharp setup, an escalating middle, and a nastier twist than the running time has any right to deliver."
    ],
    verdict: "A tight, atmospheric revenge thriller that punches well above its budget."
  },
  "Norman": {
    synopsis: "Grieving his mother and watching his father lose a battle with cancer, a high-school loner lets a lie stand: that he, not his father, is the one who is dying.",
    review: [
      "Norman is a film built on a lie: a grieving teenager, watching his father lose a battle with cancer, lets the school believe that he is the one who is dying. It is a sharp premise, and the film knows it.",
      "Dan Byrd plays Norman with just enough self-awareness to keep him from becoming a martyr, and Richard Jenkins — working quietly, as ever — gives the film its gravity. There are moments between father and son here that are genuinely affecting.",
      "The tone wobbles: it wants to be darkly funny and tender at once, and does not always land the join. But when it slows down, it earns its emotion honestly."
    ],
    verdict: "An uneven but tender coming-of-age drama, lifted by its performances and Andrew Bird's score."
  },
  "Mystery of the Wax Museum": {
    synopsis: "A disfigured sculptor rebuilds his wax museum in New York, and a newspaper reporter notices the figures look uncomfortably lifelike.",
    review: [
      "Two-strip Technicolor, a wisecracking reporter and a sculptor whose face was ruined in a fire: Mystery of the Wax Museum is a pre-Code film that has a great deal of fun being ghoulish.",
      "Glenda Farrell gives the picture its engine as the newshound who will not let the story go, and Fay Wray brings real terror to a chase through the streets that the era's censors were not yet equipped to stop.",
      "The unmasking in the finale remains genuinely unpleasant — which is, of course, the point."
    ],
    verdict: "A gorgeous early horror-mystery with real bite."
  },
  "Apache": {
    synopsis: "After his people surrender, an Apache warrior refuses the reservation and sets out alone to keep fighting.",
    review: [
      "Robert Aldrich's western takes the side of the man the genre usually kills off in the first reel. Burt Lancaster, all coiled physicality, plays Massai, who refuses the reservation after his people surrender.",
      "Lancaster does the film's heaviest lifting largely in silence, carrying the story on movement and stare. There is love here too, and Aldrich gives it room without softening the ending.",
      "It is a muscular picture, and more ambivalent than a 1954 studio western had any right to be."
    ],
    verdict: "A muscular, surprisingly sympathetic western."
  },
  "Home": {
    synopsis: "Against the backdrop of a homelessness crisis spiralling out of control, a documentary follows residents of Dublin without a place to call home.",
    review: [
      "Scott Altman's documentary turns its camera on Dublin's homelessness crisis and refuses to look away. Alongside residents, volunteers and activists he brings in musicians and Oscar-winners — Glen Hansard and Jim Sheridan among them — but never lets them eclipse the people the film is actually about.",
      "Dave Fanning's narration is steady rather than sentimental, and the film is strongest in the small rooms: a hostel kitchen, a staircase, a conversation on the street. The scale of the crisis arrives through accumulated detail rather than statistics.",
      "It is angry, and it earns the anger."
    ],
    verdict: "A clear-eyed, moving account of a crisis told through the people living it."
  },
  "Bobo & Bibi in Miami": {
    synopsis: "Sloth DJ couple Bobo and Bibi fly to Miami to headline the Beach Sloth Festival. As the nerves rise, their love is tested.",
    review: [
      "Two sloth DJs fly from London to Miami to headline the Beach Sloth Festival, discover that a big gig is mostly nerves, and remember that they like each other. That is the whole story — nine minutes, told with real charm.",
      "Shammi Shinh's short is funny about the small stuff: airport chaos, rooftop sunsets, the tongue-out antics that keep drawing the wrong kind of attention. The Miami palette pops off the screen.",
      "It is a romcom, and it knows that the festival set was never the point — the couple is."
    ],
    verdict: "A sunny, sweet-natured animated short with genuine heart."
  },
  "Fading Petals": {
    synopsis: "A young woman arrives at a sickly older woman's home to care for her. Hostility gives way to an unexpected bond — until buried memories resurface.",
    review: [
      "A young woman arrives at the home of a sickly older woman to care for her. The first encounter is hostile; what follows is an unexpected bond, and then, slowly, something else entirely.",
      "Bradley Charlton's debut is essentially a two-hander, and it lives or dies on its performances. Melanie Revill is remarkable — bruised, proud and increasingly unreliable — and Charlotte Reidie holds the frame against her.",
      "The final act overreaches, reaching for a revelation the film has not quite earned. But the ache at its centre lingers far longer than the contrivance."
    ],
    verdict: "A slow, unsettling two-hander with a remarkable performance at its centre."
  },
  "Lost Then Found": {
    synopsis: "A young girl embarks on a journey with a wise guide, exploring self-discovery and growth.",
    review: [
      "A young girl sets out on a journey with a wise guide and comes back knowing a little more about herself. On paper, Lost Then Found is the oldest story there is.",
      "Shot in nine days on a budget you could carry in a coat pocket, it looks far larger than it is. Casting four actresses as the same “girl” at different ages is a lovely conceit, and the film wears it lightly.",
      "It is modest, warm and entirely sincere — a short with a big heart and no interest in pretending otherwise."
    ],
    verdict: "A modest, warm short that makes far more of its budget than it should be able to."
  },
  "High Society": {
    synopsis: "A socialite's wedding plans get complicated when her ex-husband turns up — and two gossip-magazine reporters move in.",
    review: [
      "A musical remake of The Philadelphia Story, with Cole Porter songs, a Newport mansion and Louis Armstrong and his band turning up to play. It is a confection, unashamedly.",
      "It is not The Philadelphia Story — Grace Kelly is lovely but has less to bite on than Katharine Hepburn did, and the film is happiest when it stops being a comedy of manners and simply sings. Which is often.",
      "Crosby and Sinatra's duet on “Well, Did You Evah!” is worth the price of admission on its own."
    ],
    verdict: "A glossy, tuneful confection carried by its songs and its stars."
  },
  "Dracula": {
    synopsis: "A Transylvanian count takes up residence in England, and a doctor begins to suspect what he really is.",
    review: [
      "Every vampire performance since 1931 has been in conversation with Bela Lugosi's. He moves through the picture with a stillness that reads as genuine otherness, and never once blinks at the sound of his own voice.",
      "Tod Browning's film is stagebound and slow by modern standards, and spends more time in English drawing rooms than in Transylvania. But the atmosphere holds, and Dwight Frye's Renfield — giggling, desperate, truly pitiable — is the film's secret weapon.",
      "It is the original, and it is still the yardstick."
    ],
    verdict: "Still the definitive Dracula, and still the one everyone else is measured against."
  },
  "Anchors Aweigh": {
    synopsis: "Two sailors on shore leave in Hollywood both fall for a young singer who dreams of an audition at the Hollywood Bowl.",
    review: [
      "Two sailors on shore leave in Hollywood, one singer with a dream of the Hollywood Bowl, and a great deal of singing and dancing in between. Anchors Aweigh is a wartime musical built to be generous, and it is.",
      "Gene Kelly dancing with Jerry the mouse remains the sequence everybody remembers — an effect still astonishing to watch, and a genuinely historic moment in the form. Sinatra is charming, Kathryn Grayson is lovely, and the film knows exactly when to stop being silly.",
      "“On the Atchison, Topeka and the Santa Fe” won the Oscar, and deserved it."
    ],
    verdict: "A bright, escapist musical with one genuinely historic dance number."
  }
};

/* merge the two into one lookup */
const FILMS = {};
Object.keys(FILMS_BASE).forEach(k => {
  FILMS[k] = Object.assign({}, FILMS_BASE[k], FILMS_DETAIL[k] || {});
});

const reviewOverlay = document.getElementById('reviewOverlay');
const reviewPoster  = document.getElementById('reviewPoster');
const reviewTitleEl = document.getElementById('reviewTitle');
const reviewStars   = document.getElementById('reviewStars');
const reviewByline  = document.getElementById('reviewByline');
const reviewFacts   = document.getElementById('reviewFacts');
const reviewBody    = document.getElementById('reviewBody');
const reviewVerdict = document.getElementById('reviewVerdict');

let reviewFilm = null;

function starRow(score) {
  const full = Math.max(0, Math.min(5, Math.round(score / 2)));
  return '\u2605'.repeat(full) + '\u2606'.repeat(5 - full);
}

function openReview(title) {
  const f = FILMS[title];
  if (!f) { toast('No review filed for ' + title); return; }
  reviewFilm = f;

  reviewPoster.src = f.poster;
  reviewPoster.alt = title + ' poster';
  reviewTitleEl.textContent = title;
  reviewByline.textContent = `${f.year} \u00B7 ${f.genre} \u00B7 ${f.runtime} \u00B7 ${f.cert}`;

  const stars = document.createElement('span');
  stars.className = 'stars';
  stars.textContent = starRow(f.score);

  const num = document.createElement('span');
  num.className = 'stars-num';
  num.textContent = f.score.toFixed(1) + ' / 10';

  reviewStars.replaceChildren(stars, num);

  reviewFacts.innerHTML = '';
  [['Director', f.director], ['Cast', f.cast], ['Certificate', f.cert], ['Runtime', f.runtime]]
    .forEach(([label, value]) => {
      const row = document.createElement('div');
      const l = document.createElement('span');
      const v = document.createElement('strong');
      l.textContent = label;
      v.textContent = value;
      row.append(l, v);
      reviewFacts.appendChild(row);
    });

  reviewBody.innerHTML = '';
  const paras = [f.synopsis].concat(f.review || []);
  paras.forEach(text => {
    const p = document.createElement('p');
    p.textContent = text;
    reviewBody.appendChild(p);
  });

  reviewVerdict.textContent = f.verdict ? 'Verdict: ' + f.verdict : '';

  reviewTrailerBtn.dataset.title = title;
  reviewFavBtn.dataset.title = title;
  refreshUserUI();
  renderUserReviews(title);

  reviewOverlay.classList.add('open');
  reviewOverlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');
  document.getElementById('reviewClose').focus();
}

function closeReview() {
  reviewOverlay.classList.remove('open');
  reviewOverlay.setAttribute('aria-hidden', 'true');
  if (!authOverlay.classList.contains('open')) {
    document.body.classList.remove('no-scroll');
  }
}

document.getElementById('reviewClose').addEventListener('click', closeReview);
document.getElementById('reviewClose2').addEventListener('click', closeReview);
reviewOverlay.addEventListener('click', e => { if (e.target === reviewOverlay) closeReview(); });

/* ==========================================================================
   6. ACTIONS — every clickable element
   ========================================================================== */
/* A card is a real control, not just a click target: with the keyboard focus
   on it, Enter and Space open it exactly like a click does. Anything that is
   already a <button> or a link handles its own keys, so it is skipped here. */
document.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.key !== ' ') return;

  const el = event.target.closest('[role="button"][data-action]');
  if (!el || el.tagName === 'BUTTON' || el.tagName === 'A') return;
  if (event.target !== el) return;        /* a heart or link inside the card handles its own keys */

  event.preventDefault();
  el.click();
});
document.addEventListener('click', async event => {
  const el = event.target.closest('[data-action]');
  if (!el) return;

  const action = el.dataset.action;
  const title  = el.dataset.title || '';

  switch (action) {

    case 'auth':
      openAuth('login');
      break;

    case 'signout': {
      const user = getSession();
      const ok = await showAlert({
        icon: '\uD83D\uDC4B',
        title: `Sign out${user ? ', ' + (user.name || 'friend').split(' ')[0] : ''}?`,
        message: 'You can sign back in any time with the same email and password.',
        okText: 'Sign out',
        cancelText: 'Stay signed in'
      });
      if (ok) {
        await apiSignOut();
        clearToken();
        clearSession();
        updateNav();
        toast('Signed out');
      }
      break;
    }

    case 'trailer': {
      const film = FILMS[title];
      const ok = await showAlert({
        icon: '\u25B6\uFE0F',
        title: `${title} \u2014 trailer`,
        message: 'The trailer opens on YouTube in a new tab. Ready to watch?',
        okText: 'Watch on YouTube',
        cancelText: 'Close'
      });
      if (ok) {
        const q = encodeURIComponent(`${title} ${film ? film.year : ''} official trailer`);
        window.open(`https://www.youtube.com/results?search_query=${q}`, '_blank', 'noopener');
        toast('Opening trailer\u2026');
      }
      break;
    }

    case 'fav':
      toggleFav(title);
      break;

    case 'seeall': {
      const ok = await showAlert({
        icon: '\uD83C\uDFAC',
        title: 'Full catalogue',
        message: `All ${cards.length} films are on this page. Reset the filters to browse them.`,
        okText: 'Show all films',
        cancelText: 'Keep filters'
      });
      if (ok) {
        resetFilters();
        toast(`Showing all ${cards.length} films`);
      }
      break;
    }

    case 'review':
      openReview(title);
      break;
  }
});

/* ==========================================================================
   7. HELPERS
   ========================================================================== */
function resetFilters() {
  activeGenre = 'all';
  query = '';
  searchInput.value = '';
  genreButtons.forEach(b => b.classList.toggle('active', b.dataset.filter === 'all'));
  setGenreHint('All genres');
  applyFilters();
}

window.addEventListener('scroll', () => {
  toTop.classList.toggle('show', window.scrollY > 400);
});

toTop.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Back to top');
});

/* scroll spy — highlight the nav link for the section in view */
const navLinks = Array.from(document.querySelectorAll('#navLinks a'));

const spy = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const id = '#' + entry.target.id;
    navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === id));
  });
}, { rootMargin: '-45% 0px -50% 0px' });

['now', 'featured', 'about'].forEach(id => {
  const section = document.getElementById(id);
  if (section) spy.observe(section);
});

/* ==========================================================================
   8. ACCOUNTS — sign in / register when an API is behind the page
   --------------------------------------------------------------------------
   Opened straight from disk (file://), or run under a test runner, there is no
   server, so every call below fails soft and the page keeps accounts in the
   browser instead. Nothing here is reachable in this copy.
   ========================================================================== */
/* ---------------------------------------------------------------------------
   NO-DATABASE BUILD: this copy has no Express server and no PostgreSQL behind
   it, so there is no API to talk to. Forcing this to null keeps every account
   in the browser's localStorage, exactly the way the page already behaves when
   it is opened straight from disk.
   --------------------------------------------------------------------------- */
const API_BASE = null;

const backendAvailable = () => Boolean(API_BASE) && typeof fetch === 'function';

/* ---------------------------------------------------------------------------
   The session token. With an API behind the page, this is what turns a
   browser-only demo account into a real row in Postgres; in this copy the
   account lives in localStorage and the token is never used.
   --------------------------------------------------------------------------- */
const TOKEN_KEY = 'moviewebsite.token';

const getToken = () =>
  localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || null;

function setToken(token, remember) {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

const authHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/**
 * The sign-in / register / sign-out calls. These return a structured result
 * rather than null-on-failure, because the visitor needs to be told *why* it
 * failed (wrong password, email taken) and which field to flag.
 */
async function apiSignIn(email, password) {
  if (!backendAvailable()) return { ok: false, offline: true };
  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      /* The API deliberately does not say which of the two was wrong. */
      return { ok: false, field: 'password', message: data.error || 'Could not sign in.' };
    }

    return {
      ok: true,
      token: data.token,
      user: { name: data.user.name, email: data.user.email }
    };
  } catch {
    return { ok: false, offline: true };
  }
}

async function apiSignUp(name, email, password) {
  if (!backendAvailable()) return { ok: false, offline: true };
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const taken = res.status === 409;
      return {
        ok: false,
        field: taken ? 'email' : 'password',
        message: data.error || 'Could not create the account.'
      };
    }

    return {
      ok: true,
      token: data.token,
      user: { name: data.user.name, email: data.user.email }
    };
  } catch {
    return { ok: false, offline: true };
  }
}

async function apiSignOut() {
  if (!backendAvailable() || !getToken()) return;
  try {
    await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: authHeaders() });
  } catch {
    /* the token is being dropped locally regardless */
  }
}

/** Refresh the displayed session from the server, if there is one. */
async function refreshSessionFromToken() {
  const token = getToken();
  if (!token || !backendAvailable()) return;

  try {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: authHeaders() });

    // Only a 401 means the session is genuinely gone. Anything else is
    // transient, and signing the visitor out for a dropped connection is worse
    // than leaving a stale name in the header.
    if (res.status === 401) {
      clearToken();
      clearSession();
      updateNav();
      return;
    }
    if (!res.ok) return;

    const { user } = await res.json();
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.setItem(SESSION_KEY, JSON.stringify({ name: user.name, email: user.email }));
    updateNav();
  } catch {
    /* offline — keep whatever the browser already knows */
  }
}

/**
 * Served as a static file (VS Code Live Server, `python -m http.server`, a
 * file:// page) there is no API at all: every call answers 404/405, so the
 * sign-in box fails with a meaningless message and nothing reaches the
 * database. When that is the case, and a real app server is listening locally,
 * go there instead of making the visitor diagnose it.
 *
 * Does nothing when the app server is the one serving this page, or when there
 * is no app server to find.
 */
async function relocateToAppServerIfStatic() {
  if (!backendAvailable()) return;

  let response;
  try {
    response = await fetch(`${API_BASE}/health`, { headers: { Accept: 'application/json' } });
  } catch {
    return; // nothing behind this address either — leave the page alone
  }
  if (response.ok) return; // we ARE the app server; carry on

  const base = await findAppServer();
  if (base) location.replace(`${base}${location.pathname}${location.hash}`);
}

/**
 * Look for the app server on the usual local port. Probed with `no-cors`
 * because the API sends no CORS headers: a reachable server resolves to an
 * opaque response, an absent one rejects. That is enough to tell them apart.
 */
async function findAppServer() {
  const candidates = [
    `${location.protocol}//${location.hostname}:3000`,
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ];

  for (const base of [...new Set(candidates)]) {
    if (base === location.origin) continue;
    try {
      await fetch(`${base}/api/health`, { mode: 'no-cors', cache: 'no-store' });
      return base;
    } catch {
      /* nothing listening there */
    }
  }

  return null;
}

/* ==========================================================================
   9. NEW FEATURES
   --------------------------------------------------------------------------
   a. watchlist         a heart on every poster, kept per account in localStorage
   b. sort              reorders the poster wall
   c. light / dark      one toggle in the header, remembered in this browser
   d. community reviews your own star rating + comment, shown in the review dialog
   Everything is saved in this browser only (no database), like the accounts.
   ========================================================================== */

/* ---------- a. WATCHLIST ---------- */
const WL_PREFIX  = 'moviewebsite.watchlist.';      /* + the member's email */
const wlCountEl  = document.getElementById('wlCount');
const reviewTrailerBtn = document.getElementById('reviewTrailer');
const reviewFavBtn     = document.getElementById('reviewFav');

function getWatchlist() {
  const user = getSession();
  if (!user) return [];
  try {
    const list = JSON.parse(localStorage.getItem(WL_PREFIX + user.email));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

function saveWatchlist(list) {
  const user = getSession();
  if (!user) return;
  try { localStorage.setItem(WL_PREFIX + user.email, JSON.stringify(list)); } catch { /* storage blocked */ }
}

/* one heart button per poster, added here so the 12 cards in the HTML stay clean */
cards.forEach(card => {
  const poster = card.querySelector('.poster');
  if (!poster) return;
  const heart = document.createElement('button');
  heart.type = 'button';
  heart.className = 'fav';
  heart.dataset.action = 'fav';
  heart.dataset.title = card.dataset.title;
  heart.setAttribute('aria-pressed', 'false');
  heart.setAttribute('aria-label', `Add ${card.dataset.title} to your watchlist`);
  heart.textContent = '♡';
  poster.appendChild(heart);
});

function toggleFav(title) {
  if (!getSession()) {
    toast('Sign in to save films to your watchlist');
    closeReview();
    openAuth('login');
    return;
  }
  const list = getWatchlist();
  const i = list.indexOf(title);
  if (i >= 0) { list.splice(i, 1); toast(`Removed “${title}” from your watchlist`); }
  else        { list.push(title);  toast(`Added “${title}” to your watchlist`); }
  saveWatchlist(list);
  refreshUserUI();
}

/* repaint everything that depends on who is signed in or what is saved */
function refreshUserUI() {
  const signedIn = Boolean(getSession());
  const list = getWatchlist();

  cards.forEach(card => {
    const heart = card.querySelector('.fav');
    if (!heart) return;
    const on = list.includes(card.dataset.title);
    heart.textContent = on ? '♥' : '♡';
    heart.setAttribute('aria-pressed', on ? 'true' : 'false');
    heart.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${card.dataset.title} ${on ? 'from' : 'to'} your watchlist`);
  });

  if (wlCountEl) wlCountEl.textContent = list.length;
  refreshAboutSaved();

  if (reviewFilm) {
    const on = list.includes(reviewFilm.title);
    reviewFavBtn.textContent = on ? '♥ In your watchlist' : '♡ Add to watchlist';
    reviewFavBtn.classList.toggle('is-faved', on);
  }

  if (activeGenre === 'watchlist') {
    if (!signedIn) resetFilters();      /* signed out: leave the watchlist view */
    else applyFilters();
  }
}

/* ---------- b. SORT ---------- */
const sortSelect    = document.getElementById('sortSelect');
const posterWall    = document.getElementById('posterWall');
const originalOrder = cards.slice();

function sortCards() {
  const key = sortSelect.value;
  const info = card => {
    const f = FILMS[card.dataset.title] || {};
    const rank = parseInt(((card.querySelector('.rank') || {}).textContent || '').replace(/\D/g, ''), 10);
    return { rank: rank || 999, score: f.score || 0, year: f.year || 0, title: card.dataset.title };
  };

  const list = originalOrder.slice();
  if (key !== 'default') {
    list.sort((a, b) => {
      const x = info(a), y = info(b);
      switch (key) {
        case 'rank':   return x.rank - y.rank;
        case 'score':  return y.score - x.score || x.rank - y.rank;
        case 'newest': return y.year - x.year   || x.rank - y.rank;
        case 'oldest': return x.year - y.year   || x.rank - y.rank;
        case 'az':     return x.title.localeCompare(y.title);
        default:       return 0;
      }
    });
  }
  list.forEach(card => posterWall.appendChild(card));
  toast('Sorted: ' + sortSelect.options[sortSelect.selectedIndex].text);
}

sortSelect.addEventListener('change', sortCards);

/* ---------- c. LIGHT / DARK THEME ---------- */
const THEME_KEY = 'moviewebsite.theme';
const themeBtn  = document.getElementById('themeBtn');

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeBtn.textContent = theme === 'light' ? '☀' : '☾';       /* sun / moon */
  themeBtn.title = theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme';
}

applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

themeBtn.addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  try { localStorage.setItem(THEME_KEY, next); } catch { /* storage blocked */ }
  applyTheme(next);
  toast(next === 'light' ? 'Light theme' : 'Dark theme');
});

/* ---------- d. COMMUNITY REVIEWS ---------- */
const REVIEWS_KEY   = 'moviewebsite.reviews';       /* { "Film title": [ {name,email,stars,text,date} ] } */
const userReviewsEl = document.getElementById('userReviews');
const MAX_COMMENT   = 300;

function readReviews() {
  try { return JSON.parse(localStorage.getItem(REVIEWS_KEY)) || {}; } catch { return {}; }
}
function writeReviews(all) {
  try { localStorage.setItem(REVIEWS_KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
}

/* tiny helper: build an element with a class and plain text (never innerHTML) */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const starText = n => '★'.repeat(n) + '☆'.repeat(5 - n);

function renderUserReviews(title) {
  const all  = readReviews();
  const list = (all[title] || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const me   = getSession();
  const mine = me ? list.find(r => r.email === me.email) : null;

  userReviewsEl.replaceChildren();

  /* header + average of the members' ratings */
  const head = el('div', 'ur-head');
  head.appendChild(el('h4', '', 'Community reviews'));
  const avg = el('span', 'ur-avg');
  if (list.length) {
    const mean = list.reduce((sum, r) => sum + r.stars, 0) / list.length;
    const strong = el('strong', '', `★ ${mean.toFixed(1)}`);
    avg.append(strong, ` from ${list.length} member${list.length === 1 ? '' : 's'}`);
  } else {
    avg.textContent = 'No member ratings yet';
  }
  head.appendChild(avg);
  userReviewsEl.appendChild(head);

  /* not signed in: invite them */
  if (!me) {
    const box = el('div', 'ur-signin');
    box.appendChild(el('span', '', 'Sign in to rate this film and leave a comment.'));
    const btn = el('button', 'btn btn-primary', 'Sign in');
    btn.type = 'button';
    btn.addEventListener('click', () => { closeReview(); openAuth('login'); });
    box.appendChild(btn);
    userReviewsEl.appendChild(box);
  } else {
    /* signed in: one rating per member per film (posting again updates it) */
    let picked = mine ? mine.stars : 0;

    const form = el('form', 'ur-form');
    form.noValidate = true;
    form.appendChild(el('span', 'ur-label', mine ? 'Your rating (you can update it)' : 'Your rating'));

    const pick = el('div', 'star-pick');
    pick.setAttribute('role', 'radiogroup');
    pick.setAttribute('aria-label', 'Your star rating');
    const starBtns = [];
    const paintStars = () => starBtns.forEach((b, i) => {
      b.classList.toggle('on', i < picked);
      b.setAttribute('aria-checked', i + 1 === picked ? 'true' : 'false');
    });
    for (let n = 1; n <= 5; n++) {
      const b = el('button', '', '★');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', `${n} star${n === 1 ? '' : 's'}`);
      b.addEventListener('click', () => { picked = n; paintStars(); error.textContent = ''; });
      starBtns.push(b);
      pick.appendChild(b);
    }
    form.appendChild(pick);

    const area = el('textarea');
    area.maxLength = MAX_COMMENT;
    area.placeholder = 'Say what you thought (optional)';
    area.setAttribute('aria-label', 'Your comment');
    area.value = mine ? mine.text : '';
    form.appendChild(area);

    const error = el('div', 'ur-error');
    error.setAttribute('role', 'alert');

    const row = el('div', 'ur-row');
    const counter = el('span', 'ur-count', `${area.value.length} / ${MAX_COMMENT}`);
    area.addEventListener('input', () => { counter.textContent = `${area.value.length} / ${MAX_COMMENT}`; });
    const submit = el('button', 'btn btn-primary', mine ? 'Update review' : 'Post review');
    submit.type = 'submit';
    row.append(counter, submit);
    form.append(error, row);

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!picked) { error.textContent = 'Choose a star rating first.'; return; }

      const fresh  = readReviews();
      const others = (fresh[title] || []).filter(r => r.email !== me.email);
      others.push({
        name: me.name || 'Member',
        email: me.email,
        stars: picked,
        text: area.value.trim().slice(0, MAX_COMMENT),
        date: new Date().toISOString()
      });
      fresh[title] = others;
      writeReviews(fresh);
      toast(mine ? 'Review updated' : 'Thanks! Your review is posted');
      renderUserReviews(title);
    });

    paintStars();
    userReviewsEl.appendChild(form);
  }

  /* the reviews themselves */
  if (!list.length) {
    userReviewsEl.appendChild(el('p', 'ur-empty', 'Be the first to review this film.'));
    return;
  }

  const ul = el('ul', 'ur-list');
  list.forEach(r => {
    const li = el('li', 'ur-item');
    const top = el('div', 'ur-item-head');
    top.appendChild(el('strong', '', r.name));
    top.appendChild(el('span', 'ur-stars', starText(r.stars)));
    const when = el('time', '', new Date(r.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
    top.appendChild(when);

    if (me && r.email === me.email) {
      const del = el('button', 'ur-del', 'Delete');
      del.type = 'button';
      del.addEventListener('click', () => {
        const fresh = readReviews();
        fresh[title] = (fresh[title] || []).filter(x => x.email !== me.email);
        if (!fresh[title].length) delete fresh[title];
        writeReviews(fresh);
        toast('Your review was deleted');
        renderUserReviews(title);
      });
      top.appendChild(del);
    }

    li.appendChild(top);
    if (r.text) li.appendChild(el('p', '', r.text));
    ul.appendChild(li);
  });
  userReviewsEl.appendChild(ul);
}

/* ---------- e. ABOUT: live numbers, taken from the film list ---------- */
(function fillAboutStats() {
  const films  = Object.values(FILMS);
  const years  = films.map(f => f.year);
  const genres = new Set(films.map(f => f.genre));
  const set = (id, value) => { const n = document.getElementById(id); if (n) n.textContent = value; };

  set('statFilms',  films.length);
  set('statGenres', genres.size);
  set('statYears',  Math.max(...years) - Math.min(...years));
})();

/* the "in your watchlist" tile follows the heart count */
function refreshAboutSaved() {
  const n = document.getElementById('statSaved');
  if (n) n.textContent = getWatchlist().length;
}

/* ==========================================================================
   10. FIRST PAINT
   ========================================================================== */
document.getElementById('year').textContent = new Date().getFullYear();

applyFilters();
updateNav();

/* If the browser holds a token, let the server confirm who that is. */
refreshSessionFromToken();

/* Served as a static file there is no API — move to the real one if it is up. */
relocateToAppServerIfStatic();
