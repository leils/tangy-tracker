import { loadRecentLogs, groupEventsByPacificDay, sumQuarters, KIND_TREAT } from "./store.js";
import {
  formatPacificTime,
  formatPacificDayHeading,
  lastNDaysPacificBounds,
  addDaysToYmd,
} from "./pacific.js";

const HISTORY_DAYS = 3;

const elBackdrop = document.getElementById("logs-backdrop");
const elPanel = document.getElementById("logs-panel");
const elList = document.getElementById("logs-list");
const btnOpen = document.getElementById("btn-logs-open");
const btnClose = document.getElementById("btn-logs-close");

let isOpen = false;

function orderedDayKeys() {
  const { endYmd } = lastNDaysPacificBounds(HISTORY_DAYS);
  const keys = [];
  for (let i = 0; i < HISTORY_DAYS; i++) {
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

function renderDays(groups) {
  elList.replaceChildren();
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

    const total = document.createElement("span");
    total.className = "logs-day-total";
    total.textContent = formatCans(sumQuarters(dayEvents)/4);
    heading.append(total);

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
      const amount = document.createElement("span");
      amount.className = "logs-entry-amount";
      amount.textContent =
        event.kind === KIND_TREAT ? "treat" : formatQuarters(event.quarters);
      li.append(time, document.createTextNode(" · "), amount);
      list.appendChild(li);
    }

    section.append(heading, list);
    elList.appendChild(section);
  }

  if (!any) {
    const empty = document.createElement("p");
    empty.className = "logs-empty";
    empty.textContent = `No feeds logged in the last ${HISTORY_DAYS} days (Pacific).`;
    elList.appendChild(empty);
  }
}

async function renderLogs() {
  elList.replaceChildren();
  const loading = document.createElement("p");
  loading.className = "logs-empty";
  loading.textContent = "Loading…";
  elList.appendChild(loading);

  try {
    const events = await loadRecentLogs(HISTORY_DAYS);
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