import { throwForbidden } from "../utils/errors";
import type { createAuth } from "./auth";

/**
 * Refuses to demote or delete an administrator when they are the only one
 * left. Must be called with an administrator's headers: Better Auth only lets
 * administrators list users.
 */
export async function assertAnotherAdministratorRemains(
  auth: ReturnType<typeof createAuth>,
  headers: Headers,
) {
  const administrators = await auth.api.listUsers({
    query: {
      limit: 1,
      offset: 0,
      filterField: "role",
      filterValue: "admin",
      filterOperator: "eq",
    },
    headers,
  });

  if (administrators.total <= 1) {
    throwForbidden("The last administrator cannot be demoted or deleted.");
  }
}
