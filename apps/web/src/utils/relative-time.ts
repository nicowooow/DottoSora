const formatter = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** Fecha relativa: "hace 2 horas", "ayer", "hace 3 semanas"... */
export function relativeTime(time: number) {
  const minutes = Math.round((time - Date.now()) / 60_000); // negativo = pasado
  if (Math.abs(minutes) < 1) return "ahora mismo";
  if (Math.abs(minutes) < 60) return formatter.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(hours, "hour");
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return formatter.format(days, "day");
  if (Math.abs(days) < 30) return formatter.format(Math.round(days / 7), "week");
  if (Math.abs(days) < 365) return formatter.format(Math.round(days / 30), "month");
  return formatter.format(Math.round(days / 365), "year");
}
