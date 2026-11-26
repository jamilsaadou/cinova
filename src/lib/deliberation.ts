import { prisma } from "@/lib/prisma";

export type DeliberationTeam = {
  id: string;
  name: string;
  status: string;
  region: string | null;
  challengeCode: string | null;
  avg: number | null;
  count: number; // évaluations soumises
  expected: number; // évaluations attendues (affectées ou tous les jurés)
  quorumReached: boolean;
  vetoed: boolean;
  eliminated: boolean;
  proposedWinner: boolean;
};

export type DeliberationGroup = {
  challengeId: string | null;
  challengeCode: string | null;
  teams: DeliberationTeam[];
};

// Résultats PUBLICS (page /resultats) : disponibles seulement après publication.
// Ne divulgue aucun score — uniquement les lauréates et finalistes par défi.
export async function getPublishedResults() {
  const edition = await prisma.edition.findFirst({
    where: { isActive: true },
    orderBy: { year: "desc" },
    select: { id: true, name: true, year: true, resultsPublishedAt: true },
  });
  if (!edition?.resultsPublishedAt) {
    return { published: false as const, edition: edition ?? null };
  }

  const teams = await prisma.team.findMany({
    where: { status: { in: ["WINNER", "FINALIST"] }, editionId: edition.id },
    select: {
      id: true,
      name: true,
      region: true,
      status: true,
      specialPrizes: true,
      challenge: { select: { code: true, title: true, order: true } },
    },
    orderBy: { name: "asc" },
  });

  const groups = new Map<
    string,
    { code: string | null; order: number; winners: typeof teams; finalists: typeof teams }
  >();
  for (const tm of teams) {
    const key = tm.challenge?.code ?? "none";
    if (!groups.has(key)) {
      groups.set(key, { code: tm.challenge?.code ?? null, order: tm.challenge?.order ?? 999, winners: [], finalists: [] });
    }
    const g = groups.get(key)!;
    if (tm.status === "WINNER") g.winners.push(tm);
    else g.finalists.push(tm);
  }

  return {
    published: true as const,
    edition,
    groups: [...groups.values()].sort((a, b) => a.order - b.order),
  };
}

// Classement final par défi (un seul tour) : lauréat proposé = meilleur score non-veto
// ayant reçu au moins une évaluation. Sert de base à la publication des résultats.
export async function getDeliberation() {
  const [edition, criteria, teams, juryCount] = await Promise.all([
    prisma.edition.findFirst({
      orderBy: [{ isActive: "desc" }, { year: "desc" }],
      select: { id: true, name: true, resultsPublishedAt: true },
    }),
    prisma.criterion.findMany({ where: { isActive: true }, select: { id: true, weight: true, maxScore: true, isEliminatory: true } }),
    prisma.team.findMany({
      where: { status: { in: ["FINALIST", "PRESELECTED", "WINNER"] } },
      select: {
        id: true,
        name: true,
        status: true,
        region: true,
        challengeId: true,
        challenge: { select: { code: true } },
        assignments: { select: { juryId: true } },
        evaluations: {
          where: { submitted: true },
          select: { usable: true, scores: { select: { criterionId: true, value: true } } },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.user.count({ where: { role: "JURY" } }),
  ]);

  const critById = new Map(criteria.map((c) => [c.id, c]));
  const eliminatoryIds = new Set(criteria.filter((c) => c.isEliminatory).map((c) => c.id));

  const computed: DeliberationTeam[] = teams.map((tm) => {
    const evals = tm.evaluations;
    let avg: number | null = null;
    if (evals.length > 0) {
      let sum = 0;
      for (const ev of evals) {
        let s = 0;
        for (const sc of ev.scores) {
          const crit = critById.get(sc.criterionId);
          if (crit && crit.maxScore > 0) s += (sc.value / crit.maxScore) * crit.weight;
        }
        sum += s;
      }
      avg = Math.round(sum / evals.length);
    }
    const expected = tm.assignments.length > 0 ? tm.assignments.length : juryCount;
    return {
      id: tm.id,
      name: tm.name,
      status: tm.status,
      region: tm.region,
      challengeCode: tm.challenge?.code ?? null,
      challengeId: tm.challengeId,
      avg,
      count: evals.length,
      expected,
      quorumReached: expected > 0 && evals.length >= expected,
      vetoed: evals.some((e) => e.usable === false),
      eliminated: evals.some((ev) => ev.scores.some((s) => eliminatoryIds.has(s.criterionId) && s.value === 0)),
      proposedWinner: false,
    } as DeliberationTeam & { challengeId: string | null };
  });

  // Regroupement par défi.
  const groups = new Map<string, DeliberationGroup>();
  for (const tm of computed as (DeliberationTeam & { challengeId: string | null })[]) {
    const key = tm.challengeId ?? "none";
    if (!groups.has(key)) {
      groups.set(key, { challengeId: tm.challengeId, challengeCode: tm.challengeCode, teams: [] });
    }
    groups.get(key)!.teams.push(tm);
  }

  // Tri intra-défi : écartés/veto en bas, puis score décroissant ; lauréat proposé = premier éligible.
  for (const g of groups.values()) {
    g.teams.sort((a, b) => {
      const aOut = a.vetoed || a.eliminated;
      const bOut = b.vetoed || b.eliminated;
      if (aOut !== bOut) return aOut ? 1 : -1;
      return (b.avg ?? -1) - (a.avg ?? -1);
    });
    const candidate = g.teams.find((tm) => !tm.vetoed && !tm.eliminated && tm.count > 0 && tm.avg !== null);
    if (candidate) candidate.proposedWinner = true;
  }

  return {
    edition,
    juryCount,
    published: Boolean(edition?.resultsPublishedAt),
    groups: [...groups.values()],
  };
}
