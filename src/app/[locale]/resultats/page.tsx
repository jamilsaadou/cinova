import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPublishedResults } from "@/lib/deliberation";
import { parsePrizes } from "@/lib/prizes";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Reveal } from "@/components/Reveal";
import { IconTrophy, IconSpark } from "@/components/icons";

export const metadata: Metadata = { title: "Résultats" };
export const dynamic = "force-dynamic";

export default async function ResultatsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const data = await getPublishedResults();
  const t = await getTranslations("resultats");
  const tRegions = await getTranslations("regions");
  const tPrizes = await getTranslations("prizes");

  return (
    <>
      <Header />
      <main className="flex-1">
        <section className="bg-cream">
          <div className="mx-auto max-w-5xl px-5 py-20">
            <Reveal className="max-w-2xl">
              <p className="eyebrow text-accent-600">{t("eyebrow")}</p>
              <h1 className="font-display mt-3 text-3xl font-bold text-forest sm:text-4xl">{t("title")}</h1>
              <p className="mt-4 leading-relaxed text-muted">{t("subtitle")}</p>
            </Reveal>

            {!data.published ? (
              <Reveal delay={80} className="mt-12">
                <div className="rounded-2xl border border-sand bg-cream-50 p-10 text-center">
                  <IconTrophy className="mx-auto h-10 w-10 text-sage" />
                  <p className="mt-4 text-lg font-semibold text-forest-700">{t("notYetTitle")}</p>
                  <p className="mt-1 text-muted">{t("notYet")}</p>
                </div>
              </Reveal>
            ) : (
              <div className="mt-12 space-y-10">
                {data.groups.map((g) => (
                  <Reveal key={g.code ?? "none"}>
                    <h2 className="font-display mb-4 text-xl font-semibold text-forest-700">
                      {g.winners[0]?.challenge?.title ?? g.finalists[0]?.challenge?.title ?? t("noChallenge")}
                    </h2>

                    {g.winners.length > 0 && (
                      <div className="mb-4 grid gap-3 sm:grid-cols-2">
                        {g.winners.map((w) => (
                          <div key={w.id} className="flex items-center gap-3 rounded-2xl border border-green/40 bg-green/5 p-5">
                            <IconTrophy className="h-7 w-7 flex-none text-green" />
                            <div>
                              <p className="font-display font-semibold text-forest-700">{w.name}</p>
                              <p className="text-sm text-muted">
                                {t("winner")}{w.region ? ` · ${tRegions(w.region)}` : ""}
                              </p>
                              {parsePrizes(w.specialPrizes).length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {parsePrizes(w.specialPrizes).map((code) => (
                                    <span key={code} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent-600">
                                      {tPrizes(`items.${code}`)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {g.finalists.length > 0 && (
                      <div className="grid gap-3 sm:grid-cols-3">
                        {g.finalists.map((f) => (
                          <div key={f.id} className="flex items-center gap-2.5 rounded-xl border border-sand bg-cream-50 p-4">
                            <IconSpark className="h-5 w-5 flex-none text-accent-600" />
                            <div>
                              <p className="font-medium text-forest-700">{f.name}</p>
                              <p className="text-xs text-muted">
                                {t("finalist")}{f.region ? ` · ${tRegions(f.region)}` : ""}
                              </p>
                              {parsePrizes(f.specialPrizes).map((code) => (
                                <span key={code} className="mr-1 mt-1 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent-600">
                                  {tPrizes(`items.${code}`)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </Reveal>
                ))}

                {data.groups.length === 0 && (
                  <div className="rounded-2xl border border-sand bg-cream-50 p-10 text-center text-muted">
                    {t("empty")}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
