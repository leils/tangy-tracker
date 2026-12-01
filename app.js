import {
  logOrMergeFeedEvent,
  logTreatEvent,
  loadTodayState,
  undoLastEvent,
  clearTodayFeeds,
} from "./store.js";
import { refreshLogsPanelIfOpen } from "./logs-panel.js";

const MAX_QUARTERS = 12;
const FLUSH_MS = 650;

const elCounter = document.getElementById("counter");
const btnTreat = document.getElementById("btn-treat");
const btnUndo = document.getElementById("btn-undo");
const btnReset = document.getElementById("btn-reset");
const elFeedVizSvg = document.getElementById("feed-viz-svg");
const wedgePaths = document.querySelectorAll("#feed-viz [data-wedge]");

let dayTotal = 0;
let events = [];
let pendingQuarters = 0;
let flushTimer = null;
let flushing = false;

function scheduleFlush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flushPending, FLUSH_MS);
}

async function flushPending() {
  flushTimer = null;
  if (pendingQuarters <= 0 || flushing) return;
  const batch = pendingQuarters;
  pendingQuarters = 0;
  flushing = true;
  paint();
  try {
    applyState(await logOrMergeFeedEvent(batch));
  } catch (err) {
    console.error("Failed to log feed:", err);
    pendingQuarters = batch;
    paint();
  } finally {
    flushing = false;
  }
}

function onWedgeTap(index) {
  if (flushing) return;
  if (index < dayTotal) return;
  const nextPending = index - dayTotal + 1;
  if (dayTotal + nextPending > MAX_QUARTERS) return;
  pendingQuarters = nextPending;
  paint();
  scheduleFlush();
}

function syncWedges() {
  if (elFeedVizSvg) {
    elFeedVizSvg.dataset.count = String(dayTotal + pendingQuarters);
  }
  wedgePaths.forEach(function (el) {
    const i = Number.parseInt(el.getAttribute("data-wedge"), 10);
    if (!Number.isFinite(i)) return;
    const fed = i < dayTotal;
    const pending = !fed && i < dayTotal + pendingQuarters;
    const canAdd = dayTotal + (i - dayTotal + 1) <= MAX_QUARTERS;
    const tappable = !fed && i >= dayTotal && i < MAX_QUARTERS && canAdd;

    el.classList.toggle("wedge-fed", fed);
    el.classList.toggle("wedge-pending", pending);
    el.classList.toggle("wedge-tappable", tappable);
    el.setAttribute("aria-pressed", fed || pending ? "true" : "false");
    el.setAttribute("tabindex", tappable ? "0" : "-1");
  });
}

function paint() {
  elCounter.textContent = String(dayTotal);
  syncWedges();
  const atMax = dayTotal + pendingQuarters >= MAX_QUARTERS;
  const busy = pendingQuarters > 0;
  btnTreat.disabled = busy;
  btnUndo.disabled = events.length === 0 || busy;
  btnReset.disabled = events.length === 0 || busy;
  elFeedVizSvg.setAttribute(
    "aria-label",
    atMax
      ? "Daily max reached"
      : `Fed today ${dayTotal} of ${MAX_QUARTERS}. Tap wedges to add this feeding.`
  );
}

function applyState(state) {
  dayTotal = state.total;
  events = state.events;
  paint();
  refreshLogsPanelIfOpen();
}

async function refresh() {
  try {
    applyState(await loadTodayState());
  } catch (err) {
    console.error("Failed to load today's feeds:", err);
    applyState({ events: [], total: 0 });
  }
}

wedgePaths.forEach(function (el) {
  const index = Number.parseInt(el.getAttribute("data-wedge"), 10);
  el.setAttribute("role", "button");
  el.addEventListener("click", function (e) {
    e.preventDefault();
    onWedgeTap(index);
  });
  el.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onWedgeTap(index);
    }
  });
});

btnTreat.addEventListener("click", async function () {
  if (pendingQuarters > 0) return;
  try {
    applyState(await logTreatEvent());
  } catch (err) {
    console.error("Failed to log treat:", err);
  }
});

btnUndo.addEventListener("click", async function () {
  if (pendingQuarters > 0) return;
  try {
    applyState(await undoLastEvent());
  } catch (err) {
    console.error("Failed to undo:", err);
  }
});

btnReset.addEventListener("click", async function () {
  if (events.length === 0 || pendingQuarters > 0) return;
  if (!window.confirm("Clear all of today's feed logs?")) return;
  try {
    applyState(await clearTodayFeeds());
  } catch (err) {
    console.error("Failed to reset:", err);
  }
});

refresh();