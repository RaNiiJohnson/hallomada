import { mailtoHref } from "@hallomada/shared/email";

export function getListingContactLinks(contact?: {
  phone?: string;
  email?: string;
} | null) {
  return {
    whatsappHref: contact?.phone ? `https://wa.me/${contact.phone.replace(/\D/g, "")}` : null,
    emailHref: mailtoHref(contact?.email),
  };
}
