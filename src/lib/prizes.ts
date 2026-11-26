// Prix spéciaux (note conceptuelle) — transversaux aux défis, cumulables.
export const PRIZE_CODES = ["FRUGALITY", "GENDER", "YOUTH", "LANGUAGES", "AGRITECH"] as const;
export type PrizeCode = (typeof PRIZE_CODES)[number];

export function parsePrizes(value?: string | null): PrizeCode[] {
  if (!value) return [];
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is PrizeCode => (PRIZE_CODES as readonly string[]).includes(s));
}

export function serializePrizes(codes: string[]): string | null {
  const unique = [...new Set(codes.filter((c) => (PRIZE_CODES as readonly string[]).includes(c)))];
  return unique.length ? unique.join(",") : null;
}
