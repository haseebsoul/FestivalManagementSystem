export function unwrap(payload) {
  return payload?.data ?? payload;
}

export function formatDate(value) {
  if (!value) return "Not configured";

  const localPakistanDateTime =
    typeof value === "string" &&
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);

  const dateOnly =
    typeof value === "string" &&
    /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (localPakistanDateTime) {
    const [, year, month, day, hour, minute, second = "0"] = localPakistanDateTime;
    const date = new Date(Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    ));

    return date.toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC"
    });
  }

  if (dateOnly) {
    const [, year, month, day] = dateOnly;
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
      .toLocaleDateString("en-PK", {
        dateStyle: "medium",
        timeZone: "UTC"
      });
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not configured";

  return date.toLocaleString("en-PK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi"
  });
}

export function formatPakistanDate(value) {
  if (!value) return "Not configured";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not configured";

  return date.toLocaleDateString("en-PK", {
    dateStyle: "medium",
    timeZone: "Asia/Karachi"
  });
}

export function destination(role) {
  return {
    participant: "/participant/dashboard",
    organizer: "/organizer/dashboard",
    admin: "/admin/dashboard",
    judge: "/judge"
  }[role] || "/";
}
