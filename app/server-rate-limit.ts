type RateLimitEntry = { count: number; windowStartedAt: number; blockedUntil: number };
type RateLimitRuntime = typeof globalThis & { __VIVACLIN_RATE_LIMITS__?: Map<string, RateLimitEntry> };

export type RateLimitPolicy = { maxAttempts: number; windowMs: number; blockMs: number };

const store = () => {
  const runtime = globalThis as RateLimitRuntime;
  runtime.__VIVACLIN_RATE_LIMITS__ ??= new Map();
  return runtime.__VIVACLIN_RATE_LIMITS__;
};

export function clientAddress(request: Request) {
  return request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "endereco-desconhecido";
}

export function consumeRateLimit(key: string, policy: RateLimitPolicy, now = Date.now()) {
  const entries = store();
  if (entries.size > 10_000) {
    for (const [entryKey, entry] of entries) {
      if (entry.blockedUntil <= now && now - entry.windowStartedAt > policy.windowMs) entries.delete(entryKey);
    }
  }
  const previous = entries.get(key);
  if (previous?.blockedUntil && previous.blockedUntil > now) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((previous.blockedUntil - now) / 1_000)) };
  }
  const entry = !previous || now - previous.windowStartedAt >= policy.windowMs
    ? { count: 0, windowStartedAt: now, blockedUntil: 0 }
    : previous;
  entry.count += 1;
  if (entry.count > policy.maxAttempts) entry.blockedUntil = now + policy.blockMs;
  entries.set(key, entry);
  return entry.blockedUntil > now
    ? { allowed: false, retryAfter: Math.max(1, Math.ceil(policy.blockMs / 1_000)) }
    : { allowed: true, retryAfter: 0 };
}

export function clearRateLimit(key: string) {
  store().delete(key);
}

export function rateLimitResponse(retryAfter: number) {
  return Response.json(
    { error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." },
    { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
  );
}
