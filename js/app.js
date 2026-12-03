/* MWW team coaching hub · 3 December 2026
   No login. Entries stay in localStorage on this phone. */
(function () {
  "use strict";

  var STORAGE_KEY = "mww-coach-20261203";
  var TIMER_MS = 3 * 60 * 1000;
  var PANELS = ["start", "pitch", "weekly", "year2027", "questions"];

  var state = { lang: "en", values: {}, timer: { mode: "idle", startAt: 0, remain: TIMER_MS } };
  var saveTimer = null;
  var raf = 0;

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (data && typeof data === "object") {
        if (data.lang === "mn" || data.lang === "en") state.lang = data.lang;
        if (data.values && typeof data.values === "object") state.values = data.values;
        if (data.timer && data.timer.mode === "running" && data.timer.startAt) {
          var remain = TIMER_MS - (Date.now() - data.timer.startAt);
          if (remain > 0) {
            state.timer = { mode: "running", startAt: data.timer.startAt, remain: remain };
          } else {
            state.timer = { mode: "ended", startAt: 0, remain: 0 };
          }
        }
      }
    } catch (e) { /* keep empty state */ }
  }

  function persist() {
    try {
      var payload = { lang: state.lang, values: state.values, timer: {} };
      if (state.timer.mode === "running") {
        payload.timer = { mode: "running", startAt: state.timer.startAt };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) { /* private mode or full */ }
  }

  function touchSave(msg) {
    var el = document.getElementById("save-state");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-idle", !msg);
  }

  function scheduleSave() {
    persist();
    var en = document.documentElement.lang === "mn" ? "Хадгаллаа" : "Saved on this phone";
    touchSave(en);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { touchSave(""); }, 1600);
  }

  function applyPlaceholders() {
    var lang = state.lang;
    document.querySelectorAll("[data-ph-en]").forEach(function (el) {
      var ph = lang === "mn" ? el.getAttribute("data-ph-mn") : el.getAttribute("data-ph-en");
      if (ph) el.setAttribute("placeholder", ph);
    });
  }

  function setLang(lang) {
    state.lang = lang === "mn" ? "mn" : "en";
    document.documentElement.lang = state.lang;
    document.querySelectorAll(".lang-switch button").forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-lang") === state.lang ? "true" : "false");
    });
    applyPlaceholders();
    updateTimerStatus();
    persist();
  }

  function bindFields() {
    document.querySelectorAll("[data-store]").forEach(function (el) {
      var key = el.getAttribute("data-store");
      if (state.values[key]) el.value = state.values[key];
      el.addEventListener("input", function () {
        state.values[key] = el.value;
        scheduleSave();
      });
    });
  }

  function showPanel(id, fromUser) {
    if (PANELS.indexOf(id) === -1) id = "start";
    document.querySelectorAll(".panel").forEach(function (panel) {
      var on = panel.getAttribute("data-panel") === id;
      panel.classList.toggle("is-active", on);
      if (on) panel.removeAttribute("hidden");
      else panel.setAttribute("hidden", "");
    });
    document.querySelectorAll(".site-nav a").forEach(function (a) {
      a.setAttribute("aria-current", a.getAttribute("data-panel") === id ? "true" : "false");
    });
    if (fromUser) {
      if (history.replaceState) history.replaceState(null, "", "#" + id);
      else location.hash = id;
      var main = document.getElementById("main");
      if (main) window.scrollTo(0, Math.max(0, main.offsetTop - headerOffset() - 8));
    }
    updateDock();
  }

  function headerOffset() {
    var h = document.getElementById("site-header");
    var n = document.getElementById("site-nav");
    return (h ? h.offsetHeight : 0) + (n ? n.offsetHeight : 0);
  }

  function setStickyVars() {
    var h = document.getElementById("site-header");
    var n = document.getElementById("site-nav");
    document.documentElement.style.setProperty("--header-h", (h ? h.offsetHeight : 0) + "px");
    document.documentElement.style.setProperty("--nav-h", (n ? n.offsetHeight : 0) + "px");
  }

  function panelFromHash() {
    var id = (location.hash || "#start").replace("#", "");
    return PANELS.indexOf(id) === -1 ? "start" : id;
  }

  /* Timer */
  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  function remainNow() {
    if (state.timer.mode === "running") {
      return Math.max(0, TIMER_MS - (Date.now() - state.timer.startAt));
    }
    return state.timer.remain;
  }

  function updateTimerStatus() {
    var status = document.getElementById("timer-status");
    if (!status) return;
    var mn = state.lang === "mn";
    var t = fmt(remainNow());
    var text;
    if (state.timer.mode === "running") text = mn ? "Явагдаж байна: " + t : "Running: " + t;
    else if (state.timer.mode === "ended") text = mn ? "Цаг дууслаа" : "Time is up";
    else text = mn ? "Бэлэн: 3:00" : "Ready: 3:00";
    status.textContent = text;
  }

  function renderTimer() {
    var remain = remainNow();
    var face = document.getElementById("timer-face");
    var bar = document.getElementById("timer-bar");
    var wrap = document.getElementById("timer-wrap");
    var dock = document.getElementById("timer-dock");
    if (face) face.textContent = fmt(remain);
    if (dock) dock.textContent = fmt(remain);
    if (bar) {
      var used = state.timer.mode === "idle" ? 0 : (1 - remain / TIMER_MS) * 100;
      bar.style.width = Math.min(100, Math.max(0, used)) + "%";
    }
    if (wrap) {
      wrap.classList.toggle("is-running", state.timer.mode === "running");
      wrap.classList.toggle("is-ended", state.timer.mode === "ended");
    }
    if (dock) {
      dock.classList.toggle("is-ended", state.timer.mode === "ended");
    }
    updateTimerStatus();
    updateDock();
  }

  function updateDock() {
    var dock = document.getElementById("timer-dock");
    if (!dock) return;
    var onPitch = document.getElementById("pitch") && document.getElementById("pitch").classList.contains("is-active");
    var show = (state.timer.mode === "running" || state.timer.mode === "ended") && !onPitch;
    dock.hidden = !show;
    dock.classList.toggle("is-visible", show);
  }

  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) { /* ignore */ }
  }

  function tick() {
    if (state.timer.mode !== "running") return;
    var remain = remainNow();
    if (remain <= 0) {
      state.timer = { mode: "ended", startAt: 0, remain: 0 };
      persist();
      renderTimer();
      beep();
      return;
    }
    renderTimer();
    raf = window.requestAnimationFrame(tick);
  }

  function startTimer() {
    if (state.timer.mode === "running") return;
    state.timer = { mode: "running", startAt: Date.now(), remain: TIMER_MS };
    persist();
    renderTimer();
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  function resetTimer() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    state.timer = { mode: "idle", startAt: 0, remain: TIMER_MS };
    persist();
    renderTimer();
  }

  function clearNotes() {
    var mn = state.lang === "mn";
    var ok = window.confirm(
      mn
        ? "Энэ утсан дээрх бүх тэмдэглэлийг арилгах уу?"
        : "Clear all notes saved on this phone?"
    );
    if (!ok) return;
    state.values = {};
    document.querySelectorAll("[data-store]").forEach(function (el) { el.value = ""; });
    persist();
    touchSave(mn ? "Тэмдэглэл арилгалаа" : "Notes cleared");
  }

  function onReady() {
    load();
    setLang(state.lang);
    bindFields();
    setStickyVars();
    showPanel(panelFromHash(), false);
    renderTimer();
    if (state.timer.mode === "running") raf = requestAnimationFrame(tick);

    document.querySelectorAll(".lang-switch button").forEach(function (btn) {
      btn.addEventListener("click", function () { setLang(btn.getAttribute("data-lang")); });
    });
    document.querySelectorAll(".site-nav a").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        showPanel(a.getAttribute("data-panel"), true);
      });
    });
    window.addEventListener("hashchange", function () { showPanel(panelFromHash(), false); });
    window.addEventListener("resize", setStickyVars);
    document.addEventListener("visibilitychange", function () {
      if (state.timer.mode === "running") renderTimer();
    });

    var startBtn = document.getElementById("timer-start");
    var resetBtn = document.getElementById("timer-reset");
    if (startBtn) startBtn.addEventListener("click", startTimer);
    if (resetBtn) resetBtn.addEventListener("click", resetTimer);
    var clearBtn = document.getElementById("clear-notes");
    if (clearBtn) clearBtn.addEventListener("click", clearNotes);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onReady);
  else onReady();
})();
