import { dateKey } from "@/lib/daily";
import { computeScore, validateRun, type RunMode } from "@/lib/run";
import { addEntry, boardKey, topEntries } from "@/lib/storage";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawMode = params.get("mode");
  const mode: RunMode = rawMode === "standard" ? "standard" : rawMode === "endless" ? "endless" : "daily";
  const date = params.get("date") ?? dateKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: "invalid date" }, { status: 400 });
  try {
    return Response.json({ entries: await topEntries(boardKey(mode, date), 20) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "leaderboard unavailable" }, { status: 503 });
  }
}

const rateHits = new Map<string, number[]>();

function isRateLimited(ip: string, now: number): boolean {
  const windowMs = 60_000;
  const list = (rateHits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= 12) {
    rateHits.set(ip, list);
    return true;
  }
  list.push(now);
  rateHits.set(ip, list);
  return false;
}

export async function POST(request: Request) {
  const now = Date.now();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (isRateLimited(ip, now)) {
    return Response.json({ error: "rate limit exceeded, try again shortly" }, { status: 429 });
  }
  const body = await request.json().catch(() => null);
  // Allow yesterday too, so a run that crosses UTC midnight can still be submitted.
  const run = validateRun(body, [dateKey(new Date(now)), dateKey(new Date(now - 86_400_000))]);
  if (typeof run === "string") return Response.json({ error: run }, { status: 400 });
  const entry = { ...run, score: computeScore(run), at: now };
  try {
    await addEntry(boardKey(run.mode, run.date), entry);
    return Response.json({ entry });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "leaderboard unavailable" }, { status: 503 });
  }
}
