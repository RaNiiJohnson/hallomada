import { LegalDocument } from "@/components/legal-document";
import { setRequestLocale } from "next-intl/server";

/** Public page linked from the stores (Google Play requires a deletion URL). */
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalDocument page="deleteAccount" />;
}
