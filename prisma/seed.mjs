// Amorce la base : administrateur optionnel, édition active et défis.
// Lancer : npm run db:seed   (Node charge .env via --env-file)
import { PrismaClient } from "@prisma/client";
import { seedAdmin } from "./seed-admin.mjs";

const prisma = new PrismaClient();

// Cinq défis retenus par le comité technique (note conceptuelle actualisée).
const CHALLENGES = [
  { code: "ALERT", title: "Alerte précoce", order: 1 },
  { code: "COOP", title: "Gestion des coopératives", order: 2 },
  { code: "SOIL", title: "Fertilité des sols", order: 3 },
  { code: "PASTORAL", title: "Pastoralisme", order: 4 },
  { code: "AGROECOLOGY", title: "Agroécologie", order: 5 },
];
// Défis soumis mais non retenus pour cette édition (désactivés).
const RETIRED_CHALLENGES = ["ADVISORY", "MARKET", "INPUTS", "WARRANTAGE", "RELIABILITY"];

// Grille d'évaluation (note conceptuelle) — le critère « fil rouge » est éliminatoire.
const CRITERIA = [
  { code: "FILROUGE", label: "Adéquation au fil rouge (éliminatoire)", weight: 0, maxScore: 5, order: 1, isEliminatory: true },
  { code: "PERTINENCE", label: "Pertinence au regard du défi", weight: 20, maxScore: 5, order: 2 },
  { code: "USABILITY", label: "Utilisabilité (collège des producteurs)", weight: 25, maxScore: 5, order: 3 },
  { code: "TECHQUALITY", label: "Qualité technique", weight: 20, maxScore: 5, order: 4 },
  { code: "DEPLOY", label: "Faisabilité du déploiement", weight: 20, maxScore: 5, order: 5 },
  { code: "GENDER", label: "Prise en compte du genre et de l'inclusion", weight: 15, maxScore: 5, order: 6 },
];

async function main() {
  if (process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD) {
    await seedAdmin(prisma);
  } else {
    console.log("Administrateur ignoré : définissez ADMIN_EMAIL et ADMIN_PASSWORD pour le créer.");
  }

  // Édition active (une seule à la fois)
  let edition = await prisma.edition.findFirst({ where: { year: 2026 } });
  if (!edition) {
    edition = await prisma.edition.create({
      data: {
        name: "CINOVA 2026",
        year: 2026,
        isActive: true,
        applicationsOpenAt: new Date(),
        applicationsCloseAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
    });
    console.log("Édition créée :", edition.name);
  } else {
    console.log("Édition déjà présente :", edition.name);
  }

  for (const c of CHALLENGES) {
    await prisma.challenge.upsert({
      where: { editionId_code: { editionId: edition.id, code: c.code } },
      update: { title: c.title, order: c.order, isActive: true },
      create: { editionId: edition.id, code: c.code, title: c.title, order: c.order },
    });
  }
  // Désactive les défis soumis mais non retenus (sans les supprimer).
  await prisma.challenge.updateMany({
    where: { editionId: edition.id, code: { in: RETIRED_CHALLENGES } },
    data: { isActive: false },
  });
  console.log(`${CHALLENGES.length} défis retenus en place.`);

  // Grille d'évaluation : upsert des critères de la note, désactivation des autres.
  for (const c of CRITERIA) {
    await prisma.criterion.upsert({
      where: { code: c.code },
      update: { label: c.label, weight: c.weight, maxScore: c.maxScore, order: c.order, isActive: true, isEliminatory: Boolean(c.isEliminatory) },
      create: { code: c.code, label: c.label, weight: c.weight, maxScore: c.maxScore, order: c.order, isActive: true, isEliminatory: Boolean(c.isEliminatory) },
    });
  }
  await prisma.criterion.updateMany({
    where: { code: { notIn: CRITERIA.map((c) => c.code) } },
    data: { isActive: false },
  });
  console.log(`${CRITERIA.length} critères en place.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
