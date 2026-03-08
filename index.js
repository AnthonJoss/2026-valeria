/* index.js */
const $ = (sel) => document.querySelector(sel);

const worldEl = $("#world");
const formEl = $("#chatForm");
const inputEl = $("#userInput");
const sendBtn = $("#sendBtn");
const catWrapEl = $("#catWrap");

const flowersLayerEl = $("#flowersLayer");
const catBubbleEl = $("#catBubble");
const catBubbleTextEl = catBubbleEl.querySelector(".talk__text");

const userBubbleEl = $("#userBubble");
const userBubbleTextEl = userBubbleEl.querySelector(".talk__text");

const DISPLAY_MS = 3000;
const GAP_MS = 3000;

const state = {
  introStarted: false,
  expectingName: false,
  expectingFlowers: false,
  allowedNames: ["valeria", "estefania"],
  surnameOnly: ["murga", "castro"],
  catQueue: Promise.resolve(),
  userHideTimer: null,
  romanceStarted: false,

  // música
  musicStarted: false,

  // after romance
  catReturnedAfterRomance: false,
};

const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* =========================
   ✅ MUSIC (iframe embed NORMAL, sin JS API)
   - iframe empieza en about:blank
   - en el CLICK del botón Enviar (cuando responde "Si" a flores)
     => seteamos src con autoplay=1 + start=3 + loop
   ========================= */
const MUSIC = {
  ytId: "CBu3pDPbGWA",
  startSeconds: 3,
};

function buildEmbedSrc(videoId, startSeconds = 0) {
  const startParam = startSeconds > 0 ? `&start=${startSeconds}` : "";
  return (
    `https://www.youtube.com/embed/${videoId}` +
    `?autoplay=1&loop=1&playlist=${videoId}` +
    `${startParam}` +
    `&controls=0&playsinline=1&rel=0`
  );
}

function startMusicFromUserClick() {
  if (state.musicStarted) return;

  const iframe = document.getElementById("bg-music");
  if (!iframe) return;

  iframe.src = buildEmbedSrc(MUSIC.ytId, MUSIC.startSeconds);
  state.musicStarted = true;
}

/* =========================
   ✅ Detectar duración de animaciones (para "cuando termine la animación")
   ========================= */
function parseTimeToMs(t) {
  const s = String(t || "").trim();
  if (!s) return 0;
  if (s.endsWith("ms")) return parseFloat(s) || 0;
  if (s.endsWith("s")) return (parseFloat(s) || 0) * 1000;
  return 0;
}

function maxAnimTotalMs(el) {
  if (!el) return 0;
  const cs = getComputedStyle(el);

  const durList = (cs.animationDuration || "0s")
    .split(",")
    .map((x) => x.trim());
  const delList = (cs.animationDelay || "0s").split(",").map((x) => x.trim());

  let max = 0;
  for (let i = 0; i < durList.length; i++) {
    const d = parseTimeToMs(durList[i]);
    const a = parseTimeToMs(delList[i] || delList[0] || "0s");
    max = Math.max(max, d + a);
  }

  // también consideramos transitions (por si tu show es por transition)
  const tDurList = (cs.transitionDuration || "0s")
    .split(",")
    .map((x) => x.trim());
  const tDelList = (cs.transitionDelay || "0s").split(",").map((x) => x.trim());

  for (let i = 0; i < tDurList.length; i++) {
    const d = parseTimeToMs(tDurList[i]);
    const a = parseTimeToMs(tDelList[i] || tDelList[0] || "0s");
    max = Math.max(max, d + a);
  }

  return max;
}

function maxAnimTotalMsDeep(rootEl) {
  if (!rootEl) return 0;
  let max = 0;

  // incluye root + todos sus descendientes
  const all = [rootEl, ...rootEl.querySelectorAll("*")];
  for (const el of all) {
    max = Math.max(max, maxAnimTotalMs(el));
  }
  return max;
}

function computeBouquetBuildMs() {
  // Solo el ramo (la planta)
  const plantEl = document.querySelector(".plant");
  let ms = maxAnimTotalMsDeep(plantEl);

  // fallback si tu CSS no usa animation-duration (o está en otro lado)
  if (!ms || ms < 500) ms = 6500;

  // clamp razonable
  return Math.max(1500, Math.min(ms, 20000));
}

/* =========================
   Core helpers
   ========================= */
function normalizeText(s) {
  return (s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function disableInput() {
  inputEl.disabled = true;
  sendBtn.disabled = true;
  inputEl.placeholder = "Espera al gatito...";
}
function enableInput() {
  inputEl.disabled = false;
  sendBtn.disabled = false;
  inputEl.placeholder = "Escribe aquí...";
  setTimeout(() => inputEl.focus(), 60);
}

function showBubble(el, textEl, text) {
  textEl.textContent = text;
  el.classList.add("show");
}
function hideBubble(el) {
  el.classList.remove("show");
}

function catSay(text, { onShow } = {}) {
  state.catQueue = state.catQueue.then(async () => {
    showBubble(catBubbleEl, catBubbleTextEl, text);
    if (typeof onShow === "function") onShow();
    await sleep(DISPLAY_MS);
    hideBubble(catBubbleEl);
    await sleep(GAP_MS);
  });
  return state.catQueue;
}

function userSayNow(text) {
  if (state.userHideTimer) clearTimeout(state.userHideTimer);
  showBubble(userBubbleEl, userBubbleTextEl, text);
  state.userHideTimer = setTimeout(() => hideBubble(userBubbleEl), DISPLAY_MS);
}

/* frases */
function catGreeting() {
  return pick([
    "Miau 😺",
    "Miauu~ ✨",
    "Prrr... holi 😽",
    "Miau miau 🐾",
    "Prrr... 😺",
  ]);
}
function catAskName() {
  return pick([
    "¿Cómo te llamas?",
    "¿Cuál es tu nombre?",
    "Dime tu nombre, porfis 😺",
    "Tu nombre, miau? 😸",
  ]);
}
function catSurnameMsg() {
  return pick([
    "Ese es tu apellido, yo necesito tu nombre.",
    "Miau… eso suena a apellido. Dime tu nombre 😺",
    "Eso parece apellido 🙈 yo necesito tu nombre.",
  ]);
}
function catTryAgain() {
  return pick([
    "Ups 😿… ese nombre no está en mi lista.",
    "Miau… no lo tengo registrado 😺",
    "Ay no 😿, intenta otra vez.",
  ]);
}
function catExtraHelp() {
  return pick([
    "Tip: solo tu nombre (sin apellidos) 😺",
    "Solo tu nombre, miau ✨",
    "Tu nombre de pila, porfis 🐾",
  ]);
}

function startIntro() {
  if (state.introStarted) return;
  state.introStarted = true;

  catWrapEl.classList.remove("is-walking");

  catSay(catGreeting());
  catSay(catAskName(), {
    onShow: () => {
      state.expectingName = true;
      enableInput();
    },
  });
}

function onCatArrivedStartTalking() {
  const onEnd = (e) => {
    if (e.animationName !== "catEnter") return;
    catWrapEl.removeEventListener("animationend", onEnd);
    startIntro();
  };
  catWrapEl.addEventListener("animationend", onEnd);
}

/* =========================
   ✅ Romantic flow: ocultar gato, mostrar flores, luego regresar abajo + frase
   ========================= */
function hideCatForRomance() {
  // evita que tape la flor mientras aparece todo
  catWrapEl.classList.remove("is-returned");
  catWrapEl.style.transition = "opacity 450ms ease";
  catWrapEl.style.opacity = "0";
  // por si quedaba burbuja visible
  hideBubble(catBubbleEl);
}

function showCatAtBottomAfterRomance() {
  if (state.catReturnedAfterRomance) return;
  state.catReturnedAfterRomance = true;

  document.documentElement.style.setProperty("--catY", "84%");
  catWrapEl.style.top = "84%";

  catWrapEl.classList.add("is-returned");

  catSay("Bueno, tal vez no sea el mejor detalle.");
  catSay("Mi programador no me ha dado mucho tiempo de vida");
  catSay("Mi trabajo es hacerte saber lo especial que eres");
  catSay("Su trabajo es hacerte feliz");
  catSay("Hacerte feliz por todo el tiempo que se le permita estar a tu lado");
  catSay("Y que no llores nunca más.");
  catSay("Para más detalles, consultar la carta");
}

/* ✅ SOLO FLORES */
function triggerFlowersMode() {
  if (state.romanceStarted) return;
  state.romanceStarted = true;

  // 🔥 corta cualquier cola de mensajes previa para que el final no se retrase
  state.catQueue = Promise.resolve();

  disableInput();
  hideBubble(catBubbleEl);
  hideBubble(userBubbleEl);

  // entra romanticismo
  worldEl.classList.add("is-romantic");

  // ocultar gatito mientras se arma el ramo
  hideCatForRomance();

  // ✅ “cuando termina el ramo” + 5 segundos
  const bouquetMs = computeBouquetBuildMs();
  const showAfterMs = bouquetMs + 5000;

  setTimeout(() => {
    showCatAtBottomAfterRomance();
  }, showAfterMs);
}

/* flujo */
function handleUserMessage(raw) {
  const clean = (raw || "").trim();
  if (!clean) return;

  userSayNow(clean);
  const norm = normalizeText(clean);

  // 1) Nombre
  if (state.expectingName) {
    if (state.allowedNames.includes(norm)) {
      state.expectingName = false;
      catSay("Jeje ya sabía que eras tú, Valeria Estefania.");
      catSay("¿Te gustan las flores?", {
        onShow: () => {
          state.expectingFlowers = true;
        },
      });
      return;
    }

    if (state.surnameOnly.includes(norm)) {
      catSay(catSurnameMsg());
      catSay(catExtraHelp());
      return;
    }

    catSay(`${catTryAgain()} ${catExtraHelp()}`);
    return;
  }

  // 2) Flores
  if (state.expectingFlowers) {
    if (norm === "si" || norm === "sí") {
      state.expectingFlowers = false;
      triggerFlowersMode();
      return;
    }

    catSay(
      pick([
        "Miau… responde con un “Si” 😺",
        "Jeje 😸 dime “Si” para mostrarte algo.",
        "Prrr… escribe “Si” ✨",
      ]),
    );
    return;
  }

  catSay(pick(["Miau 😺", "Prrr…", "Jeje 🐾"]));
}

/* =========================
   Envío SOLO con botón (NO Enter)
   y música en el 2do submit (flores + "Si")
   ========================= */
function sendCurrentInput() {
  const value = inputEl.value;
  inputEl.value = "";

  const norm = normalizeText(value);

  // ✅ exacto: segundo submit cuando pregunta flores y responden "Si"
  if (state.expectingFlowers === true && (norm === "si" || norm === "sí")) {
    startMusicFromUserClick(); // empieza desde el segundo 3
  }

  handleUserMessage(value);
  inputEl.focus();
}

function boot() {
  disableInput();
  onCatArrivedStartTalking();

  // ❌ No enviar con Enter
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  // ❌ No submit por form
  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
  });

  // ✅ Solo click en Enviar
  sendBtn.addEventListener("click", (e) => {
    e.preventDefault();
    sendCurrentInput();
  });

  setTimeout(() => {
    if (!state.introStarted) startIntro();
  }, 4600);
}

boot();
