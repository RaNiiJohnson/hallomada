import {
  effectiveProfileBadges,
  PROFILE_CONTACT_FIELDS,
} from "@hallomada/shared/profile-badges";
import { v, type Infer } from "convex/values";
import type { Doc } from "./_generated/dataModel";

export const publicUserValidator = v.object({
  _id: v.string(),
  name: v.string(),
  image: v.optional(v.union(v.null(), v.string())),
  coverImage: v.optional(v.union(v.null(), v.string())),
  slug: v.optional(v.union(v.null(), v.string())),
  headline: v.optional(v.union(v.null(), v.string())),
  bio: v.optional(v.union(v.null(), v.string())),
  city: v.optional(v.union(v.null(), v.string())),
  country: v.optional(v.union(v.null(), v.string())),
  industry: v.optional(v.union(v.null(), v.string())),
  roles: v.optional(v.union(v.null(), v.array(v.string()))),
  company: v.optional(v.union(v.null(), v.string())),
  field: v.optional(v.union(v.null(), v.string())),
  skills: v.optional(v.union(v.null(), v.array(v.string()))),
  experienceYears: v.optional(v.union(v.null(), v.number())),
  arrivalDate: v.optional(v.union(v.null(), v.number())),
  journey: v.optional(v.union(v.null(), v.array(v.string()))),
  status: v.optional(v.union(v.null(), v.string())),
  isServiceProvider: v.optional(v.union(v.null(), v.boolean())),
  badges: v.optional(v.array(v.string())),
  contactWhatsapp: v.optional(v.union(v.null(), v.string())),
  contactFacebook: v.optional(v.union(v.null(), v.string())),
  contactInstagram: v.optional(v.union(v.null(), v.string())),
  contactLinkedin: v.optional(v.union(v.null(), v.string())),
  contactOther: v.optional(v.union(v.null(), v.string())),
  hasContacts: v.optional(v.boolean()),
  // Every profile is public now. Kept, always true, because app builds
  // released before that still read it.
  isPublic: v.optional(v.boolean()),
  email: v.optional(v.string()),
  userType: v.optional(v.union(v.null(), v.string())),
  hasCv: v.optional(v.boolean()),
});

export type PublicUser = Infer<typeof publicUserValidator>;

/**
 * The only projection allowed to cross the Better Auth component boundary.
 * System, moderation, session and R2 object-key fields are deliberately absent.
 * Every profile is public: anyone sees the full profile, except the contact
 * links (signed-in members only) and the email and CV state (owner only).
 */
export function projectPublicUser(
  user: Doc<"user">,
  options: { viewerId?: string | null } = {},
): PublicUser {
  const isOwner = options.viewerId === user._id;
  // Contact links are only for signed-in members, so bots cannot harvest
  // WhatsApp numbers. Anyone learns whether there is something to see behind
  // "Sign in".
  const canSeeContacts = Boolean(options.viewerId);
  const hasContacts = PROFILE_CONTACT_FIELDS.some((field) =>
    Boolean(user[field]),
  );

  return {
    _id: user._id,
    name: user.name,
    slug: user.slug,
    isPublic: true,
    image: user.image,
    coverImage: user.coverImage,
    headline: user.headline,
    bio: user.bio,
    city: user.city,
    country: user.country,
    industry: user.industry,
    roles: user.roles,
    company: user.company,
    field: user.field,
    skills: user.skills,
    experienceYears: user.experienceYears,
    arrivalDate: user.arrivalDate,
    journey: user.journey,
    status: user.status,
    isServiceProvider: user.isServiceProvider,
    userType: user.userType,
    badges: effectiveProfileBadges(user),
    hasContacts,
    ...(canSeeContacts
      ? {
          contactWhatsapp: user.contactWhatsapp,
          contactFacebook: user.contactFacebook,
          contactInstagram: user.contactInstagram,
          contactLinkedin: user.contactLinkedin,
          contactOther: user.contactOther,
        }
      : {}),
    ...(isOwner ? { email: user.email, hasCv: Boolean(user.cv) } : {}),
  };
}
