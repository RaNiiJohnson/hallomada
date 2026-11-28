import { redirect } from "@/i18n/navigation";
import { api } from "@convex/_generated/api";
import { getLocale } from "next-intl/server";
import { cache } from "react";
import { fetchAuthQuery, isAuthenticated } from "./auth-server";

/**
 * Server-side admin check for admin routes that render content on the server,
 * such as the internal docs. The client `AdminGuard` alone is not enough: the
 * server-rendered children are already in the HTML before it redirects.
 *
 * Call it in every layout and page that renders admin content, not only in the
 * admin layout: on client navigation Next.js may render a page without
 * rendering the layouts above it again.
 */
export const requireAdmin = cache(async () => {
  if (await isAuthenticated()) {
    const user = await fetchAuthQuery(api.auth.auth.getCurrentUser, {});
    if (user?.role === "admin") return;
  }
  redirect({ href: "/", locale: await getLocale() });
});
