// Writes one row to the activity log. Used by the admin (through lib/activity.ts) and by the build scripts.
// Never throws: a log that can't be written must not stop the change itself.
import { db, t } from "./index";

export type ActivityEntry = {
  actorName: string;
  actorEmail?: string | null;
  area: string;
  action: string;
  entity?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
};

const MAX_TEXT = 20_000;
/** Keeps very long text (page bodies) to a readable size, so one row can't grow huge. */
function trim(v: unknown, depth = 0): unknown {
  if (typeof v === "string") return v.length > MAX_TEXT ? `${v.slice(0, MAX_TEXT)}… (${v.length - MAX_TEXT} more characters)` : v;
  if (depth > 6 || v == null || typeof v !== "object") return v;
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.slice(0, 200).map((x) => trim(x, depth + 1));
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([k]) => !/password|token|hash|secret/i.test(k)).map(([k, x]) => [k, trim(x, depth + 1)]));
}

export async function writeActivity(e: ActivityEntry) {
  try {
    await db().insert(t.activityLog).values({
      actorName: e.actorName.slice(0, 120) || "Unknown", actorEmail: e.actorEmail || null,
      area: e.area, action: e.action, entity: e.entity?.slice(0, 200) ?? null, summary: e.summary.slice(0, 500),
      before: e.before === undefined ? null : trim(e.before), after: e.after === undefined ? null : trim(e.after),
    });
  } catch (err) {
    console.error("[activity] not logged:", err instanceof Error ? err.message : err);
  }
}

/** For build scripts: logs a change as made by "system". */
export const logSystem = (e: Omit<ActivityEntry, "actorName" | "actorEmail">) => writeActivity({ ...e, actorName: "system" });
