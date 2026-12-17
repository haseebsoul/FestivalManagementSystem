const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATETIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function validParts(year, month, day) {
  if (year < 2000 || year > 2100) return false;

  const check = new Date(Date.UTC(year, month - 1, day));

  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function parsePakistanDate(value) {
  const match = DATE_PATTERN.exec(String(value || ""));

  if (!match) {
    const error = new Error("Date must use YYYY-MM-DD format.");
    error.statusCode = 422;
    throw error;
  }

  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);

  if (!validParts(year, month, day)) {
    const error = new Error("Invalid festival date.");
    error.statusCode = 422;
    throw error;
  }

  // Pakistan midnight is 19:00 UTC on the previous calendar day.
  return new Date(Date.UTC(year, month - 1, day, -5, 0, 0, 0));
}

export function parsePakistanDateTime(value) {
  const match = DATETIME_PATTERN.exec(String(value || ""));

  if (!match) {
    const error = new Error(
      "Date and time must use YYYY-MM-DDTHH:mm format."
    );
    error.statusCode = 422;
    throw error;
  }

  const [, y, m, d, h, min] = match;

  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(min);

  if (
    !validParts(year, month, day) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    const error = new Error("Invalid Pakistan-local date or time.");
    error.statusCode = 422;
    throw error;
  }

  // Pakistan is UTC+05:00.
  return new Date(
    Date.UTC(year, month - 1, day, hour - 5, minute, 0, 0)
  );
}

export function formatPakistanDateTime(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(date);
}