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
