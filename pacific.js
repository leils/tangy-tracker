export const PACIFIC_TZ = "America/Los_Angeles";

export function pacificYmd(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PACIFIC_TZ }).format(date);
}

export function addDaysToYmd(ymd, delta) {
  const [y, m, d] = ymd.split("-").map(Number);
  const t = new Date(y, m - 1, d + delta);
  const yy = t.getFullYear();
  const mm = String(t.getMonth() + 1).padStart(2, "0");
  const dd = String(t.getDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Start of a Pacific calendar day (instant in UTC). */
export function pacificMidnightUtc(ymd) {
  const [y, m, d] = ymd.split("-").map(Number);
  let lo = Date.UTC(y, m - 1, d - 1, 7, 0, 0);
  let hi = Date.UTC(y, m - 1, d, 19, 0, 0);
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (pacificYmd(new Date(mid)) < ymd) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo);
}

export function pacificDayBounds(date = new Date()) {
  const today = pacificYmd(date);
  return {
    start: pacificMidnightUtc(today),
    end: pacificMidnightUtc(addDaysToYmd(today, 1)),
    ymd: today,
  };
}

export function lastNDaysPacificBounds(nDays) {
  const today = pacificYmd(new Date());
  const startYmd = addDaysToYmd(today, -(nDays - 1));
  return {
    start: pacificMidnightUtc(startYmd),
    end: pacificMidnightUtc(addDaysToYmd(today, 1)),
    startYmd,
    endYmd: today,
  };
}

export function formatPacificTime(date) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).format(date);
}

export function formatPacificDayHeading(ymd) {
  const today = pacificYmd(new Date());
  const yesterday = addDaysToYmd(today, -1);
  if (ymd === today) return "Today";
  if (ymd === yesterday) return "Yesterday";
  const [y, m, d] = ymd.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d, 20, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(anchor);
}