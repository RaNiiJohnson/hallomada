import { v, type Infer } from "convex/values";

/**
 * Why an admin rejected a job offer, listing or provider page. The author
 * receives it in the rejection notification: the DSA (Art. 17) requires a
 * statement of reasons for every moderation decision. Each reason maps to a
 * rule of the terms of use.
 */
export const REJECTION_REASONS = [
  "incomplete",
  "misleading",
  "discriminatory",
  "prohibited",
  "spam",
  "off_topic",
  "other",
] as const;

export const rejectionReasonValidator = v.union(
  v.literal("incomplete"),
  v.literal("misleading"),
  v.literal("discriminatory"),
  v.literal("prohibited"),
  v.literal("spam"),
  v.literal("off_topic"),
  v.literal("other"),
);

export type RejectionReason = Infer<typeof rejectionReasonValidator>;

export const rejectionValidator = v.object({
  reason: rejectionReasonValidator,
  // Free text for the author. Required when the reason is "other".
  note: v.optional(v.string()),
});
