const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

/** Show currency as whole rupees throughout the admin. */
export function formatMoney(amount: number): string {
  return rupees.format(Number(amount) || 0);
}

export function formatAge(days: number): string {
  const age = Math.max(0, Math.floor(days));
  if (age < 30) return `${age} day${age === 1 ? "" : "s"}`;
  const months = Math.floor(age / 30);
  return `${months} month${months === 1 ? "" : "s"}`;
}

export function formatDate(date: string | Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

/** Clock time in India, e.g. "5:24 pm". Built by hand so server and browser give the same text. */
export function formatTime(at: string | Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).formatToParts(new Date(at));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("hour")}:${part("minute")} ${part("dayPeriod").toLowerCase()}`;
}

/**
 * When an entry was saved: just the time when that was on the entry's own date, else the day too, so a payment
 * written down two days later does not look as if it came in at that hour. Empty without a saved time.
 */
export function savedTime(date: string, createdAt?: string | null): string {
  const at = createdAt ? new Date(createdAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
  return day === date.slice(0, 10) ? formatTime(at) : `Added ${formatDate(day)}, ${formatTime(at)}`;
}

/** Good Morning / Afternoon / Evening - based on the current hour in India. */
export function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date())
  );
  if (hour < 12) return "Good Morning!";
  if (hour < 17) return "Good Afternoon!";
  return "Good Evening!";
}

/** "vikas@ashwincreations.com" -> "Vikas" - for a compact "added by" tag. */
export function shortName(email: string): string {
  const local = email.split("@")[0] ?? email;
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}
