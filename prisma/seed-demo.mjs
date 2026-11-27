// CINOVA — Données de DÉMONSTRATION (idempotent, contexte nigérien).
//
// Crée des jurés et des candidatures détaillées et crédibles, ancrées au Niger
// (noms locaux, régions, filières agropastorales réelles), avec leurs membres et
// des évaluations jury notées — pour une démo complète : candidatures, notation,
// délibération (dont un cas éliminatoire et un veto producteur) et résultats.
//
// Usage :
//   node --env-file-if-exists=.env prisma/seed-demo.mjs          # (ré)injecte les données de démo
//   node --env-file-if-exists=.env prisma/seed-demo.mjs clean     # supprime UNIQUEMENT les données de démo
//
// Tout est rattaché à des comptes @demo.cinova.test et retirable via « clean ».

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const prisma = new PrismaClient();
const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), "demo-assets");

const DEMO_DOMAIN = "demo.cinova.test";
const DEMO_PASSWORD = "Cinova2026!";

// Jury (noms et structures nigériens).
const JURY = [
  { name: "Dr Aïssa Hamidou", college: "TECHNICAL", org: "Université Dan Dicko Dankoulodo, Maradi", region: "MARADI" },
  { name: "Ing. Moustapha Issaka", college: "TECHNICAL", org: "INRAN — Institut National de la Recherche Agronomique", region: "NIAMEY" },
  { name: "Rakia Soumana", college: "TECHNICAL", org: "Incubateur CIPMEN, Niamey", region: "NIAMEY" },
  { name: "Elhadji Boubacar Garba", college: "PRODUCERS", org: "Fédération des coopératives maraîchères, Tahoua", region: "TAHOUA" },
  { name: "Hadjia Fatouma Alzouma", college: "PRODUCERS", org: "Union des productrices de niébé, Maradi", region: "MARADI" },
];

// Viviers de noms pour composer les membres d'équipe (haoussa, zarma, peul, kanuri).
const MALE = ["Ibrahim", "Mahamadou", "Abdoulaye", "Boubacar", "Moussa", "Harouna", "Amadou", "Souleymane", "Ousmane", "Idrissa", "Seyni", "Yacouba", "Oumarou", "Adamou", "Tahirou"];
const FEMALE = ["Hadiza", "Aïchatou", "Ramatou", "Zeinabou", "Balkissa", "Maimouna", "Halima", "Mariama", "Safia", "Roukaya", "Nana Aïcha", "Salamatou", "Djamila", "Oumou", "Zalika"];
const LAST = ["Issoufou", "Maïga", "Souley", "Abdou", "Hassane", "Garba", "Amadou", "Idé", "Sani", "Oumarou", "Chaïbou", "Alzouma", "Zakari", "Illiassou", "Tanko"];
const MEMBER_ROLES = ["DEVELOPER", "AGRONOMIST", "DESIGNER", "DATA", "BUSINESS"];

// Candidatures (rattachées aux défis par `code` ; statuts variés).
const PROJECTS = [
  // ───────── ALERTE PRÉCOCE ─────────
  {
    code: "ALERT", status: "WINNER", track: "CREATION", region: "MARADI", prizes: "AGRITECH,FRUGALITY",
    name: "SandaGuru — Alerte chenille légionnaire",
    leader: { gender: "MALE", name: "Souleymane Issoufou", org: "Collectif Agri-Tech Maradi" },
    problem: "Dans la région de Maradi, la chenille légionnaire d'automne (Spodoptera frugiperda) ravage chaque année les champs de mil et de sorgho. Les producteurs repèrent l'infestation trop tard, faute d'un système de signalement rapide, et peuvent perdre jusqu'à 40 % de leur récolte avant toute intervention.",
    solution: "SandaGuru combine une application mobile et un serveur vocal/SMS (USSD) qui permet au producteur de signaler une attaque en envoyant une photo ou un code, avec géolocalisation. Les signalements sont agrégés sur une carte ; dès qu'un foyer est confirmé, les villages et les agents de la Chambre Régionale d'Agriculture situés dans un rayon de 15 km reçoivent une alerte SMS avec les gestes recommandés (piégeage, biopesticide au neem).",
    beneficiaries: "producteurs,cooperatives,agents-cra",
    motivation: "Réduire les pertes de récolte au dernier kilomètre en mettant l'alerte entre les mains des producteurs eux-mêmes, même sans smartphone.",
    otherInfo: "Prototype testé avec trois coopératives de Guidan Roumdji durant la campagne 2025 ; 120 signalements collectés.",
  },
  {
    code: "ALERT", status: "FINALIST", track: "ADAPTATION", region: "TILLABERI",
    name: "Ruwa Alerte — Crues du fleuve Niger",
    leader: { gender: "FEMALE", name: "Hadiza Maïga", org: "Association Jeunes du Fleuve, Tillabéri" },
    problem: "Les villages riverains du fleuve Niger, autour de Tillabéri, sont régulièrement surpris par les crues en saison des pluies. L'information sur la montée des eaux circule mal et les familles n'ont pas le temps de mettre à l'abri le bétail, les stocks de vivres et les cultures de décrue.",
    solution: "Ruwa Alerte s'appuie sur des relevés de niveau d'eau faits par des observateurs locaux et sur les données hydrologiques publiques pour diffuser une alerte graduée (vigilance, alerte, évacuation) par SMS et radio communautaire aux villages en aval.",
    beneficiaries: "producteurs,eleveurs,communes",
    motivation: "Donner aux communautés riveraines les heures d'avance qui permettent de sauver le bétail et les récoltes.",
    otherInfo: "Adapté d'un dispositif pilote d'observateurs du fleuve ; vise 18 villages de la rive droite.",
  },
  {
    code: "ALERT", status: "PRESELECTED", track: "CREATION", region: "DOSSO",
    name: "Hankuri Météo — Conseil pluie villageois",
    leader: { gender: "MALE", name: "Idrissa Abdou", org: "Radio communautaire Dosso" },
    problem: "Les petits producteurs de Dosso sèment souvent à la première pluie, puis perdent leurs semences quand une longue poche de sécheresse suit. L'information météo nationale reste trop générale pour guider une décision de semis à l'échelle du village.",
    solution: "Hankuri Météo traduit les prévisions en conseils simples et localisés (« attendez », « semez », « ressemez »), diffusés en haoussa et zarma par message vocal et via les radios communautaires.",
    beneficiaries: "producteurs,agents-cra",
    motivation: "Éviter les faux départs de semis qui ruinent les semences des familles les plus modestes.",
    otherInfo: "Conçu avec deux radios communautaires partenaires.",
  },
  {
    code: "ALERT", status: "SUBMITTED", track: "CREATION", region: "ZINDER",
    name: "Tsuntsu Watch — Invasions d'oiseaux granivores",
    leader: { gender: "MALE", name: "Oumarou Sani", org: "Groupe scolaire technique, Zinder" },
    problem: "Les quéléas (oiseaux granivores) s'abattent par nuées sur les champs de mil de la région de Zinder à l'approche des récoltes et peuvent dévaster une parcelle en quelques heures.",
    solution: "Tsuntsu Watch cartographie les signalements de nuées et coordonne les campagnes d'effarouchement entre villages voisins, avec un calendrier d'alerte partagé.",
    beneficiaries: "producteurs,cooperatives",
    motivation: "Mutualiser la veille et la riposte entre villages pour protéger les récoltes de mil.",
    otherInfo: "",
  },
  {
    code: "ALERT", status: "DRAFT", track: "ADAPTATION", region: "TAHOUA",
    name: "Gargadi — Tableau de bord sécheresse",
    leader: { gender: "FEMALE", name: "Balkissa Hassane", org: "Étudiante en géographie, Tahoua" },
    problem: "Les services agricoles de Tahoua manquent d'un suivi consolidé de l'état des pâturages et des points d'eau pour anticiper les crises pastorales.",
    solution: "Gargadi agrège indices de végétation et relevés de terrain dans un tableau de bord d'aide à la décision pour les services déconcentrés.",
    beneficiaries: "eleveurs,communes",
    motivation: "Anticiper les soudures pastorales plutôt que les subir.",
    otherInfo: "Projet en cours de rédaction.",
  },

  // ───────── GESTION DES COOPÉRATIVES ─────────
  {
    code: "COOP", status: "WINNER", track: "CREATION", region: "TAHOUA", prizes: "GENDER,LANGUAGES",
    name: "Haɗin Kai — Gestion coopérative d'oignon",
    leader: { gender: "FEMALE", name: "Ramatou Garba", org: "Coopérative féminine de Galmi" },
    problem: "Les coopératives d'oignon de la zone de Galmi gèrent encore adhésions, cotisations, stocks et ventes sur des cahiers papier. Il en résulte des erreurs, des litiges entre membres et une faible transparence sur les ventes groupées, au détriment surtout des productrices.",
    solution: "Haɗin Kai est une application de gestion coopérative fonctionnant hors-ligne : registre des membres, suivi des cotisations, gestion des stocks d'oignon, ventes groupées et reçus envoyés par SMS. L'interface est disponible en haoussa pour être utilisable par des responsables peu alphabétisés en français.",
    beneficiaries: "cooperatives,productrices,producteurs",
    motivation: "Rendre la gestion des coopératives transparente et accessible aux femmes qui en sont souvent le moteur.",
    otherInfo: "Déployé à titre d'essai dans une coopérative de 60 membres ; interface 100 % haoussa.",
  },
  {
    code: "COOP", status: "FINALIST", track: "CREATION", region: "MARADI",
    name: "Kasuwa Link — Ventes groupées de niébé",
    leader: { gender: "MALE", name: "Amadou Chaïbou", org: "Union des producteurs de niébé, Maradi" },
    problem: "Isolés, les producteurs de niébé de Maradi vendent au prix imposé par les intermédiaires, sans visibilité sur les cours des marchés voisins.",
    solution: "Kasuwa Link agrège l'offre des coopératives, publie les prix pratiqués sur les principaux marchés et met en relation acheteurs et groupements pour des ventes groupées.",
    beneficiaries: "producteurs,cooperatives,commercants",
    motivation: "Donner aux coopératives le pouvoir de négocier à partir d'une information fiable sur les prix.",
    otherInfo: "",
  },
  {
    code: "COOP", status: "PRESELECTED", track: "ADAPTATION", region: "NIAMEY",
    name: "Adashe Numérique — Tontine coopérative",
    leader: { gender: "FEMALE", name: "Zeinabou Souley", org: "Groupement féminin Kalley, Niamey" },
    problem: "Les tontines (adashe) qui financent les activités des groupements féminins sont gérées de mémoire ou sur papier, source de litiges et de perte de confiance.",
    solution: "Adashe Numérique enregistre cotisations et tours de bénéficiaires, envoie des rappels et édite un relevé clair pour chaque membre.",
    beneficiaries: "cooperatives,productrices",
    motivation: "Sécuriser l'épargne solidaire qui finance le petit commerce et le maraîchage des femmes.",
    otherInfo: "",
  },
  {
    code: "COOP", status: "SUBMITTED", track: "CREATION", region: "DIFFA",
    name: "Rijista — Registre numérique des membres",
    leader: { gender: "MALE", name: "Ousmane Zakari", org: "Coopérative de pêcheurs du lac Tchad, Diffa" },
    problem: "Les coopératives de la région de Diffa peinent à tenir à jour la liste de leurs membres et de leurs apports, ce qui complique l'accès aux appuis et aux intrants.",
    solution: "Rijista fournit un registre numérique simple des membres, de leurs parts et de leur historique d'apports, exportable pour les partenaires.",
    beneficiaries: "cooperatives,producteurs,eleveurs",
    motivation: "Faciliter l'accès des coopératives aux financements grâce à des données fiables.",
    otherInfo: "",
  },
  {
    code: "COOP", status: "REJECTED", track: "ADAPTATION", region: "DOSSO",
    name: "Taimako — Microcrédit coopératif",
    leader: { gender: "MALE", name: "Harouna Idé", org: "Mutuelle agricole de Dosso" },
    problem: "L'accès au petit crédit de campagne reste difficile pour les membres des coopératives agricoles de Dosso.",
    solution: "Taimako propose un outil de suivi des microcrédits internes aux coopératives (octroi, échéances, remboursements).",
    beneficiaries: "cooperatives,producteurs",
    motivation: "Fluidifier le crédit de campagne entre membres.",
    otherInfo: "Dossier jugé insuffisamment abouti sur le volet conformité.",
  },

  // ───────── FERTILITÉ DES SOLS ─────────
  {
    code: "SOIL", status: "WINNER", track: "CREATION", region: "TILLABERI", prizes: "AGRITECH",
    name: "AgriDrone Niger — Télédétection des rendements",
    leader: { gender: "MALE", name: "Mahamane Lawali", org: "Centre de télédétection appliquée, Niamey" },
    problem: "Les coopératives rizicoles et les services agricoles de la vallée du fleuve Niger (Tillabéri) n'ont pas de vision précise de l'état de leurs parcelles. Les zones à faible rendement, les poches de stress hydrique et les terres en voie de dégradation ne sont repérées que tardivement, lorsque les pertes sont déjà installées.",
    solution: "AgriDrone Niger combine des survols par drone et l'imagerie satellitaire (indice de végétation NDVI) pour produire des cartes de rendement — zones à rendement élevé, moyen et faible — et de productivité des terres. Une plateforme cartographique superpose ces couches à la localisation des coopératives et des magasins de stockage, afin de cibler les interventions (fumure, irrigation, récupération des sols) parcelle par parcelle.",
    beneficiaries: "producteurs,cooperatives,agents-cra,communes",
    motivation: "Mettre la télédétection au service du dernier kilomètre : des cartes lisibles qui disent au producteur et au conseiller où agir en priorité.",
    otherInfo: "Démonstration sur des périmètres rizicoles de la vallée du fleuve Niger : zonage des rendements par drone, cartes NDVI et suivi de la dynamique de productivité des terres.",
    attachments: [
      { file: "drone-yield-map.webp", filename: "cartographie-rendements-drone.webp", mimeType: "image/webp" },
      { file: "plateforme-sig-ndvi.png", filename: "plateforme-sig-ndvi.png", mimeType: "image/png" },
      { file: "productivite-des-terres.webp", filename: "dynamique-productivite-terres.webp", mimeType: "image/webp" },
    ],
  },
  {
    code: "SOIL", status: "WINNER", track: "CREATION", region: "DOSSO", prizes: "AGRITECH,YOUTH",
    name: "Kasa Lafiya — Diagnostic de fertilité",
    leader: { gender: "MALE", name: "Seyni Oumarou", org: "Jeunes agronomes de Dosso" },
    problem: "Les producteurs de Dosso appliquent la fumure « à l'habitude », sans connaître les besoins réels de leurs parcelles. Les sols s'appauvrissent et les engrais, coûteux, sont mal valorisés.",
    solution: "Kasa Lafiya propose un diagnostic simplifié : à partir de questions sur la couleur du sol, la culture précédente et les symptômes observés, l'application recommande un plan de fumure organique et minérale avec dosages adaptés, en privilégiant le compost et la fumure animale locale.",
    beneficiaries: "producteurs,agents-cra,cooperatives",
    motivation: "Remettre la décision de fertilisation entre les mains du producteur, au plus près de sa parcelle.",
    otherInfo: "Recommandations calées sur les référentiels de l'INRAN ; testé sur 40 parcelles.",
  },
  {
    code: "SOIL", status: "FINALIST", track: "CREATION", region: "MARADI",
    name: "Taki Zabi — Compostage guidé",
    leader: { gender: "FEMALE", name: "Maimouna Alzouma", org: "Coopérative maraîchère de Madarounfa" },
    problem: "La matière organique disponible (résidus de récolte, fumier) est sous-utilisée faute de savoir-faire sur le compostage de qualité.",
    solution: "Taki Zabi guide pas à pas la fabrication du compost (couches, humidité, retournements) avec des rappels, et calcule la quantité à produire selon la surface à amender.",
    beneficiaries: "producteurs,productrices,cooperatives",
    motivation: "Transformer les déchets agricoles en fertilité à faible coût.",
    otherInfo: "",
  },
  {
    code: "SOIL", status: "PRESELECTED", track: "ADAPTATION", region: "TAHOUA",
    name: "Zaï Numérique — Récupération des terres",
    leader: { gender: "MALE", name: "Adamou Tanko", org: "Groupement de CES/DRS, Tahoua" },
    problem: "La réhabilitation des terres dégradées par les techniques de zaï et de demi-lunes est efficace mais mal planifiée et peu suivie à l'échelle des villages.",
    solution: "Zaï Numérique aide à cartographier les sites traités, planifier les chantiers collectifs et suivre la reprise de la végétation.",
    beneficiaries: "producteurs,communes,agents-cra",
    motivation: "Passer à l'échelle sur la récupération des terres grâce à un suivi partagé.",
    otherInfo: "",
  },
  {
    code: "SOIL", status: "SUBMITTED", track: "CREATION", region: "TILLABERI",
    name: "Gyara Kasa — Suivi des terres dégradées",
    leader: { gender: "FEMALE", name: "Safia Illiassou", org: "ONG locale de Téra" },
    problem: "Les actions de restauration des sols à Téra manquent d'un outil commun pour mesurer les surfaces récupérées et leurs effets.",
    solution: "Gyara Kasa consolide les données de terrain des différents intervenants pour un reporting partagé.",
    beneficiaries: "producteurs,communes",
    motivation: "Mesurer pour mieux restaurer.",
    otherInfo: "",
  },

  // ───────── PASTORALISME ─────────
  {
    code: "PASTORAL", status: "WINNER", track: "CREATION", region: "DIFFA", prizes: "YOUTH",
    name: "Laawol — Couloirs de transhumance",
    leader: { gender: "MALE", name: "Boubacar Amadou", org: "Association des éleveurs peuls, Diffa" },
    problem: "Les couloirs de passage des troupeaux sont mal délimités et souvent empiétés par les champs, ce qui provoque des conflits récurrents, parfois violents, entre agriculteurs et éleveurs lors de la transhumance.",
    solution: "Laawol cartographie de façon participative les couloirs de transhumance et les points d'eau, puis signale aux agriculteurs et éleveurs les mouvements de troupeaux à venir. Un module de médiation enregistre et oriente les litiges vers les commissions foncières.",
    beneficiaries: "eleveurs,producteurs,communes",
    motivation: "Prévenir les conflits agriculteurs-éleveurs en rendant visibles et respectés les couloirs de passage.",
    otherInfo: "Co-conçu avec des commissions foncières locales ; couloirs pilotes autour de N'Guigmi.",
  },
  {
    code: "PASTORAL", status: "FINALIST", track: "ADAPTATION", region: "ZINDER",
    name: "Ruga Santé — Suivi vétérinaire des troupeaux",
    leader: { gender: "FEMALE", name: "Mariama Souley", org: "Réseau d'auxiliaires d'élevage, Zinder" },
    problem: "Les campagnes de vaccination et le suivi sanitaire des troupeaux sont difficiles à organiser sur de vastes zones pastorales mal couvertes.",
    solution: "Ruga Santé enregistre les troupeaux, planifie les vaccinations et met en relation éleveurs et auxiliaires vétérinaires, avec des rappels par SMS.",
    beneficiaries: "eleveurs,veterinaires",
    motivation: "Réduire la mortalité du bétail par un suivi sanitaire mieux organisé.",
    otherInfo: "",
  },
  {
    code: "PASTORAL", status: "PRESELECTED", track: "CREATION", region: "AGADEZ",
    name: "Kiwo — Points d'eau pastoraux",
    leader: { gender: "MALE", name: "Mahamadou Garba", org: "Collectif pastoral de l'Aïr, Agadez" },
    problem: "En saison sèche, les éleveurs de la région d'Agadez parcourent de longues distances sans information fiable sur l'état des puits et des points d'eau, au risque d'y trouver une source tarie.",
    solution: "Kiwo recense les points d'eau pastoraux et leur état (fonctionnel, tari, en panne), mis à jour par les éleveurs, pour guider les déplacements des troupeaux.",
    beneficiaries: "eleveurs,communes",
    motivation: "Sécuriser l'abreuvement des troupeaux en zone pastorale.",
    otherInfo: "",
  },
  {
    code: "PASTORAL", status: "SUBMITTED", track: "CREATION", region: "TAHOUA",
    name: "Garken Shanu — Marché à bétail numérique",
    leader: { gender: "MALE", name: "Tahirou Abdou", org: "Marché à bétail de Tchintabaraden" },
    problem: "La commercialisation du bétail manque de transparence sur les prix et les disponibilités entre les grands marchés de la région de Tahoua.",
    solution: "Garken Shanu publie prix et offres des marchés à bétail et met en relation vendeurs et acheteurs.",
    beneficiaries: "eleveurs,commercants",
    motivation: "Améliorer le revenu des éleveurs par un marché plus transparent.",
    otherInfo: "",
  },

  // ───────── AGROÉCOLOGIE ─────────
  {
    code: "AGROECOLOGY", status: "WINNER", track: "CREATION", region: "NIAMEY", prizes: "FRUGALITY,GENDER",
    name: "Noma Kore — Maraîchage agroécologique",
    leader: { gender: "FEMALE", name: "Aïchatou Hassane", org: "Coopérative maraîchère de la vallée, Niamey" },
    problem: "Les maraîchers de la ceinture verte de Niamey recourent à des pesticides chimiques coûteux et nocifs pour la santé comme pour les sols, faute de connaître des alternatives fiables.",
    solution: "Noma Kore diffuse des itinéraires techniques agroécologiques : biopesticides à base de neem et de piment, rotations et associations de cultures, gestion de l'eau. Un calendrier cultural personnalisé accompagne chaque maraîcher au fil de la saison.",
    beneficiaries: "producteurs,productrices,cooperatives",
    motivation: "Rendre le maraîchage plus sain et moins coûteux grâce aux solutions agroécologiques locales.",
    otherInfo: "Fiches techniques validées avec des conseillers agricoles ; essais sur planches de laitue et chou.",
  },
  {
    code: "AGROECOLOGY", status: "FINALIST", track: "ADAPTATION", region: "DOSSO",
    name: "Itace — Agroforesterie et moringa",
    leader: { gender: "MALE", name: "Yacouba Maïga", org: "Pépiniéristes de Gaya" },
    problem: "La culture du moringa et l'intégration d'arbres dans les champs (RNA) sont prometteuses mais peu accompagnées techniquement et commercialement.",
    solution: "Itace guide la plantation et l'entretien du moringa et des arbres utiles, et met en relation producteurs et acheteurs de feuilles et semences.",
    beneficiaries: "producteurs,cooperatives",
    motivation: "Diversifier les revenus et restaurer les paysages par l'agroforesterie.",
    otherInfo: "",
  },
  {
    code: "AGROECOLOGY", status: "PRESELECTED", track: "CREATION", region: "MARADI",
    name: "Takin Halitta — Biofertilisant local",
    leader: { gender: "FEMALE", name: "Roukaya Sani", org: "Jeunes innovatrices de Maradi" },
    problem: "Les intrants de synthèse sont chers et pas toujours disponibles au bon moment pour les petits producteurs de Maradi.",
    solution: "Takin Halitta accompagne la production et l'usage de biofertilisants à partir de ressources locales (fumier composté, déjections de volaille), avec dosages et calendrier d'application.",
    beneficiaries: "producteurs,productrices,cooperatives",
    motivation: "Offrir une alternative abordable et locale aux engrais importés.",
    otherInfo: "",
  },
  {
    code: "AGROECOLOGY", status: "SUBMITTED", track: "CREATION", region: "AGADEZ",
    name: "Ban Ruwa — Irrigation solaire au goutte-à-goutte",
    leader: { gender: "MALE", name: "Abdoulaye Tanko", org: "Jardins de l'Aïr, Agadez" },
    problem: "Dans les jardins d'oasis d'Agadez, l'eau et l'énergie de pompage sont rares et coûteuses, ce qui limite les surfaces cultivables.",
    solution: "Ban Ruwa pilote une irrigation goutte-à-goutte alimentée par énergie solaire et aide à programmer les arrosages selon les cultures pour économiser l'eau.",
    beneficiaries: "producteurs,cooperatives",
    motivation: "Produire plus avec moins d'eau et d'énergie en zone désertique.",
    otherInfo: "",
  },
];

function randint(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function scoreValue(status, maxScore) {
  let v;
  if (status === "WINNER") v = randint(maxScore - 1, maxScore);
  else if (status === "FINALIST") v = randint(maxScore - 2, maxScore);
  else v = randint(Math.max(1, maxScore - 2), maxScore - 1);
  return Math.min(maxScore, Math.max(1, v));
}
function phone() {
  const p = ["90", "91", "92", "93", "96", "97", "98", "99", "80", "88"][randint(0, 9)];
  return `+227 ${p} ${randint(10, 99)} ${randint(10, 99)} ${randint(10, 99)}`;
}
function slug(name) {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");
}

async function removeDemo() {
  const demoUsers = await prisma.user.findMany({
    where: { email: { endsWith: `@${DEMO_DOMAIN}` } },
    select: { id: true },
  });
  const ids = demoUsers.map((u) => u.id);
  if (ids.length === 0) return 0;
  await prisma.team.deleteMany({ where: { leaderId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  return ids.length;
}

async function main() {
  if (process.argv[2] === "clean") {
    const n = await removeDemo();
    console.log(`Données de démo supprimées (${n} comptes et leurs équipes).`);
    return;
  }

  const edition = await prisma.edition.findFirst({
    where: { isActive: true },
    orderBy: { year: "desc" },
    include: { challenges: { where: { isActive: true } } },
  });
  if (!edition) throw new Error("Aucune édition active. Lancez d'abord `npm run db:seed`.");
  const challengeByCode = new Map(edition.challenges.map((c) => [c.code, c]));
  if (challengeByCode.size === 0) throw new Error("Aucun défi actif. Lancez d'abord `npm run db:seed`.");

  const criteria = await prisma.criterion.findMany({
    where: { isActive: true },
    select: { id: true, code: true, maxScore: true, isEliminatory: true },
  });
  if (criteria.length === 0) throw new Error("Aucun critère actif. Lancez d'abord `npm run db:seed`.");

  const removed = await removeDemo();
  if (removed) console.log(`Nettoyage préalable : ${removed} comptes de démo retirés.`);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1) Jury
  const juryUsers = [];
  for (let i = 0; i < JURY.length; i++) {
    const j = JURY[i];
    const u = await prisma.user.create({
      data: {
        name: j.name, email: `jury${i + 1}@${DEMO_DOMAIN}`, passwordHash: hash,
        role: "JURY", juryCollege: j.college, organization: j.org, region: j.region,
        isActive: true, emailVerified: new Date(), phone: phone(),
      },
    });
    juryUsers.push({ ...u, college: j.college });
  }
  console.log(`Jury créé : ${juryUsers.length} membres.`);

  // 2) Candidatures
  let nameIdx = 0;
  const pick = (pool) => pool[nameIdx % pool.length];
  let seq = 0;
  let evalCount = 0;
  let attachCount = 0;
  let eliminatedDone = false;
  let vetoDone = false;

  for (const proj of PROJECTS) {
    const challenge = challengeByCode.get(proj.code);
    if (!challenge) continue;
    seq++;

    const leader = await prisma.user.create({
      data: {
        name: proj.leader.name,
        email: `${slug(proj.leader.name)}.${seq}@${DEMO_DOMAIN}`,
        passwordHash: hash, role: "CANDIDATE", isActive: true, emailVerified: new Date(),
        gender: proj.leader.gender, region: proj.region, organization: proj.leader.org, phone: phone(),
      },
    });

    const isSubmittedState = proj.status !== "DRAFT";
    const isEvaluated = ["PRESELECTED", "FINALIST", "WINNER"].includes(proj.status);

    // Membres (2 en plus du chef, noms nigériens).
    const members = [{ fullName: proj.leader.name, role: "LEAD", isLeader: true, gender: proj.leader.gender, region: proj.region }];
    for (let m = 0; m < 2; m++) {
      nameIdx++;
      const gender = (seq + m) % 2 === 0 ? "FEMALE" : "MALE";
      const first = pick(gender === "FEMALE" ? FEMALE : MALE);
      const fullName = `${first} ${pick(LAST)}`;
      members.push({ fullName, role: MEMBER_ROLES[(seq + m) % MEMBER_ROLES.length], gender, region: proj.region });
    }

    const team = await prisma.team.create({
      data: {
        name: proj.name,
        description: proj.solution,
        problem: proj.problem,
        solution: proj.solution,
        beneficiaries: proj.beneficiaries,
        motivation: proj.motivation,
        otherInfo: proj.otherInfo || null,
        heardAbout: "Réseau RECA / Chambre Régionale d'Agriculture",
        track: proj.track,
        status: proj.status,
        region: proj.region,
        needsDeveloper: seq % 3 === 0,
        acceptedRules: isSubmittedState,
        leaderId: leader.id,
        editionId: edition.id,
        challengeId: challenge.id,
        specialPrizes: proj.prizes ?? null,
        submittedAt: isSubmittedState ? new Date() : null,
        reviewedAt: isEvaluated ? new Date() : null,
        reviewNote: isEvaluated ? "Dossier retenu par le comité technique." : (proj.status === "REJECTED" ? proj.otherInfo || "Candidature non retenue." : null),
        members: { create: members },
      },
    });

    // Pièces jointes (captures / cartes) lues depuis prisma/demo-assets.
    if (proj.attachments?.length) {
      for (const a of proj.attachments) {
        try {
          const data = fs.readFileSync(path.join(ASSETS, a.file));
          await prisma.attachment.create({
            data: { teamId: team.id, filename: a.filename, mimeType: a.mimeType, size: data.length, data },
          });
          attachCount++;
        } catch {
          console.warn(`Pièce jointe introuvable, ignorée : ${a.file}`);
        }
      }
    }

    if (!isEvaluated) continue;

    const subset = proj.status === "PRESELECTED" ? juryUsers.slice(0, 3) : juryUsers;
    const makeEliminated = proj.status === "PRESELECTED" && !eliminatedDone;
    if (makeEliminated) eliminatedDone = true;
    const makeVetoed = proj.status === "FINALIST" && !vetoDone;
    if (makeVetoed) vetoDone = true;

    for (let k = 0; k < subset.length; k++) {
      const juror = subset[k];
      const isProducer = juror.college === "PRODUCERS";
      const usable = !(makeVetoed && isProducer && k === subset.length - 1);
      await prisma.evaluation.create({
        data: {
          teamId: team.id, juryId: juror.id, submitted: true, usable,
          comment: usable
            ? "Projet pertinent pour le dernier kilomètre ; démonstration convaincante."
            : "Utilisabilité insuffisante pour les producteurs sur le terrain (veto).",
          scores: {
            create: criteria.map((c) => {
              let value = scoreValue(proj.status, c.maxScore);
              if (makeEliminated && c.isEliminatory) value = 0;
              return { criterionId: c.id, value };
            }),
          },
        },
      });
      evalCount++;
    }
  }

  const teamsTotal = await prisma.team.count({ where: { leader: { email: { endsWith: `@${DEMO_DOMAIN}` } } } });
  console.log(`Candidatures de démo créées : ${teamsTotal}`);
  console.log(`Évaluations jury créées : ${evalCount}`);
  console.log(`Pièces jointes ajoutées : ${attachCount}`);
  console.log("");
  console.log("Comptes de démo (mot de passe commun) :");
  console.log(`  Mot de passe : ${DEMO_PASSWORD}`);
  console.log(`  Jury      : jury1@${DEMO_DOMAIN} … jury${JURY.length}@${DEMO_DOMAIN}`);
  console.log(`  Candidats : adresses en prenom.nom.N@${DEMO_DOMAIN}`);
  console.log("");
  console.log("Cas inclus : 1 candidature éliminée (note éliminatoire nulle), 1 veto producteur, lauréates avec prix spéciaux.");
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
