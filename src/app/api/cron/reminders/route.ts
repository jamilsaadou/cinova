import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendDraftReminderEmail, runMailBatch } from "@/lib/mailer";
import { logEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

// Relance des candidatures en brouillon à l'approche de la clôture.
// À appeler par un planificateur externe (cron) avec l'en-tête `x-cron-secret`
// égal à la variable d'environnement CRON_SECRET. Exemple :
//   curl -H "x-cron-secret: $CRON_SECRET" https://<app>/api/cron/reminders
//
// Paramètre optionnel `?days=3` : fenêtre (en jours) avant clôture.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const days = Math.max(1, Math.min(30, Number(new URL(req.url).searchParams.get("days")) || 3));

  const edition = await prisma.edition.findFirst({
    where: { isActive: true },
    orderBy: { year: "desc" },
    select: { id: true, applicationsCloseAt: true },
  });

  const close = edition?.applicationsCloseAt;
  if (!close) {
    return Response.json({ ok: true, skipped: "no_close_date", sent: 0 });
  }

  const now = Date.now();
  const msLeft = close.getTime() - now;
  const daysLeft = Math.ceil(msLeft / 86_400_000);

  // Hors fenêtre (clôture passée ou trop lointaine) : rien à faire.
  if (msLeft <= 0 || daysLeft > days) {
    return Response.json({ ok: true, skipped: "out_of_window", daysLeft, sent: 0 });
  }

  const drafts = await prisma.team.findMany({
    where: { status: "DRAFT", editionId: edition.id },
    select: { id: true, leader: { select: { email: true, name: true, locale: true } } },
  });

  const appUrl = process.env.AUTH_URL || new URL(req.url).origin;
  const tasks = drafts
    .filter((t) => t.leader?.email)
    .map((t) => () =>
      sendDraftReminderEmail(
        t.leader.email!,
        t.leader.name,
        daysLeft,
        `${appUrl}/fr/espace/projet`,
        t.leader.locale,
      ),
    );

  const batch = await runMailBatch(tasks);
  await logEvent({
    action: "STATUS_CHANGE",
    actorRole: "SYSTEM",
    message: `Relances brouillons (J-${daysLeft}) : ${batch.sent} envoyées, ${batch.failed} échouées`,
    meta: { reminder: true, daysLeft, ...batch },
  });

  return Response.json({ ok: true, daysLeft, ...batch });
}
