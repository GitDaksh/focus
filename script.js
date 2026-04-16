const STORAGE_KEY = "focus-mode-state-v2";
const ritualSteps = [
  "Phone out of reach",
  "Notifications muted",
  "Only one task open",
  "Water nearby",
];

const ringLength = 326.73;

const els = {
  clockNow: document.getElementById("clockNow"),
  dateNow: document.getElementById("dateNow"),
  wastedToday: document.getElementById("wastedToday"),
  streakCount: document.getElementById("streakCount"),
  sessionsCompleted: document.getElementById("sessionsCompleted"),
  modeLabel: document.getElementById("modeLabel"),
  modeHint: document.getElementById("modeHint"),
  intentInput: document.getElementById("intentInput"),
  focusMinutes: document.getElementById("focusMinutes"),
  breakMinutes: document.getElementById("breakMinutes"),
  timerLabel: document.getElementById("timerLabel"),
  timerDisplay: document.getElementById("timerDisplay"),
  timerSubtext: document.getElementById("timerSubtext"),
  progressCircle: document.getElementById("progressCircle"),
  ritualList: document.getElementById("ritualList"),
  sessionNotes: document.getElementById("sessionNotes"),
  noteTitle: document.getElementById("noteTitle"),
  saveNotes: document.getElementById("saveNotes"),
  clearNotes: document.getElementById("clearNotes"),
  noteSaveStatus: document.getElementById("noteSaveStatus"),
  noteWordCount: document.getElementById("noteWordCount"),
  wasteClock: document.getElementById("wasteClock"),
  wasteLiveState: document.getElementById("wasteLiveState"),
  wasteReason: document.getElementById("wasteReason"),
  wasteLog: document.getElementById("wasteLog"),
  focusedMinutes: document.getElementById("focusedMinutes"),
  attentionScore: document.getElementById("attentionScore"),
  breaksCompleted: document.getElementById("breaksCompleted"),
  sessionTimeline: document.getElementById("sessionTimeline"),
  startFocus: document.getElementById("startFocus"),
  pauseTimer: document.getElementById("pauseTimer"),
  skipPhase: document.getElementById("skipPhase"),
  toggleWaste: document.getElementById("toggleWaste"),
  addWasteEntry: document.getElementById("addWasteEntry"),
  resetDay: document.getElementById("resetDay"),
  themeToggle: document.getElementById("themeToggle"),
  themeToggleLabel: document.getElementById("themeToggleLabel"),
};

const noteTemplates = {
  "brain-dump": "What is on my mind?\n- \n- \n-\n\nNext clear step:\n- ",
  meeting: "Meeting notes\n\nKey points\n- \n- \n-\n\nActions\n- ",
  review: "What worked\n- \n- \n\nWhat needs work\n- \n- \n\nNext move\n- ",
};

const defaultState = () => ({
  date: getTodayKey(),
  theme: "light",
  noteTitle: "Untitled note",
  noteSavedAt: null,
  intent: "",
  focusMinutes: 25,
  breakMinutes: 5,
  notes: "",
  ritual: ritualSteps.map(() => false),
  timer: {
    phase: "focus",
    running: false,
    endsAt: null,
    remainingMs: 25 * 60 * 1000,
    durationMs: 25 * 60 * 1000,
  },
  waste: {
    totalMs: 0,
    liveStartedAt: null,
    entries: [],
  },
  stats: {
    focusedMs: 0,
    sessionsCompleted: 0,
    breaksCompleted: 0,
    streak: 0,
  },
  timeline: [],
});

let state = loadState();
let notesDirty = false;

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!stored || stored.date !== getTodayKey()) return hydrateNewDay(stored);
    return sanitizeState(stored);
  } catch {
    return defaultState();
  }
}

function hydrateNewDay(previous) {
  const fresh = defaultState();
  if (!previous) return fresh;
  const focusedYesterday = previous.stats?.focusedMs || 0;
  fresh.stats.streak = focusedYesterday >= 25 * 60 * 1000 ? (previous.stats?.streak || 0) + 1 : 0;
  fresh.theme = previous.theme || fresh.theme;
  return fresh;
}

function sanitizeState(raw) {
  const clean = defaultState();
  return {
    ...clean,
    ...raw,
    timer: { ...clean.timer, ...raw.timer },
    waste: {
      ...clean.waste,
      ...raw.waste,
      entries: Array.isArray(raw.waste?.entries) ? raw.waste.entries : [],
    },
    stats: { ...clean.stats, ...raw.stats },
    ritual: Array.isArray(raw.ritual) ? raw.ritual.slice(0, ritualSteps.length) : clean.ritual,
    timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function setText(el, value) {
  if (el) el.textContent = value;
}

function formatClock(date) {
  return new Intl.DateTimeFormat([], { hour: "2-digit", minute: "2-digit" }).format(date);
}

function formatDate(date) {
  return new Intl.DateTimeFormat([], { weekday: "long", month: "long", day: "numeric" }).format(date);
}

function formatDateTime(date) {
  return new Intl.DateTimeFormat([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDuration(ms, compact = false) {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (compact) {
    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes.toString().padStart(2, "0")}m`;
  }
  return `${hours ? `${hours.toString().padStart(2, "0")}:` : ""}${minutes.toString().padStart(2, "0")}`;
}

function formatTimer(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

function getLiveWasteTotal() {
  return state.waste.totalMs + (state.waste.liveStartedAt ? Date.now() - state.waste.liveStartedAt : 0);
}

function deriveAttentionScore() {
  const focusMinutes = state.stats.focusedMs / 60000;
  const wastedMinutes = getLiveWasteTotal() / 60000;
  if (focusMinutes === 0 && wastedMinutes === 0) return 100;
  return Math.max(0, Math.min(100, Math.round((focusMinutes / (focusMinutes + wastedMinutes)) * 100)));
}

function pushTimeline(type, title, meta) {
  state.timeline.unshift({
    id: crypto.randomUUID(),
    type,
    title,
    meta,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  });
  state.timeline = state.timeline.slice(0, 12);
}

function renderRitual() {
  if (!els.ritualList) return;
  const template = document.getElementById("ritualItemTemplate");
  els.ritualList.innerHTML = "";
  ritualSteps.forEach((step, index) => {
    const node = template.content.firstElementChild.cloneNode(true);
    const checkbox = node.querySelector("input");
    const text = node.querySelector("span");
    checkbox.checked = Boolean(state.ritual[index]);
    checkbox.addEventListener("change", () => {
      state.ritual[index] = checkbox.checked;
      saveState();
    });
    text.textContent = step;
    els.ritualList.appendChild(node);
  });
}

function renderWasteLog() {
  if (!els.wasteLog) return;
  els.wasteLog.innerHTML = "";
  if (!state.waste.entries.length) {
    els.wasteLog.innerHTML = `<div class="list-item muted">No drift logged yet.</div>`;
    return;
  }
  state.waste.entries.slice(0, 8).forEach((entry) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `<strong>${entry.reason || "Unlabeled drift"}</strong><div class="muted">${formatDuration(entry.durationMs, true)} at ${entry.time}</div>`;
    els.wasteLog.appendChild(item);
  });
}

function renderTimeline() {
  if (!els.sessionTimeline) return;
  els.sessionTimeline.innerHTML = "";
  if (!state.timeline.length) {
    els.sessionTimeline.innerHTML = `<div class="list-item muted">Nothing logged yet.</div>`;
    return;
  }
  state.timeline.forEach((entry) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML = `<strong>${entry.title}</strong><div class="muted">${entry.meta} · ${entry.time}</div>`;
    els.sessionTimeline.appendChild(item);
  });
}

function updateModeCopy() {
  if (!els.modeLabel || !els.modeHint) return;
  if (state.waste.liveStartedAt) {
    els.modeLabel.textContent = "Drifting";
    els.modeHint.textContent = "Name it, stop it, return clean.";
    return;
  }
  if (state.timer.running && state.timer.phase === "focus") {
    els.modeLabel.textContent = "In focus";
    els.modeHint.textContent = state.intent || "One task. One timer.";
    return;
  }
  if (state.timer.running && state.timer.phase === "break") {
    els.modeLabel.textContent = "On break";
    els.modeHint.textContent = "Short reset before the next block.";
    return;
  }
  els.modeLabel.textContent = "Ready";
  els.modeHint.textContent = "Set one clear target and begin.";
}

function render() {
  document.body.dataset.theme = state.theme;
  setText(els.clockNow, formatClock(new Date()));
  setText(els.dateNow, formatDate(new Date()));
  if (els.themeToggleLabel) els.themeToggleLabel.textContent = state.theme === "dark" ? "Light mode" : "Dark mode";

  if (els.intentInput) els.intentInput.value = state.intent;
  if (els.focusMinutes) els.focusMinutes.value = String(state.focusMinutes);
  if (els.breakMinutes) els.breakMinutes.value = String(state.breakMinutes);
  if (els.sessionNotes) els.sessionNotes.value = state.notes;
  if (els.noteTitle) els.noteTitle.value = state.noteTitle;

  const remainingMs = state.timer.running && state.timer.endsAt
    ? Math.max(0, state.timer.endsAt - Date.now())
    : state.timer.remainingMs;

  setText(els.timerDisplay, formatTimer(remainingMs));
  setText(els.timerLabel, state.timer.phase === "focus" ? "Focus block" : "Break block");
  setText(els.timerSubtext, state.timer.phase === "focus" ? "Quiet work, clear boundaries." : "A short reset before you go again.");
  if (els.progressCircle) {
    const progress = state.timer.durationMs ? 1 - remainingMs / state.timer.durationMs : 0;
    els.progressCircle.style.strokeDashoffset = `${ringLength * (1 - progress)}`;
  }

  setText(els.wastedToday, formatDuration(getLiveWasteTotal(), true));
  setText(els.wasteClock, formatTimer(state.waste.liveStartedAt ? Date.now() - state.waste.liveStartedAt : 0));
  setText(els.wasteLiveState, state.waste.liveStartedAt ? "Leaking" : "Idle");
  if (els.toggleWaste) els.toggleWaste.textContent = state.waste.liveStartedAt ? "Stop wasting time" : "Start wasting time";
  if (els.startFocus) {
    els.startFocus.textContent =
      !state.timer.running && state.timer.phase === "focus" && state.timer.remainingMs < state.focusMinutes * 60 * 1000
        ? "Resume focus"
        : "Start focus";
  }

  setText(els.focusedMinutes, formatDuration(state.stats.focusedMs, true));
  setText(els.attentionScore, String(deriveAttentionScore()));
  setText(els.breaksCompleted, String(state.stats.breaksCompleted));
  setText(els.sessionsCompleted, String(state.stats.sessionsCompleted));
  setText(els.streakCount, `${state.stats.streak} days`);
  if (els.noteWordCount) {
    const words = state.notes.trim() ? state.notes.trim().split(/\s+/).length : 0;
    els.noteWordCount.textContent = `${words} ${words === 1 ? "word" : "words"}`;
  }
  if (els.noteSaveStatus) {
    if (notesDirty) {
      els.noteSaveStatus.textContent = "Unsaved changes";
    } else if (state.noteSavedAt) {
      els.noteSaveStatus.textContent = `Saved ${formatDateTime(new Date(state.noteSavedAt))}`;
    } else {
      els.noteSaveStatus.textContent = "Not saved yet";
    }
  }

  updateModeCopy();
  renderRitual();
  renderWasteLog();
  renderTimeline();
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function applyDurationSettings() {
  if (!els.focusMinutes || !els.breakMinutes) return;
  state.focusMinutes = clamp(Number(els.focusMinutes.value) || 25, 10, 90);
  state.breakMinutes = clamp(Number(els.breakMinutes.value) || 5, 3, 30);
  if (!state.timer.running) {
    const ms = (state.timer.phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60 * 1000;
    state.timer.remainingMs = ms;
    state.timer.durationMs = ms;
  }
  saveState();
  render();
}

function startPhase(phase) {
  if (els.focusMinutes && els.breakMinutes) applyDurationSettings();
  const fullDurationMs = (phase === "focus" ? state.focusMinutes : state.breakMinutes) * 60 * 1000;
  const shouldResume =
    !state.timer.running &&
    state.timer.phase === phase &&
    state.timer.remainingMs > 0 &&
    state.timer.remainingMs < fullDurationMs;
  state.timer.phase = phase;
  state.timer.running = true;
  state.timer.durationMs = fullDurationMs;
  state.timer.remainingMs = shouldResume ? state.timer.remainingMs : fullDurationMs;
  state.timer.endsAt = Date.now() + state.timer.remainingMs;
  pushTimeline(phase, shouldResume ? `${phase === "focus" ? "Focus" : "Break"} resumed` : `${phase === "focus" ? "Focus" : "Break"} started`, phase === "focus" ? (state.intent || "Unnamed task") : `${state.breakMinutes} minute reset`);
  saveState();
  render();
}

function pauseTimer() {
  if (!state.timer.running) return;
  state.timer.remainingMs = Math.max(0, state.timer.endsAt - Date.now());
  state.timer.running = false;
  state.timer.endsAt = null;
  pushTimeline("pause", "Timer paused", `${state.timer.phase} block paused`);
  saveState();
  render();
}

function finishPhase() {
  if (state.timer.phase === "focus") {
    state.stats.focusedMs += state.timer.durationMs;
    state.stats.sessionsCompleted += 1;
    pushTimeline("done", "Focus finished", `${formatDuration(state.timer.durationMs, true)} completed`);
    state.timer.running = false;
    startPhase("break");
    return;
  }
  state.stats.breaksCompleted += 1;
  pushTimeline("done", "Break finished", "Back to focus");
  state.timer.running = false;
  state.timer.phase = "focus";
  state.timer.durationMs = state.focusMinutes * 60 * 1000;
  state.timer.remainingMs = state.timer.durationMs;
  state.timer.endsAt = null;
  saveState();
  render();
}

function skipPhase() {
  if (state.timer.phase === "focus") {
    pushTimeline("skip", "Focus skipped", "Phase manually skipped");
    state.timer.running = false;
    startPhase("break");
    return;
  }
  pushTimeline("skip", "Break skipped", "Back into focus manually");
  state.timer.running = false;
  state.timer.phase = "focus";
  state.timer.remainingMs = state.focusMinutes * 60 * 1000;
  state.timer.durationMs = state.timer.remainingMs;
  state.timer.endsAt = null;
  saveState();
  render();
}

function toggleWaste() {
  if (state.waste.liveStartedAt) {
    const durationMs = Date.now() - state.waste.liveStartedAt;
    state.waste.totalMs += durationMs;
    state.waste.entries.unshift({
      id: crypto.randomUUID(),
      reason: els.wasteReason ? els.wasteReason.value.trim() : "",
      durationMs,
      time: formatClock(new Date()),
    });
    state.waste.entries = state.waste.entries.slice(0, 20);
    state.waste.liveStartedAt = null;
    if (els.wasteReason) els.wasteReason.value = "";
    pushTimeline("waste", "Recovered from drift", `${formatDuration(durationMs, true)} lost`);
  } else {
    state.waste.liveStartedAt = Date.now();
    pushTimeline("waste", "Drift started", (els.wasteReason && els.wasteReason.value.trim()) || "Unspecified distraction");
  }
  saveState();
  render();
}

function addManualWasteEntry() {
  const minutes = window.prompt("How many minutes got lost?");
  if (minutes === null) return;
  const numeric = Number(minutes);
  if (!Number.isFinite(numeric) || numeric <= 0) return;
  const durationMs = numeric * 60 * 1000;
  const reason = (els.wasteReason && els.wasteReason.value.trim()) || "Manual waste entry";
  state.waste.totalMs += durationMs;
  state.waste.entries.unshift({
    id: crypto.randomUUID(),
    reason,
    durationMs,
    time: formatClock(new Date()),
  });
  state.waste.entries = state.waste.entries.slice(0, 20);
  if (els.wasteReason) els.wasteReason.value = "";
  pushTimeline("waste", "Waste logged", `${reason} for ${formatDuration(durationMs, true)}`);
  saveState();
  render();
}

function resetDay() {
  const keepTheme = state.theme;
  state = defaultState();
  state.theme = keepTheme;
  saveState();
  render();
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  saveState();
  render();
}

function saveNotes() {
  state.noteSavedAt = new Date().toISOString();
  notesDirty = false;
  saveState();
  render();
}

function clearNotes() {
  state.noteTitle = "Untitled note";
  state.notes = "";
  notesDirty = true;
  saveState();
  render();
}

function insertTemplate(templateKey) {
  const template = noteTemplates[templateKey];
  if (!template) return;
  state.notes = template;
  notesDirty = true;
  saveState();
  render();
}

function bindEvents() {
  if (els.intentInput) {
    els.intentInput.addEventListener("input", (event) => {
      state.intent = event.target.value;
      saveState();
      render();
    });
  }

  if (els.sessionNotes) {
    els.sessionNotes.addEventListener("input", (event) => {
      state.notes = event.target.value;
      notesDirty = true;
      saveState();
      render();
    });
  }

  if (els.noteTitle) {
    els.noteTitle.addEventListener("input", (event) => {
      state.noteTitle = event.target.value || "Untitled note";
      notesDirty = true;
      saveState();
      render();
    });
  }

  if (els.focusMinutes) els.focusMinutes.addEventListener("change", applyDurationSettings);
  if (els.breakMinutes) els.breakMinutes.addEventListener("change", applyDurationSettings);
  if (els.startFocus) els.startFocus.addEventListener("click", () => !state.timer.running && startPhase("focus"));
  if (els.pauseTimer) els.pauseTimer.addEventListener("click", pauseTimer);
  if (els.skipPhase) els.skipPhase.addEventListener("click", skipPhase);
  if (els.toggleWaste) els.toggleWaste.addEventListener("click", toggleWaste);
  if (els.addWasteEntry) els.addWasteEntry.addEventListener("click", addManualWasteEntry);
  if (els.resetDay) els.resetDay.addEventListener("click", resetDay);
  if (els.themeToggle) els.themeToggle.addEventListener("click", toggleTheme);
  if (els.saveNotes) els.saveNotes.addEventListener("click", saveNotes);
  if (els.clearNotes) els.clearNotes.addEventListener("click", clearNotes);
  document.querySelectorAll("[data-template]").forEach((button) => {
    button.addEventListener("click", () => insertTemplate(button.getAttribute("data-template")));
  });
}

function tick() {
  if (state.timer.running && state.timer.endsAt && Date.now() >= state.timer.endsAt) finishPhase();
  render();
}

bindEvents();
render();
window.setInterval(tick, 1000);
