export const PACIFIC_TZ = "America/Los_Angeles";
export const FEEDING_DAY_START_HOUR = 4;

function pacificParts(date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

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

/** Feeding day rolls at 4:00 AM Pacific, not midnight. */
export function pacificFeedingDayYmd(date = new Date()) {
  const ymd = pacificYmd(date);
  const { hour } = pacificParts(date);
  if (hour < FEEDING_DAY_START_HOUR) {
    return addDaysToYmd(ymd, -1);
  }
  return ymd;
}

/** UTC instant for a wall-clock time in Pacific on a calendar date. */
export function pacificWallClockUtc(ymd, hour, minute = 0, second = 0) {
  const [y, m, d] = ymd.split("-").map(Number);
  let lo = Date.UTC(y, m - 1, d - 1, 7, 0, 0);
  let hi = Date.UTC(y, m - 1, d + 1, 19, 0, 0);

  function cmp(t) {
    const p = pacificParts(new Date(t));
    const py = `${p.year}-${p.month}-${p.day}`;
    if (py !== ymd) return py < ymd ? -1 : 1;
    if (p.hour !== hour) return p.hour < hour ? -1 : 1;
    if (p.minute !== minute) return p.minute < minute ? -1 : 1;
    if (p.second !== second) return p.second < second ? -1 : 1;
    return 0;
  }

  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (cmp(mid) < 0) lo = mid + 1;
    else hi = mid;
  }
  return new Date(lo);
}

export function pacificDayBounds(date = new Date()) {
  const ymd = pacificFeedingDayYmd(date);
  return {
    start: pacificWallClockUtc(ymd, FEEDING_DAY_START_HOUR),
    end: pacificWallClockUtc(addDaysToYmd(ymd, 1), FEEDING_DAY_START_HOUR),
    ymd,
  };
}

export function lastNDaysPacificBounds(nDays) {
  const ymd = pacificFeedingDayYmd(new Date());
  const startYmd = addDaysToYmd(ymd, -(nDays - 1));
  return {
    start: pacificWallClockUtc(startYmd, FEEDING_DAY_START_HOUR),
    end: pacificWallClockUtc(addDaysToYmd(ymd, 1), FEEDING_DAY_START_HOUR),
    startYmd,
    endYmd: ymd,
  };
}

export function pacificMinuteKey(date = new Date()) {
  const p = pacificParts(date);
  const ymd = pacificFeedingDayYmd(date);
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  return `${ymd}T${hh}:${mm}`;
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

export function formatPacificDayHeading(feedingDayYmd) {
  const today = pacificFeedingDayYmd(new Date());
  const yesterday = addDaysToYmd(today, -1);
  if (feedingDayYmd === today) return "Today";
  if (feedingDayYmd === yesterday) return "Yesterday";
  const [y, m, d] = feedingDayYmd.split("-").map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d, 20, 0, 0));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(anchor);
}