function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function todayInTz(tz = "Asia/Shanghai"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;

  if (!year || !month || !day) {
    const fallback = new Date();
    return `${fallback.getFullYear()}-${pad(fallback.getMonth() + 1)}-${pad(fallback.getDate())}`;
  }

  return `${year}-${month}-${day}`;
}

export function parseRelativeDate(input: string, tz = "Asia/Shanghai"): string {
  const base = new Date(`${todayInTz(tz)}T00:00:00+08:00`);

  if (input.includes("后天")) {
    base.setDate(base.getDate() + 2);
  } else if (input.includes("明天")) {
    base.setDate(base.getDate() + 1);
  } else if (input.includes("昨天")) {
    base.setDate(base.getDate() - 1);
  }

  return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`;
}
