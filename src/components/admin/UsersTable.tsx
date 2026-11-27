"use client";

import { useEffect, useState, useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { saveUserAction, type UserManagementState } from "@/lib/user-management-actions";

const ROLES = ["CANDIDATE", "JURY", "ADMIN", "AUDITOR", "REGIONAL_RELAY"];
const initial: UserManagementState = { status: "idle" };

export type UserRow = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  isActive: boolean;
  gender: string | null;
  region: string | null;
  phone: string | null;
  organization: string | null;
  juryCollege: string | null;
  createdAt: string;
  teamsLed: number;
};

const roleBadge: Record<string, string> = {
  ADMIN: "bg-forest-700/10 text-forest-700 ring-forest-700/20",
  JURY: "bg-green/10 text-green ring-green/20",
  CANDIDATE: "bg-accent/15 text-accent-600 ring-accent/30",
  AUDITOR: "bg-ink/5 text-ink/70 ring-ink/15",
  REGIONAL_RELAY: "bg-blue-500/10 text-blue-700 ring-blue-500/20",
};

function RoleBadge({ role, label }: { role: string; label: string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${roleBadge[role] ?? "bg-ink/5 text-ink/70 ring-ink/15"}`}>
      {label}
    </span>
  );
}

function StatusBadge({ active, labels }: { active: boolean; labels: { on: string; off: string } }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${active ? "bg-green/10 text-green ring-green/20" : "bg-red-500/10 text-red-600 ring-red-500/20"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-green" : "bg-red-500"}`} />
      {active ? labels.on : labels.off}
    </span>
  );
}

function initials(name: string | null, email: string) {
  const base = (name ?? email).trim();
  const parts = base.split(/\s+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : base.slice(0, 2);
  return letters.toUpperCase();
}

export function UsersTable({ rows, actorId }: { rows: UserRow[]; actorId: string }) {
  const t = useTranslations("users");
  const tr = useTranslations("roles");
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const selected = rows.find((r) => r.id === openId) ?? null;

  return (
    <>
      <div className="mb-3 flex items-center justify-end">
        <button
          onClick={() => setCreating(true)}
          className="rounded-full bg-green px-4 py-2 text-sm font-semibold text-cream-50 transition hover:bg-forest-700"
        >
          + {t("newUser")}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-sand">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-cream-200/60 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">{t("name")}</th>
                <th className="px-4 py-3 font-semibold">{t("colProfile")}</th>
                <th className="px-4 py-3 font-semibold">{t("colStatus")}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-sand bg-cream-50">
              {rows.map((u) => (
                <tr
                  key={u.id}
                  onClick={() => setOpenId(u.id)}
                  className="cursor-pointer transition hover:bg-cream-200/40"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green/15 text-xs font-bold text-green">
                        {initials(u.name, u.email)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-forest-700">{u.name ?? "—"}</span>
                        <span className="block truncate text-xs text-muted">{u.email}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3"><RoleBadge role={u.role} label={tr(u.role)} /></td>
                  <td className="px-4 py-3"><StatusBadge active={u.isActive} labels={{ on: t("statusActive"), off: t("statusInactive") }} /></td>
                  <td className="px-4 py-3 text-right">
                    <span className="text-sm font-semibold text-green hover:underline">{t("details")}</span>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-10 text-center text-muted">{t("empty")}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <Modal onClose={() => setOpenId(null)} title={t("detailsTitle")}>
          <UserDetails key={selected.id} user={selected} self={selected.id === actorId} onDone={() => setOpenId(null)} />
        </Modal>
      )}

      {creating && (
        <Modal onClose={() => setCreating(false)} title={t("create")}>
          <CreateUser onDone={() => setCreating(false)} />
        </Modal>
      )}
    </>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  const t = useTranslations("users");
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-sand bg-cream-50 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-sand bg-cream-50/95 px-5 py-4 backdrop-blur">
          <h2 className="font-display text-lg font-semibold text-forest">{title}</h2>
          <button onClick={onClose} aria-label={t("close")} className="rounded-full p-1.5 text-muted transition hover:bg-sand/50 hover:text-forest">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm text-ink outline-none transition focus:border-green focus:ring-2 focus:ring-green/20";

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}

function UserDetails({ user, self, onDone }: { user: UserRow; self: boolean; onDone: () => void }) {
  const t = useTranslations("users");
  const tr = useTranslations("roles");
  const tRegions = useTranslations("regions");
  const tGender = useTranslations("genders");
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState(saveUserAction, initial);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onDone();
    }
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const na = t("notProvided");
  const college = user.juryCollege ? (user.juryCollege === "TECHNICAL" ? t("collegeTECHNICAL") : t("collegePRODUCERS")) : na;
  const createdAt = new Date(user.createdAt).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="space-y-6">
      {/* Carte d'identité */}
      <div className="flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-green/15 text-lg font-bold text-green">
          {initials(user.name, user.email)}
        </span>
        <div className="min-w-0">
          <p className="font-display text-xl font-semibold text-forest">{user.name ?? "—"}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <RoleBadge role={user.role} label={tr(user.role)} />
            <StatusBadge active={user.isActive} labels={{ on: t("statusActive"), off: t("statusInactive") }} />
          </div>
        </div>
      </div>

      {/* Détails */}
      <dl className="grid grid-cols-2 gap-4 rounded-xl border border-sand bg-cream p-4">
        <InfoRow label={t("regionLabel")} value={user.region ? tRegions(user.region) : na} />
        <InfoRow label={t("genderLabel")} value={user.gender ? tGender(user.gender) : na} />
        <InfoRow label={t("phone")} value={user.phone || na} />
        <InfoRow label={t("organization")} value={user.organization || na} />
        {user.role === "JURY" && <InfoRow label={t("college")} value={college} />}
        <InfoRow label={t("teamsLed")} value={String(user.teamsLed)} />
        <InfoRow label={t("createdAt")} value={createdAt} />
      </dl>

      {/* Édition */}
      <form action={action} className="space-y-4 border-t border-sand pt-5">
        <p className="text-sm font-semibold text-forest-700">{t("edit")}</p>
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="id" value={user.id} />
        <input type="hidden" name="email" value={user.email} />
        <label className="block text-sm">
          {t("name")}
          <input name="name" required minLength={2} maxLength={120} defaultValue={user.name ?? ""} className={`mt-1 ${inputCls}`} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            {t("role")}
            <select name="role" defaultValue={user.role} disabled={self} className={`mt-1 ${inputCls} disabled:opacity-60`}>
              {ROLES.map((r) => <option key={r} value={r}>{tr(r)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pt-6 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={user.isActive} disabled={self} className="h-4 w-4 accent-green" />
            {t("active")}
          </label>
        </div>
        {self && <input type="hidden" name="isActive" value="on" />}
        {self && <p className="text-xs text-muted">{t("selfLocked")}</p>}
        {state.status === "error" && <p role="alert" className="text-sm text-red-700">{t(`errors.${state.error}`)}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onDone} className="rounded-full border border-sand px-4 py-2 text-sm font-semibold text-forest-700 transition hover:border-green">
            {t("close")}
          </button>
          <button disabled={pending} className="rounded-full bg-green px-5 py-2 text-sm font-semibold text-cream-50 transition hover:bg-forest-700 disabled:opacity-50">
            {pending ? t("saving") : t("save")}
          </button>
        </div>
      </form>
    </div>
  );
}

function CreateUser({ onDone }: { onDone: () => void }) {
  const t = useTranslations("users");
  const tr = useTranslations("roles");
  const locale = useLocale();
  const router = useRouter();
  const [state, action, pending] = useActionState(saveUserAction, initial);

  useEffect(() => {
    if (state.status === "success") {
      router.refresh();
      onDone();
    }
  }, [state.status]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <label className="block text-sm">
        {t("name")}
        <input name="name" required minLength={2} maxLength={120} className={`mt-1 ${inputCls}`} />
      </label>
      <label className="block text-sm">
        {t("email")}
        <input name="email" type="email" required className={`mt-1 ${inputCls}`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          {t("role")}
          <select name="role" defaultValue="JURY" className={`mt-1 ${inputCls}`}>
            {ROLES.map((r) => <option key={r} value={r}>{tr(r)}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 pt-6 text-sm">
          <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-green" />
          {t("active")}
        </label>
      </div>
      <label className="block text-sm">
        {t("password")}
        <input name="password" type="password" required minLength={12} autoComplete="new-password" className={`mt-1 ${inputCls}`} />
      </label>
      <p className="text-xs text-muted">{t("createHint")}</p>
      {state.status === "error" && <p role="alert" className="text-sm text-red-700">{t(`errors.${state.error}`)}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} className="rounded-full border border-sand px-4 py-2 text-sm font-semibold text-forest-700 transition hover:border-green">
          {t("close")}
        </button>
        <button disabled={pending} className="rounded-full bg-green px-5 py-2 text-sm font-semibold text-cream-50 transition hover:bg-forest-700 disabled:opacity-50">
          {pending ? t("saving") : t("create")}
        </button>
      </div>
    </form>
  );
}
