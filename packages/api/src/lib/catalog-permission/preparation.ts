import type { MedusaContainer } from "@medusajs/framework/types";
import { onboardingService } from "../vendor-onboarding/access";

// The application ID is known before approval. Its warehouse claim is recorded
// before the seller opens and cannot be changed through the vendor profile.
export async function catalogPreparationSellers(
  container: MedusaContainer,
  sellerIds: string[],
) {
  const applications = process.env.CATALOG_PREPARATION_APPLICATION_IDS
    ?.split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!applications?.length || !sellerIds.length) return new Set<string>();

  const claims = await onboardingService(container).listVendorWarehouses(
    { seller_id: sellerIds, application_id: applications },
    { select: ["seller_id"], take: sellerIds.length },
  );
  return new Set(claims.map(({ seller_id }) => seller_id));
}
