"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { getAuthHref, getCurrentReturnTo } from "@/lib/auth-return-to";
import { whatsappLink } from "@hallomada/shared/providers";
import { Link2, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  FaFacebook,
  FaInstagram,
  FaLinkedin,
  FaWhatsapp,
} from "react-icons/fa";

type ContactProfile = {
  hasContacts?: boolean;
  contactWhatsapp?: string | null;
  contactFacebook?: string | null;
  contactInstagram?: string | null;
  contactLinkedin?: string | null;
  contactOther?: string | null;
};

/** "x.com" for https://www.x.com/rakoto: short enough for a chip. */
function linkLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * "Me contacter": the WhatsApp number and the links a member chose to
 * share. The server only sends them to signed-in members; anonymous visitors
 * get a sign-in prompt when there is something to see.
 */
export function ProfileContacts({
  profile,
  isSignedIn,
}: {
  profile: ContactProfile;
  isSignedIn: boolean;
}) {
  const t = useTranslations("profile.contact");
  const router = useRouter();

  const links: { key: string; href: string; label: string; icon: ReactNode }[] =
    [];
  if (profile.contactWhatsapp) {
    links.push({
      key: "whatsapp",
      href: whatsappLink(profile.contactWhatsapp),
      label: t("whatsapp"),
      icon: <FaWhatsapp className="size-4 text-[#25D366]" />,
    });
  }
  if (profile.contactFacebook) {
    links.push({
      key: "facebook",
      href: profile.contactFacebook,
      label: t("facebook"),
      icon: <FaFacebook className="size-4 text-[#1877F2]" />,
    });
  }
  if (profile.contactInstagram) {
    links.push({
      key: "instagram",
      href: profile.contactInstagram,
      label: t("instagram"),
      icon: <FaInstagram className="size-4 text-[#E4405F]" />,
    });
  }
  if (profile.contactLinkedin) {
    links.push({
      key: "linkedin",
      href: profile.contactLinkedin,
      label: t("linkedin"),
      icon: <FaLinkedin className="size-4 text-[#0A66C2]" />,
    });
  }
  if (profile.contactOther) {
    links.push({
      key: "other",
      href: profile.contactOther,
      label: linkLabel(profile.contactOther),
      icon: <Link2 className="size-4" />,
    });
  }

  if (!isSignedIn) {
    if (!profile.hasContacts) return null;
    return (
      <section className="bg-card lg:rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-3">{t("title")}</h2>
        <div className="flex flex-col gap-3 rounded-lg border border-dashed p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Lock className="size-4 shrink-0" />
            {t("signIn")}
          </p>
          <Button
            size="sm"
            onClick={() =>
              router.push(
                getAuthHref("/login", getCurrentReturnTo(window.location)),
              )
            }
          >
            {t("signInButton")}
          </Button>
        </div>
      </section>
    );
  }

  if (links.length === 0) return null;

  return (
    <section className="bg-card lg:rounded-lg p-6">
      <h2 className="text-xl font-semibold mb-3">{t("title")}</h2>
      <ul className="flex flex-wrap gap-2">
        {links.map((link) => (
          <li key={link.key}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent"
            >
              {link.icon}
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
