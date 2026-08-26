// Shared campaign helpers.
//
// getDaysLeft used to be copy-pasted into five pages with three subtly different
// fallback chains, so the same campaign could show a different countdown
// depending on which page you were looking at. This is the single definition.

/** Minimal shape these helpers need. Pages pass their own richer campaign rows. */
export interface CampaignTiming {
  deadline?: string | null;
  created_at?: string | null;
  days_left?: number | null;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Whole days remaining before a campaign closes, never negative.
 *
 * `deadline` is the authoritative column. `days_left` is a legacy integer kept
 * for rows created before `deadline` existed — it is a duration, not a date, so
 * it is only meaningful when measured from `created_at`.
 */
export function getDaysLeft(c: CampaignTiming | null | undefined): number {
  if (!c) return 0;

  if (c.deadline) {
    const diff = new Date(c.deadline).getTime() - Date.now();
    if (!Number.isNaN(diff)) return Math.max(0, Math.ceil(diff / MS_PER_DAY));
  }

  if (c.created_at) {
    const created = new Date(c.created_at).getTime();
    if (!Number.isNaN(created)) {
      const allowed = c.days_left ?? 30;
      const diff = created + allowed * MS_PER_DAY - Date.now();
      return Math.max(0, Math.ceil(diff / MS_PER_DAY));
    }
  }

  return Math.max(0, c.days_left ?? 0);
}

/** A campaign accepts contributions only while it is open and unexpired. */
export function isCampaignActive(
  c: (CampaignTiming & { status?: string | null }) | null | undefined
): boolean {
  if (!c) return false;
  if (c.status === "Closed" || c.status === "Completed") return false;
  return getDaysLeft(c) > 0;
}

/** Funding progress as a whole percentage, clamped to 0–100. */
export function getProgress(raised?: number | null, goal?: number | null): number {
  const g = Number(goal) || 0;
  if (g <= 0) return 0;
  const r = Number(raised) || 0;
  return Math.min(Math.round((r / g) * 100), 100);
}

/** Indian Rupee formatting, used across every money display. */
export function formatINR(value?: number | null, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits,
  }).format(Number(value) || 0);
}
