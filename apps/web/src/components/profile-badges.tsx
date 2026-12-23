"use client";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { api } from "@convex/_generated/api";
import {
  normalizeProfileBadges,
  type ProfileBadge,
} from "@hallomada/shared/profile-badges";
import { useQuery } from "convex-helpers/react/cache";
import {
  Briefcase,
  House,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

const BADGE_STYLES: Record<ProfileBadge, { icon: LucideIcon; className: string }> = {
  service_provider: {
    icon: Sparkles,
    className: "bg-primary/10 text-primary",
  },
  employer_hiring: {
    icon: Briefcase,
    className: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  },
  family_hiring: {
    icon: Users,
    className: "bg-rose-500/15 text-rose-700 dark:text-rose-400",
  },
  apartment_available: {
    icon: House,
    className: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
  },
};

/**
 * The badges a member ticked on their profile ("Mon employeur recrute"…).
 * `compact` shows icons only, with the label on hover or focus, for use next
 * to a name in the community and on job offers.
 */
export function ProfileBadgeList({
  badges,
  compact = false,
  className,
}: {
  badges: readonly string[] | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("common.profileBadges");
  const shown = normalizeProfileBadges(badges);
  if (shown.length === 0) return null;

  if (!compact) {
    return (
      <ul
        aria-label={t("label")}
        className={cn("flex flex-wrap items-center gap-2", className)}
      >
        {shown.map((badge) => {
          const { icon: Icon, className: tone } = BADGE_STYLES[badge];
          return (
            <li
              key={badge}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium",
                tone,
              )}
            >
              <Icon className="size-4" aria-hidden />
              {t(badge)}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <TooltipProvider delayDuration={150}>
      <span
        role="list"
        aria-label={t("label")}
        className={cn("inline-flex shrink-0 items-center gap-1 align-middle", className)}
      >
        {shown.map((badge) => {
          const { icon: Icon, className: tone } = BADGE_STYLES[badge];
          return (
            <Tooltip key={badge}>
              <TooltipTrigger asChild>
                <span
                  role="listitem"
                  tabIndex={0}
                  className={cn(
                    "inline-flex cursor-help items-center rounded-full p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                    tone,
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                  <span className="sr-only">{t(badge)}</span>
                </span>
              </TooltipTrigger>
              <TooltipContent>{t(badge)}</TooltipContent>
            </Tooltip>
          );
        })}
      </span>
    </TooltipProvider>
  );
}

/** Same badges, loaded by member id, where only the author's id is at hand. */
export function UserProfileBadges({
  userId,
  compact = true,
  className,
}: {
  userId: string | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  const badges = useQuery(
    api.auth.users.getPublicBadges,
    userId ? { userId } : "skip",
  );
  return <ProfileBadgeList badges={badges} compact={compact} className={className} />;
}
