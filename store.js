import { db } from "./firebase.js";
import {
  pacificDayBounds,
  lastNDaysPacificBounds,
  pacificFeedingDayYmd,
  pacificMinuteKey,
} from "./pacific.js";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const COLLECTION = "feedEvents";
const DAILY_MAX = 12;
const LOG_HISTORY_DAYS = 5;
const NOTE_MAX_LENGTH = 500;

export const KIND_FEED = "feed";
export const KIND_TREAT = "treat";
export const KIND_NOTE = "note";

function todayQuery() {
  const { start, end } = pacificDayBounds();
  return query(
    collection(db, COLLECTION),
    where("createdAt", ">=", Timestamp.fromDate(start)),
    where("createdAt", "<", Timestamp.fromDate(end)),
    orderBy("createdAt", "asc")
  );
}

function docToEvent(docSnap) {
  const data = docSnap.data();
  const createdAt = data.createdAt;
  const iso =
    createdAt && typeof createdAt.toDate === "function"
      ? createdAt.toDate().toISOString()
      : new Date().toISOString();
  let kind = KIND_FEED;
  if (data.kind === KIND_TREAT) kind = KIND_TREAT;
  else if (data.kind === KIND_NOTE) kind = KIND_NOTE;

  const event = {
    id: docSnap.id,
    kind,
    quarters: kind === KIND_FEED ? data.quarters : 0,
    createdAt: iso,
  };
  if (kind === KIND_NOTE) {
    event.text = typeof data.text === "string" ? data.text : "";
  }
  return event;
}

export function sumQuarters(events) {
  return events.reduce(function (n, e) {
    if (e.kind === KIND_TREAT || e.kind === KIND_NOTE) return n;
    return n + e.quarters;
  }, 0);
}

export async function loadTodayState() {
  const snapshot = await getDocs(todayQuery());
  const events = snapshot.docs.map(docToEvent);
  return { events, total: sumQuarters(events) };
}

export async function logOrMergeFeedEvent(quarters) {
  const batch = Math.floor(quarters);
  if (!Number.isFinite(batch) || batch < 1) {
    throw new Error("quarters must be a positive integer");
  }

  const state = await loadTodayState();
  if (state.total + batch > DAILY_MAX) {
    throw new Error("exceeds daily max");
  }

  let writeQuarters = batch;
  const minuteKey = pacificMinuteKey(new Date());
  const last = state.events[state.events.length - 1];
  if (
    last &&
    last.kind === KIND_FEED &&
    pacificMinuteKey(new Date(last.createdAt)) === minuteKey
  ) {
    writeQuarters = last.quarters + batch;
    if (writeQuarters > DAILY_MAX) {
      throw new Error("exceeds daily max");
    }
    await deleteDoc(doc(db, COLLECTION, last.id));
  }

  await addDoc(collection(db, COLLECTION), {
    kind: KIND_FEED,
    quarters: writeQuarters,
    createdAt: serverTimestamp(),
  });

  return loadTodayState();
}

export async function logTreatEvent() {
  await addDoc(collection(db, COLLECTION), {
    kind: KIND_TREAT,
    quarters: 0,
    createdAt: serverTimestamp(),
  });
  return loadTodayState();
}

export async function logNoteEvent(text) {
  const trimmed = String(text).trim();
  if (!trimmed) {
    throw new Error("note text is required");
  }
  if (trimmed.length > NOTE_MAX_LENGTH) {
    throw new Error("note exceeds max length");
  }
  await addDoc(collection(db, COLLECTION), {
    kind: KIND_NOTE,
    quarters: 0,
    text: trimmed,
    createdAt: serverTimestamp(),
  });
  return loadTodayState();
}

export async function undoLastEvent() {
  const { events } = await loadTodayState();
  if (events.length === 0) {
    return loadTodayState();
  }

  const last = events[events.length - 1];
  await deleteDoc(doc(db, COLLECTION, last.id));
  return loadTodayState();
}

export async function loadRecentLogs(days = LOG_HISTORY_DAYS) {
  const { start, end } = lastNDaysPacificBounds(days);
  const q = query(
    collection(db, COLLECTION),
    where("createdAt", ">=", Timestamp.fromDate(start)),
    where("createdAt", "<", Timestamp.fromDate(end)),
    orderBy("createdAt", "desc")
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(docToEvent);
}

export function groupEventsByPacificDay(events) {
  const groups = new Map();
  for (const event of events) {
    const when = new Date(event.createdAt);
    const ymd = pacificFeedingDayYmd(when);
    if (!groups.has(ymd)) groups.set(ymd, []);
    groups.get(ymd).push(event);
  }
  return groups;
}