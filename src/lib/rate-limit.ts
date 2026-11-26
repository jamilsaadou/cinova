// Limiteur de débit en mémoire (fenêtre glissante).
//
// Suffisant pour une instance unique (le cas du déploiement actuel) : l'état
// vit dans le process. En multi-instances/serverless, remplacer le Map par un
// store partagé (Redis, Upstash…) en gardant la même signature.

type Hit = number; // horodatage (ms)
const buckets = new Map<string, Hit[]>();

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

// Enregistre une tentative pour `key` et indique si elle est autorisée.
export function rateLimit(
  key: string,
  opts: { max: number; windowMs: number },
): RateLimitResult {
  const now = Date.now();
  const since = now - opts.windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > since);

  if (hits.length >= opts.max) {
    const retryAfterMs = Math.max(0, hits[0] + opts.windowMs - now);
    buckets.set(key, hits);
    return { allowed: false, remaining: 0, retryAfterMs };
  }

  hits.push(now);
  buckets.set(key, hits);
  return { allowed: true, remaining: opts.max - hits.length, retryAfterMs: 0 };
}

// Vérifie l'état d'une clé SANS enregistrer de tentative (lecture seule).
export function checkRateLimit(
  key: string,
  opts: { max: number; windowMs: number },
): RateLimitResult {
  const now = Date.now();
  const since = now - opts.windowMs;
  const hits = (buckets.get(key) ?? []).filter((t) => t > since);
  if (hits.length >= opts.max) {
    return { allowed: false, remaining: 0, retryAfterMs: Math.max(0, hits[0] + opts.windowMs - now) };
  }
  return { allowed: true, remaining: opts.max - hits.length, retryAfterMs: 0 };
}

// Réinitialise le compteur d'une clé (ex. après une connexion réussie).
export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

// Purge périodique des clés expirées pour éviter une croissance illimitée.
let lastSweep = 0;
export function sweepRateLimits(maxWindowMs = 60 * 60 * 1000): void {
  const now = Date.now();
  if (now - lastSweep < maxWindowMs) return;
  lastSweep = now;
  for (const [key, hits] of buckets) {
    const kept = hits.filter((t) => t > now - maxWindowMs);
    if (kept.length === 0) buckets.delete(key);
    else buckets.set(key, kept);
  }
}
