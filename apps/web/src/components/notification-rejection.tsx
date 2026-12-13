"use client";

import { SUPPORT_EMAIL } from "@/lib/site-config";
import type { Doc } from "@convex/_generated/dataModel";
import { useTranslations } from "next-intl";

/**
 * The statement of reasons under a rejection notification: why the
 * publication was refused, the moderator's note, and how to contest it
 * (DSA Art. 17).
 */
export function NotificationRejection({
  notification,
}: {
  notification: Pick<Doc<"notifications">, "rejectionReason" | "rejectionNote">;
}) {
  const t = useTranslations("notifications.rejection");
  if (!notification.rejectionReason) return null;
  return (
    <span className="mt-1 block space-y-0.5 text-xs text-muted-foreground">
      <span className="block font-medium text-foreground/80">
        {t("reason", { reason: t(`reasons.${notification.rejectionReason}`) })}
      </span>
      {notification.rejectionNote ? (
        <span className="block whitespace-pre-line wrap-break-word">
          {notification.rejectionNote}
        </span>
      ) : null}
      <span className="block">{t("appeal", { email: SUPPORT_EMAIL })}</span>
    </span>
  );
}
