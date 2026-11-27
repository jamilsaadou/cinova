// CINOVA — Données de DÉMONSTRATION (idempotent).
//
// Crée des jurés, des candidats, des équipes réparties sur les défis actifs
// (statuts variés), leurs membres, et des évaluations jury notées — pour une
// démo complète : candidatures, notation, délibération (dont un cas éliminatoire
// et un veto producteur) et page de résultats.
//
// Usage :
//   node --env-file-if-exists=.env prisma/seed-demo.mjs          # (ré)injecte les données de démo
//   node --env-file-if-exists=.env prisma/seed-demo.mjs clean     # supprime UNIQUEMENT les données de démo
//
// Toutes les données de démo sont rattachées à des comptes @demo.cinova.test
// et peuvent être retirées à tout moment avec « clean ».

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_DOMAIN = "demo.cinova.test";
const DEMO_PASSWORD = "Cinova2026!"; // mot de passe commun aux comptes de démo
const REGIONS = ["AGADEZ", "DIFFA", "DOSSO", "MARADI", "NIAMEY", "TAHOUA", "TILLABERI", "ZINDER"];

const JURY = [
  { name: "Aïssa Hamidou", college: "TECHNICAL" },
  { name: "Moustapha Issa", college: "TECHNICAL" },
  { name: "Rakia Souley", college: "TECHNICAL" },
  { name: "Fatima Abdou", college: "PRODUCERS" },
  { name: "Ibrahim Garba", college: "PRODUCERS" },
];

// Modèles d'équipes par défi (statuts variés). Les statuts évalués
// (PRESELECTED, FINALIST, WINNER) reçoivent des notes du jury.
const TEAM_PLAN = [
  { suffix: "Alpha", status: "WINNER" },
  { suffix: "Bêta", status: "FINALIST" },
  { suffix: "Gamma", status: "PRESELECTED" },
  { suffix: "Delta", status: "SUBMITTED" },
  { suffix: "Epsilon", status: "SUBMITTED" },
  { suffix: "Zêta", status: "DRAFT" },
];
const PRIZE_CODES = ["FRUGALITY", "GENDER", "YOUTH", "LANGUAGES", "AGRITECH"];
const TRACKS = ["CREATION", "ADAPTATION"];

function randint(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Valeur de note selon le statut et le critère (bornée à maxScore).
function scoreValue(status, maxScore) {
  let v;
  if (status === "WINNER") v = randint(maxScore - 1, maxScore);
  else if (status === "FINALIST") v = randint(maxScore - 2, maxScore);
  else v = randint(Math.max(1, maxScore - 2), maxScore - 1); // PRESELECTED
  return Math.min(maxScore, Math.max(1, v));
}

async function removeDemo() {
  const demoUsers = await prisma.user.findMany({
    where: { email: { endsWith: `@${DEMO_DOMAIN}` } },
    select: { id: true },
  });
  const ids = demoUsers.map((u) => u.id);
  if (ids.length === 0) return 0;
  // Les équipes d'abord (leaderId n'a pas de cascade) ; le reste cascade.
  await prisma.team.deleteMany({ where: { leaderId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
}

async function main() {
  const mode = process.argv[2];

  if (mode === "clean") {
    const n = await removeDemo();
    console.log(`Données de démo supprimées (${n} comptes et leurs équipes).`);
    return;
  }

  const edition = await prisma.edition.findFirst({
    where: { isActive: true },
    orderBy: { year: "desc" },
    include: { challenges: { where: { isActive: true }, orderBy: { order: "asc" } } },
  });
  if (!edition) throw new Error("Aucune édition active. Lancez d'abord `npm run db:seed`.");
  if (edition.challenges.length === 0) throw new Error("Aucun défi actif. Lancez d'abord `npm run db:seed`.");

  const criteria = await prisma.criterion.findMany({
    where: { isActive: true },
    select: { id: true, code: true, maxScore: true, isEliminatory: true },
  });
  if (criteria.length === 0) throw new Error("Aucun critère actif. Lancez d'abord `npm run db:seed`.");

  // Repartir d'un état propre pour l'idempotence.
  const removed = await removeDemo();
  if (removed) console.log(`Nettoyage préalable : ${removed} comptes de démo retirés.`);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1) Jury
  const juryUsers = [];
  for (let i = 0; i < JURY.length; i++) {
    const j = JURY[i];
    const u = await prisma.user.create({
      data: {
        name: j.name,
        email: `jury${i + 1}@${DEMO_DOMAIN}`,
        passwordHash: hash,
        role: "JURY",
        juryCollege: j.college,
        isActive: true,
        emailVerified: new Date(),
        region: REGIONS[i % REGIONS.length],
      },
    });
    juryUsers.push({ ...u, college: j.college });
  }
  console.log(`Jury créé : ${juryUsers.length} membres.`);

  // 2) Équipes + membres + évaluations
  let leaderSeq = 0;
  let teamSeq = 0;
  let winnerPrizeSeq = 0;
  let evalCount = 0;
  let firstPreselectedEliminated = false;
  let firstFinalistVetoed = false;

  const regionCycle = () => REGIONS[teamSeq % REGIONS.length];

  for (let ci = 0; ci < edition.challenges.length; ci++) {
    const challenge = edition.challenges[ci];

    for (const plan of TEAM_PLAN) {
      teamSeq++;
      leaderSeq++;
      const region = regionCycle();
      const track = TRACKS[teamSeq % TRACKS.length];

      // Chef d'équipe (compte candidat)
      const leader = await prisma.user.create({
        data: {
          name: `Chef Équipe ${teamSeq}`,
          email: `candidat${leaderSeq}@${DEMO_DOMAIN}`,
          passwordHash: hash,
          role: "CANDIDATE",
          isActive: true,
          emailVerified: new Date(),
          gender: teamSeq % 2 === 0 ? "FEMALE" : "MALE",
          region,
          organization: `Structure ${teamSeq}`,
        },
      });

      const isEvaluated = ["PRESELECTED", "FINALIST", "WINNER"].includes(plan.status);
      const isSubmittedState = plan.status !== "DRAFT";

      // Prix spéciaux pour les lauréates
      let specialPrizes = null;
      if (plan.status === "WINNER") {
        const a = PRIZE_CODES[winnerPrizeSeq % PRIZE_CODES.length];
        const b = PRIZE_CODES[(winnerPrizeSeq + 2) % PRIZE_CODES.length];
        specialPrizes = `${a},${b}`;
        winnerPrizeSeq++;
      }

      const team = await prisma.team.create({
        data: {
          name: `Équipe ${challenge.code} ${plan.suffix}`,
          description: `Projet de démonstration pour le défi « ${challenge.title} ».`,
          problem: `Problème adressé par l'équipe ${teamSeq} sur le terrain.`,
          solution: `Solution ${track === "CREATION" ? "conçue" : "adaptée"} par l'équipe ${teamSeq}.`,
          beneficiaries: "producteurs,cooperatives,jeunes",
          motivation: "Contribuer au dernier kilomètre de l'innovation agropastorale.",
          heardAbout: "Réseau RECA",
          track,
          status: plan.status,
          region,
          needsDeveloper: teamSeq % 3 === 0,
          acceptedRules: isSubmittedState,
          leaderId: leader.id,
          editionId: edition.id,
          challengeId: challenge.id,
          specialPrizes,
          submittedAt: isSubmittedState ? new Date() : null,
          reviewedAt: isEvaluated ? new Date() : null,
          reviewNote: isEvaluated ? "Dossier retenu par le comité technique." : null,
          members: {
            create: [
              { fullName: leader.name, role: "LEAD", isLeader: true, gender: leader.gender, region },
              { fullName: `Membre ${teamSeq}-2`, role: "DEVELOPER", gender: "MALE", region },
              { fullName: `Membre ${teamSeq}-3`, role: "AGRONOMIST", gender: "FEMALE", region },
            ],
          },
        },
      });

      if (!isEvaluated) continue;

      // Sous-ensemble de jurés : complet pour FINALIST/WINNER, partiel pour PRESELECTED.
      const subset = plan.status === "PRESELECTED" ? juryUsers.slice(0, 3) : juryUsers;

      // Cas spéciaux de démo
      const makeEliminated = plan.status === "PRESELECTED" && !firstPreselectedEliminated;
      if (makeEliminated) firstPreselectedEliminated = true;
      const makeVetoed = plan.status === "FINALIST" && !firstFinalistVetoed;
      if (makeVetoed) firstFinalistVetoed = true;

      for (let k = 0; k < subset.length; k++) {
        const juror = subset[k];
        const isProducer = juror.college === "PRODUCERS";
        // Veto d'utilisabilité : un producteur juge l'équipe « non utilisable ».
        const usable = makeVetoed && isProducer && k === subset.length - 1 ? false : true;

        await prisma.evaluation.create({
          data: {
            teamId: team.id,
            juryId: juror.id,
            submitted: true,
            usable,
            comment: usable ? "Évaluation de démonstration." : "Utilisabilité insuffisante pour les producteurs (veto).",
            scores: {
              create: criteria.map((c) => {
                let value = scoreValue(plan.status, c.maxScore);
                // Cas éliminatoire : note nulle sur le critère éliminatoire.
                if (makeEliminated && c.isEliminatory) value = 0;
                return { criterionId: c.id, value };
              }),
            },
          },
        });
        evalCount++;
      }
    }
  }

  const teamsTotal = await prisma.team.count({ where: { leader: { email: { endsWith: `@${DEMO_DOMAIN}` } } } });
  console.log(`Équipes de démo créées : ${teamsTotal}`);
  console.log(`Évaluations jury créées : ${evalCount}`);
  console.log("");
  console.log("Comptes de démo (mot de passe commun) :");
  console.log(`  Mot de passe : ${DEMO_PASSWORD}`);
  console.log(`  Jury     : jury1@${DEMO_DOMAIN} … jury${JURY.length}@${DEMO_DOMAIN}`);
  console.log(`  Candidats: candidat1@${DEMO_DOMAIN} …`);
  console.log("");
  console.log("Cas de démo inclus : 1 équipe éliminée (note éliminatoire nulle), 1 équipe avec veto producteur.");
  console.log("Pour retirer ces données : node --env-file-if-exists=.env prisma/seed-demo.mjs clean");
}

main()
  .catch((e) => {
    console.error("Échec du seed de démo :", e?.message ?? e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
