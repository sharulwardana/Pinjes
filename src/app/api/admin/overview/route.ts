import { route, ok } from "@/server/api";
import { getAdminOverview, getManagedStores } from "@/server/services/admin";

export const GET = route({ auth: true, roles: ["ADMIN"] }, async () => {
  const [overview, stores] = await Promise.all([getAdminOverview(), getManagedStores()]);
  return ok({ overview, stores });
});
