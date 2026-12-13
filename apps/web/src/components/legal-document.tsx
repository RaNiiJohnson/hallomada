import {
  LEGAL_OPERATOR,
  SUPPORT_EMAIL,
  fillLegalPlaceholders,
} from "@/lib/site-config";
import { getTranslations } from "next-intl/server";

type Page = "privacy" | "terms" | "notice" | "contact" | "deleteAccount";

type LegalSection = { h: string; p?: string | string[]; items?: string[] };

export async function LegalDocument({ page }: { page: Page }) {
  const t = await getTranslations("legal");
  const sections =
    page === "contact"
      ? []
      : (t.raw(`${page}.sections`) as LegalSection[]).map(fillSection);

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold">{t(`${page}.title`)}</h1>
      <p
        role="note"
        className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm"
      >
        {t("provisional")}
      </p>
      {page === "contact" ? (
        <section className="space-y-3">
          <p>{t("contact.intro")}</p>
          <p>
            <span className="font-semibold">{t("contact.emailLabel")} : </span>
            <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
              {SUPPORT_EMAIL}
            </a>
          </p>
          <p className="text-sm text-muted-foreground">
            {t("contact.responseTime")}
          </p>
        </section>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("updated")}</p>
          {page === "notice" && (
            <section className="space-y-2">
              <h2 className="text-xl font-semibold">
                {t("notice.operator.h")}
              </h2>
              <p>{t("notice.operator.intro")}</p>
              <address className="not-italic">
                {LEGAL_OPERATOR.name}
                <br />
                {LEGAL_OPERATOR.address}
              </address>
              <p>
                <span className="font-semibold">
                  {t("notice.operator.email")}{" "}
                </span>
                <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
                  {SUPPORT_EMAIL}
                </a>
              </p>
              {LEGAL_OPERATOR.phone && (
                <p>
                  <span className="font-semibold">
                    {t("notice.operator.phone")}{" "}
                  </span>
                  <a
                    className="underline"
                    href={`tel:${LEGAL_OPERATOR.phone.replace(/\s/g, "")}`}
                  >
                    {LEGAL_OPERATOR.phone}
                  </a>
                </p>
              )}
            </section>
          )}
          {sections.map((section, i) => (
            <section key={i} className="space-y-2">
              <h2 className="text-xl font-semibold">{section.h}</h2>
              {(Array.isArray(section.p) ? section.p : section.p ? [section.p] : []).map(
                (paragraph, j) => (
                  <p key={j}>{paragraph}</p>
                ),
              )}
              {section.items && (
                <ul className="list-disc space-y-1 pl-6">
                  {section.items.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
    </article>
  );
}

function fillSection(section: LegalSection): LegalSection {
  return {
    h: fillLegalPlaceholders(section.h),
    p: Array.isArray(section.p)
      ? section.p.map(fillLegalPlaceholders)
      : section.p && fillLegalPlaceholders(section.p),
    items: section.items?.map(fillLegalPlaceholders),
  };
}
