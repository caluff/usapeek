import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { catalogPreparationApplicationIds } from "../../../../lib/catalog-permission/preparation";
import { onboardingHttp } from "../../../../lib/vendor-onboarding/http";
import { adminApplicationResponse } from "../../../../lib/vendor-onboarding/views";
import type { AdminApplicationResponse } from "../../../../lib/vendor-onboarding/schemas";
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse<AdminApplicationResponse>) {
  return onboardingHttp(res, async () => {
    const result = await adminApplicationResponse(req.scope, req.auth_context.actor_id, req.params.id);
    // Before approval there is no seller or warehouse to inspect yet.
    const configured = catalogPreparationApplicationIds().includes(result.application.id);
    res.setHeader("X-Catalog-Preparation-Configured", configured ? "yes" : "no");
    return res.json(result);
  });
}
