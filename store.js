import { db } from "./firebase.js";
import { pacificDayBounds, lastNDaysPacificBounds, pacificYmd } from "./pacific.js";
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
  writeBatch,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const COLLECTION = "feedEvents";
const DAILY_MAX = 12;
const LOG_HISTORY_DAYS = 3;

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
  return {
    id: docSnap.id,
    quarters: data.quarters,
    createdAt: iso,
  };
}

export function sumQuarters(events) {
  return events.reduce(function (n, e) {
    return n + e.quarters;
  }, 0);
}

export async function loadTodayState() {
  const snapshot = await getDocs(todayQuery());
  const events = snapshot.docs.map(docToEvent);
  return { events, total: sumQuarters(events) };
}

export async function logFeedEvent(quarters) {
  const q = Math.floor(quarters);
  if (!Number.isFinite(q) || q < 1) {
    throw new Error("quarters must be a positive integer");
  }

  const { total } = await loadTodayState();
  if (total + q > DAILY_MAX) {
    throw new Error("exceeds daily max");
  }

  await addDoc(collection(db, COLLECTION), {
    quarters: q,
    createdAt: serverTimestamp(),
  });

  return loadTodayState();
}

export async function undoLastFeed() {
  const { events } = await loadTodayState();
  if (events.length === 0) {
    return loadTodayState();
  }

  const last = events[events.length - 1];
  await deleteDoc(doc(db, COLLECTION, last.id));
  return loadTodayState();
}

export async function clearTodayFeeds() {
  const snapshot = await getDocs(todayQuery());
  if (snapshot.empty) {
    return loadTodayState();
  }

  const batch = writeBatch(db);
  snapshot.docs.forEach(function (docSnap) {
    batch.delete(docSnap.ref);
  });
  await batch.commit();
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
    const ymd = pacificYmd(when);
    if (!groups.has(ymd)) groups.set(ymd, []);
    groups.get(ymd).push(event);
  }
  return groups;
}