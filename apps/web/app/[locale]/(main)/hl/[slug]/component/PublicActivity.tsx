"use client";

import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { api } from "@convex/_generated/api";
import { useQuery } from "convex-helpers/react/cache";
import {
  Briefcase,
  ChevronRight,
  Home,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useFormatter, useNow, useTranslations } from "next-intl";

type ActivityKind = "job" | "listing" | "post";

const kindStyles: Record<ActivityKind, { icon: LucideIcon; tile: string }> = {
  job: {
    icon: Briefcase,
    tile: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  },
  listing: {
    icon: Home,
    tile: "bg-green-500/10 text-green-600 dark:text-green-400",
  },
  post: {
    icon: MessageSquare,
    tile: "bg-purple-500/10 text-purple-600 dark:text-purple-400",
  },
};

/** Public profile content deliberately consists only of active resource links. */
export function PublicActivity({ userId }: { userId: string }) {
  const t = useTranslations("profile");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const activity = useQuery(api.me.queries.getPublicActivity, { userId });

  if (activity === undefined) {
    return (
      <section className="bg-card p-6 lg:rounded-lg" aria-hidden="true">
        <Skeleton className="mb-5 h-6 w-40" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </section>
    );
  }

  if (activity.length === 0) return null;

  return (
    <section className="bg-card p-6 lg:rounded-lg">
      <div className="mb-4 flex items-center gap-2">
        <h2 className="text-xl font-semibold">{t("activeContent")}</h2>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {activity.length}
        </span>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {activity.map((item) => {
          const { icon: Icon, tile } = kindStyles[item.kind];
          const price =
            item.price !== undefined
              ? format.number(item.price, {
                  style: "currency",
                  currency: "EUR",
                  maximumFractionDigits: 0,
                })
              : null;
          return (
            <li key={`${item.kind}-${item.href}`} className="min-w-0">
              <Link
                href={item.href}
                className="group flex h-full items-center gap-3 rounded-xl border bg-background/40 p-3 transition-colors hover:border-primary/40 hover:bg-muted/60"
              >
                <div
                  className={cn(
                    "relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg",
                    tile,
                  )}
                >
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  ) : (
                    <Icon className="size-6" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Icon className="size-3.5" />
                    <span className="font-medium">
                      {t(`activityKinds.${item.kind}`)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={new Date(item.createdAt).toISOString()}>
                      {format.relativeTime(item.createdAt, now)}
                    </time>
                  </div>
                  <p className="mt-0.5 truncate font-semibold group-hover:text-primary">
                    {item.title}
                  </p>
                  {(item.subtitle || price) && (
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                      {price && (
                        <span className="font-semibold text-foreground">
                          {item.listingMode === "rent"
                            ? t("pricePerMonth", { price })
                            : price}
                        </span>
                      )}
                      {price && item.subtitle && <span aria-hidden="true">·</span>}
                      {item.subtitle && (
                        <span className="truncate">{item.subtitle}</span>
                      )}
                    </p>
                  )}
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
