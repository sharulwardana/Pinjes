import { route, readJson, ok } from "@/server/api";
import { ownStoreId } from "@/server/policies";
import { createDepositSchema } from "@/features/deposit/schemas";
import { createDepositRequest, getStoreDeposits } from "@/server/services/deposit";

export const GET = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ user }) => {
  const storeId = ownStoreId(user);
  const deposits = await getStoreDeposits(storeId);
  return ok(deposits);
});

export const POST = route({ auth: true, roles: ["STORE_OWNER"] }, async ({ req, user, meta }) => {
  const input = await readJson(req, createDepositSchema);
  const deposit = await createDepositRequest(user, input, meta);
  return ok(deposit);
});
