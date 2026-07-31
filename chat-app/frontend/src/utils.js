export function initials(name = "") {
  return name.trim().slice(0, 2).toUpperCase();
}

export function formatTime(dateStr) {
  const d = new Date(dateStr.endsWith("Z") ? dateStr : dateStr + "Z");
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatDayLabel(dateStr) {
  const d = new Date(dateStr.endsWith("Z") ? dateStr : dateStr + "Z");
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  if (isToday) return "Today";
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

export function sameDay(a, b) {
  const da = new Date(a.endsWith("Z") ? a : a + "Z");
  const db = new Date(b.endsWith("Z") ? b : b + "Z");
  return da.toDateString() === db.toDateString();
}
