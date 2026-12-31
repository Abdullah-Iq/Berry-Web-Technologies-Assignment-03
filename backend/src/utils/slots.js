// Pure scheduling maths. All tutor availability is expressed in Pakistan time,
// which is UTC+5 all year (no daylight saving), so a fixed offset is safe.
export const UNIT_MS = 30 * 60 * 1000;
const PK_OFFSET_MS = 5 * 60 * 60 * 1000;

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Every 30-minute unit a lesson occupies. Two lessons clash only if they share a unit. */
export function unitsFor(startMs, durationMinutes) {
  const first = Math.floor(startMs / UNIT_MS);
  const count = Math.ceil((durationMinutes * 60 * 1000) / UNIT_MS);
  return Array.from({ length: count }, (_, i) => first + i);
}

/** Start times (ms) that fit inside the tutor's weekly availability on a YYYY-MM-DD date. */
export function candidateStarts(availability, date, durationMinutes) {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(midnight)) return [];
  const day = new Date(midnight).getUTCDay();
  const starts = new Set();
  for (const window of availability.filter((w) => w.day === day)) {
    for (let m = toMinutes(window.from); m + durationMinutes <= toMinutes(window.to); m += 30) {
      starts.add(midnight + m * 60 * 1000 - PK_OFFSET_MS);
    }
  }
  return [...starts].sort((a, b) => a - b);
}

export const pkDate = (ms) => new Date(ms + PK_OFFSET_MS).toISOString().slice(0, 10);

export const formatPk = (date) =>
  new Intl.DateTimeFormat("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" }).format(date);

/** Hourly price scaled to the lesson length, in whole rupees. */
export const lessonPrice = (hourly, durationMinutes) => Math.round((hourly * durationMinutes) / 60);
