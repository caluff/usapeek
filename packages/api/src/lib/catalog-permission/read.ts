import { randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { CATALOG_PERMISSION_MODULE } from "../../modules/catalog-permission";
import type CatalogPermissionService from "../../modules/catalog-permission/service";
import type { CatalogPermissionDTO } from "./contracts";
import { catalogPreparationSellers } from "./preparation";

export async function readCatalogPermissionStates(
  container: MedusaContainer,
  sellerIds: string[],
) {
  const ids = [...new Set(sellerIds)];
  const service = container.resolve<CatalogPermissionService>(
    CATALOG_PERMISSION_MODULE,
  );
  const records = ids.length
    ? await service.listSellerCatalogPermissions(
        { seller_id: ids },
        { take: ids.length },
      )
    : [];
  const modes = new Map(
    records.map((record) => [record.seller_id, record.mode]),
  );
  const preparing = await catalogPreparationSellers(container, ids);
  return ids.map((seller_id) => {
    const storedMode = modes.get(seller_id) ?? "supervised";
    const isPreparing = preparing.has(seller_id);
    const permission: CatalogPermissionDTO = {
      seller_id,
      mode: isPreparing ? "supervised" : storedMode,
    };
    return { permission, storedMode, isPreparing };
  });
}

export async function readCatalogPermission(
  container: MedusaContainer,
  sellerId: string,
): Promise<CatalogPermissionDTO> {
  return (await readCatalogPermissionStates(container, [sellerId]))[0]!.permission;
}

export function catalogPermissionLock(sellerId: string) {
  return {
    key: `seller-catalog-permission:${sellerId}`,
    ownerId: randomUUID(),
    timeout: 30,
    ttl: 120,
  };
}
