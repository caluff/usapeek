import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type {
  CatalogPermissionListQuery,
  CatalogPermissionListResponse,
} from "../../../lib/catalog-permission/contracts";
import { readCatalogPermissionStates } from "../../../lib/catalog-permission/read";
import { requireReviewer } from "../../../lib/vendor-onboarding/access";

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, CatalogPermissionListQuery>,
  res: MedusaResponse<CatalogPermissionListResponse>,
) {
  await requireReviewer(req.scope, req.auth_context.actor_id, "read");
  res.setHeader("Cache-Control", "private, no-store");
  const states = await readCatalogPermissionStates(
    req.scope,
    req.validatedQuery.seller_ids,
  );
  // A supervised response alone cannot distinguish a protected replica from
  // a legacy one, or reveal an automatic permission masked until rollback.
  if (states.length === 1) {
    const [state] = states;
    res.setHeader("X-Catalog-Preparation", state.isPreparing ? "active" : "inactive");
    res.setHeader("X-Catalog-Stored-Mode", state.storedMode);
  }
  res.json({ catalog_permissions: states.map(({ permission }) => permission) });
}
