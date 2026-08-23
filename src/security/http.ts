const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_TRACKED_BUCKETS = 5_000;

function pruneExpiredAttempts(now: number) {
  if (attempts.size < MAX_TRACKED_BUCKETS) return;
  for (const [key, value] of attempts) {
    if (value.resetAt <= now) attempts.delete(key);
  }
  if (attempts.size < MAX_TRACKED_BUCKETS) return;
  const oldest = [...attempts.entries()]
    .sort(([, left], [, right]) => left.resetAt - right.resetAt)
    .slice(0, Math.ceil(MAX_TRACKED_BUCKETS / 10));
  for (const [key] of oldest) attempts.delete(key);
}

export function hasValidOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const configured = process.env.APP_ORIGIN;
  if (!origin) return false;
  if (configured) return origin === new URL(configured).origin;
  return origin === new URL(request.url).origin;
}

export function rateLimit(request: Request, bucket: string, max = 8, windowMs = 60_000) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const key = `${bucket}:${forwarded ?? "local"}`;
  const now = Date.now();
  pruneExpiredAttempts(now);
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) { attempts.set(key, { count: 1, resetAt: now + windowMs }); return { allowed: true, retryAfter: 0 }; }
  current.count += 1;
  if (current.count > max) return { allowed: false, retryAfter: Math.ceil((current.resetAt - now) / 1000) };
  return { allowed: true, retryAfter: 0 };
}
