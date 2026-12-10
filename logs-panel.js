import {
  loadRecentLogs,
  groupEventsByPacificDay,
  sumQuarters,
  KIND_TREAT,
  KIND_NOTE,
} from "./store.js";
import {
  formatPacificTime,
  formatPacificDayHeading,
  lastNDaysPacificBounds,
  addDaysToYmd,
} from "./pacific.js";

const INITIAL_HISTORY_DAYS = 5;
const LOAD_MORE_STEP = 5;

const elBackdrop = document.getElementById("logs-backdrop");
const elPanel = document.getElementById("logs-panel");
const elList = document.getElementById("logs-list");
const elPanelTitle = document.getElementById("logs-panel-title");
const btnOpen = document.getElementById("btn-logs-open");
const btnClose = document.getElementById("btn-logs-close");

let isOpen = false;
let loadedDays = INITIAL_HISTORY_DAYS;

function orderedDayKeys() {
  const { endYmd } = lastNDaysPacificBounds(loadedDays);
  const keys = [];
  for (let i = 0; i < loadedDays; i++) {
    keys.push(addDaysToYmd(endYmd, -i));
  }
  return keys;
}

function formatQuarters(n) {
  return n === 1 ? "1 q" : `${n} q`;
}

function formatCans(n) {
  return n === 1 ? "1 can" : `${n} cans`;
}

function updatePanelTitle() {
  if (elPanelTitle) {
    elPanelTitle.textContent = `Last ${loadedDays} days`;
  }
}

function appendLoadMore() {
  const wrap = document.createElement("p");
  wrap.className = "logs-load-more-wrap";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-ghost btn-load-more";
  btn.textContent = `load more (+${LOAD_MORE_STEP} days)`;
  btn.addEventListener("click", function () {
    loadedDays += LOAD_MORE_STEP;
    renderLogs();
  });
  wrap.appendChild(btn);
  elList.appendChild(wrap);
}

function renderDays(groups) {
  elList.replaceChildren();
  updatePanelTitle();
  const keys = orderedDayKeys();
  let any = false;

  for (const ymd of keys) {
    const dayEvents = groups.get(ymd) ?? [];
    if (dayEvents.length === 0) continue;
    any = true;

    const section = document.createElement("section");
    section.className = "logs-day";

    const heading = document.createElement("h3");
    heading.className = "logs-day-title";
    heading.textContent = formatPacificDayHeading(ymd);

    const quarterTotal = sumQuarters(dayEvents);
    if (quarterTotal > 0) {
      const total = document.createElement("span");
      total.className = "logs-day-total";
      total.textContent = formatCans(quarterTotal / 4);
      heading.append(total);
    }

    const list = document.createElement("ul");
    list.className = "logs-day-list";

    const sorted = [...dayEvents].sort(function (a, b) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    for (const event of sorted) {
      const li = document.createElement("li");
      li.className = "logs-entry";
      const when = new Date(event.createdAt);
      const time = document.createElement("span");
      time.className = "logs-entry-time";
      time.textContent = formatPacificTime(when);
      li.append(time);

      if (event.kind === KIND_NOTE) {
        li.append(document.createTextNode(" · "));
        const note = document.createElement("span");
        note.className = "logs-entry-note";
        note.textContent = event.text ?? "";
        li.append(note);
      } else {
        const amount = document.createElement("span");
        amount.className = "logs-entry-amount";
        amount.textContent =
          event.kind === KIND_TREAT ? "treat" : formatQuarters(event.quarters);
        li.append(document.createTextNode(" · "), amount);
      }
      list.appendChild(li);
    }

    section.append(heading, list);
    elList.appendChild(section);
  }

  if (!any) {
    const empty = document.createElement("p");
    empty.className = "logs-empty";
    empty.textContent = `No activity in the last ${loadedDays} days (Pacific).`;
    elList.appendChild(empty);
  }

  appendLoadMore();
}

async function renderLogs() {
  elList.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "logs-empty";
  loading.textContent = "Loading…";
  elList.appendChild(loading);

  try {
    const events = await loadRecentLogs(loadedDays);
    renderDays(groupEventsByPacificDay(events));
  } catch (err) {
    console.error("Failed to load logs:", err);
    elList.replaceChildren();
    const errEl = document.createElement("p");
    errEl.className = "logs-empty logs-error";
    errEl.textContent = "Could not load logs.";
    elList.appendChild(errEl);
  }
}

function setOpen(next) {
  isOpen = next;
  elPanel.classList.toggle("is-open", isOpen);
  elBackdrop.classList.toggle("is-open", isOpen);
  elBackdrop.hidden = !isOpen;
  elPanel.hidden = false;
  btnOpen.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("logs-panel-open", isOpen);

  if (isOpen) {
    loadedDays = INITIAL_HISTORY_DAYS;
    renderLogs();
    btnClose.focus();
  } else {
    btnOpen.focus();
  }
}

btnOpen.addEventListener("click", function () {
  setOpen(true);
});

btnClose.addEventListener("click", function () {
  setOpen(false);
});

elBackdrop.addEventListener("click", function () {
  setOpen(false);
});

document.addEventListener("keydown", function (e) {
  if (!isOpen) return;
  if (e.key === "Escape") {
    e.preventDefault();
    setOpen(false);
  }
});

export function refreshLogsPanelIfOpen() {
  if (isOpen) renderLogs();
}