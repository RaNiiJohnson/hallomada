import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Ends recruiter access to candidate CVs after the retention window and deletes
// the stored files that nothing else uses.
crons.interval(
  "purge expired application CVs",
  { hours: 24 },
  internal.jobs.applicationCv.purgeExpiredApplicationCvs,
  {},
);

// Ends landlord access to rental dossiers once their access window is over.
// The dossier page reads only `revokedAt`, so this sets how late a link closes.
crons.interval(
  "expire rental dossier access",
  { minutes: 15 },
  internal.rentalFiles.send.expireAccess,
  {},
);

// Takes sublets offline once their last available day has passed.
crons.interval(
  "close ended sublets",
  { hours: 1 },
  internal.listings.mutations.closeEndedSublets,
  {},
);

export default crons;
