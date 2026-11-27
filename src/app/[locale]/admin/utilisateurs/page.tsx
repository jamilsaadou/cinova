import { getTranslations, setRequestLocale } from "next-intl/server";
import { Prisma, UserRole } from "@prisma/client";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { UsersTable, type UserRow } from "@/components/admin/UsersTable";
import { Pagination } from "@/components/admin/Pagination";
import { Reveal } from "@/components/Reveal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Utilisateurs" };

const PER_PAGE = 20;
const filterCls =
  "w-full rounded-xl border border-sand bg-cream px-3 py-2.5 text-sm text-ink outline-none transition focus:border-green focus:ring-2 focus:ring-green/20";

export default async function UsersPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const actor = await requireAdmin();
  const sp = await searchParams;
  const t = await getTranslations("users");
  const tr = await getTranslations("roles");

  const role = Object.values(UserRole).find((value) => value === sp.role);
  const q = (sp.q ?? "").trim().slice(0, 200);
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }] }
      : {}),
  };

  const total = await prisma.user.count({ where });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(sp.page) || 1)));
  const users = await prisma.user.findMany({
    where,
    select: {
      id: true, name: true, email: true, role: true, isActive: true,
      gender: true, region: true, phone: true, organization: true, juryCollege: true,
      createdAt: true, _count: { select: { ledTeams: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: PER_PAGE,
    skip: (page - 1) * PER_PAGE,
  });

  const rows: UserRow[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    gender: u.gender,
    region: u.region,
    phone: u.phone,
    organization: u.organization,
    juryCollege: u.juryCollege,
    createdAt: u.createdAt.toISOString(),
    teamsLed: u._count.ledTeams,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-10 sm:px-8">
      <Reveal>
        <h1 className="font-display text-3xl font-bold text-forest">{t("title")}</h1>
        <p className="mt-2 text-muted">{t("subtitle")}</p>
      </Reveal>

      <form method="get" className="flex flex-wrap gap-3">
        <input
          aria-label={t("search")}
          name="q"
          defaultValue={q}
          placeholder={t("search")}
          className={`min-w-0 flex-1 ${filterCls}`}
        />
        <select aria-label={t("role")} name="role" defaultValue={role ?? ""} className={`${filterCls} sm:w-56`}>
          <option value="">{t("allRoles")}</option>
          {Object.values(UserRole).map((value) => (
            <option key={value} value={value}>{tr(value)}</option>
          ))}
        </select>
        <button className="rounded-full bg-green px-5 py-2.5 text-sm font-semibold text-cream-50 transition hover:bg-forest-700">
          {t("filter")}
        </button>
      </form>

      <p className="text-sm text-muted">{t("count", { count: total })}</p>

      <UsersTable rows={rows} actorId={actor.id} />

      <Pagination page={page} pages={pages} params={sp} basePath="/admin/utilisateurs" />
    </div>
  );
}
