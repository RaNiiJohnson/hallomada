"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  REJECTION_REASONS,
  type RejectionReason,
} from "@convex/publicationModerationValues";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

const NOTE_MAX_LENGTH = 1_000;

export type Rejection = { reason: RejectionReason; note?: string };

type RejectPublicationDialogProps = {
  // The publication being rejected; null keeps the dialog closed.
  title: string | null;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: (rejection: Rejection) => void;
};

/**
 * Asks the admin why a publication is rejected. The author receives the
 * reason in the rejection notification (DSA Art. 17 statement of reasons).
 *
 * Render it with a `key` per publication so each one starts blank. The
 * parent closes it (title null) once the rejection is saved, so a failed
 * save keeps what the admin typed.
 */
export function RejectPublicationDialog({
  title,
  submitting,
  onCancel,
  onConfirm,
}: RejectPublicationDialogProps) {
  const t = useTranslations("admin.moderation.rejectDialog");
  const reasonT = useTranslations("notifications.rejection.reasons");
  const [reason, setReason] = useState<RejectionReason | "">("");
  const [note, setNote] = useState("");
  const trimmedNote = note.trim();
  const canConfirm =
    reason !== "" && (reason !== "other" || trimmedNote.length > 0);

  return (
    <Dialog
      open={title !== null}
      onOpenChange={(open) => {
        if (!open && !submitting) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-break-word">
            {t("title", { title: title ?? "" })}
          </DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rejection-reason">
              {t("reasonLabel")}
            </label>
            <Select
              value={reason}
              onValueChange={(value) => setReason(value as RejectionReason)}
            >
              <SelectTrigger id="rejection-reason" className="w-full">
                <SelectValue placeholder={t("reasonLabel")} />
              </SelectTrigger>
              <SelectContent>
                {REJECTION_REASONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {reasonT(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="rejection-note">
              {t("noteLabel")}{" "}
              <span className="font-normal text-muted-foreground">
                ({reason === "other" ? t("noteRequired") : t("noteOptional")})
              </span>
            </label>
            <Textarea
              id="rejection-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={NOTE_MAX_LENGTH}
              rows={4}
              placeholder={t("notePlaceholder")}
            />
            <p className="text-right text-xs text-muted-foreground">
              {note.length}/{NOTE_MAX_LENGTH}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={submitting}
            onClick={onCancel}
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canConfirm || submitting}
            className="gap-2"
            onClick={() => {
              if (reason === "") return;
              onConfirm({
                reason,
                ...(trimmedNote ? { note: trimmedNote } : {}),
              });
            }}
          >
            {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
