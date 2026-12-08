"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { getConvexErrorCode } from "@/lib/convex-error";
import { api } from "@convex/_generated/api";
import { useAction } from "convex/react";
import { Loader2, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";

export function DeleteAccountDialog() {
  const t = useTranslations("me.profile.deleteAccount");
  const deleteMyAccount = useAction(api.auth.accountDeletion.deleteMyAccount);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const inFlight = useRef(false);

  async function handleDelete() {
    if (inFlight.current) return;
    inFlight.current = true;
    setIsPending(true);
    try {
      await deleteMyAccount({});
    } catch (error) {
      toast.error(
        getConvexErrorCode(error) === "FORBIDDEN"
          ? t("lastAdminError")
          : t("errorToast"),
      );
      inFlight.current = false;
      setIsPending(false);
      return;
    }

    // The server already removed the session; this only clears local state.
    await authClient.signOut().catch(() => undefined);
    toast.success(t("successToast"));
    router.replace("/");
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => !isPending && setOpen(nextOpen)}
    >
      <DialogTrigger asChild>
        <Button className="min-h-11 rounded-full" variant="destructive">
          <Trash2 className="size-4" />
          {t("trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{t("itemContent")}</li>
          <li>{t("itemCommunities")}</li>
          <li>{t("itemFiles")}</li>
        </ul>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() => setOpen(false)}
          >
            {t("cancel")}
          </Button>
          <Button
            variant="destructive"
            disabled={isPending}
            onClick={handleDelete}
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            {isPending ? t("pending") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
