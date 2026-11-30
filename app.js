import { logFeedEvent, loadTodayState, undoLastFeed, clearTodayFeeds } from "./store.js";
import { refreshLogsPanelIfOpen } from "./logs-panel.js";

const MAX_QUARTERS = 12; // 3 cans × 4 quarters

const elCounter = document.getElementById("counter");
const elFeedAmount = document.getElementById("feed-amount");
const btnAmountMinus = document.getElementById("btn-amount-minus");
const btnAmountPlus = document.getElementById("btn-amount-plus");
const btnLog = document.getElementById("btn-log");
const btnUndo = document.getElementById("btn-undo");
const btnReset = document.getElementById("btn-reset");
const elFeedVizSvg = document.getElementById("feed-viz-svg");
const wedgePaths = document.querySelectorAll("#feed-viz [data-wedge]");

let feedAmount = 1;
let dayTotal = 0;
let events = [];

function clampFeedAmount(n, total) {
  const room = Math.max(0, MAX_QUARTERS - total);
  const hi = Math.max(1, room);
  return Math.min(Math.max(1, Math.floor(n)), hi);
}

function syncWedges(n) {
  const cap = Math.min(n, MAX_QUARTERS);
  if (elFeedVizSvg) {
    elFeedVizSvg.dataset.count = String(n);
  }
  wedgePaths.forEach(function (el) {
    const i = Number.parseInt(el.getAttribute("data-wedge"), 10);
    const fed = Number.isFinite(i) && i < cap;
    el.classList.toggle("wedge-fed", fed);
  });
}

function paintFeedAmount() {
  const next = clampFeedAmount(feedAmount, dayTotal);
  feedAmount = next;
  elFeedAmount.textContent = String(feedAmount);
  btnAmountMinus.disabled = feedAmount <= 1;
  btnAmountPlus.disabled = dayTotal >= MAX_QUARTERS || feedAmount >= MAX_QUARTERS - dayTotal;
}

function paint() {
  elCounter.textContent = String(dayTotal);
  syncWedges(dayTotal);
  btnLog.disabled = dayTotal >= MAX_QUARTERS;
  btnUndo.disabled = events.length === 0;
  paintFeedAmount();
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

btnAmountMinus.addEventListener("click", function () {
  feedAmount = clampFeedAmount(feedAmount - 1, dayTotal);
  paintFeedAmount();
});

btnAmountPlus.addEventListener("click", function () {
  feedAmount = clampFeedAmount(feedAmount + 1, dayTotal);
  paintFeedAmount();
});

btnLog.addEventListener("click", async function () {
  const quarters = clampFeedAmount(feedAmount, dayTotal);
  if (dayTotal + quarters > MAX_QUARTERS) return;
  try {
    applyState(await logFeedEvent(quarters));
  } catch (err) {
    console.error("Failed to log feed:", err);
  }
});

btnUndo.addEventListener("click", async function () {
  try {
    applyState(await undoLastFeed());
  } catch (err) {
    console.error("Failed to undo:", err);
  }
});

btnReset.addEventListener("click", async function () {
  if (events.length === 0) return;
  if (!window.confirm("Clear all of today's feed logs?")) return;
  try {
    applyState(await clearTodayFeeds());
  } catch (err) {
    console.error("Failed to reset:", err);
  }
});

refresh();