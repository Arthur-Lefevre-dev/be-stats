import {
  type CategoryReference,
  type EntityReference,
  type NormalizedObservation,
} from "./schema";

export interface ReferenceTables {
  entities: EntityReference[];
  categories: CategoryReference[];
}

export type CategoryLabelsByCode = Record<
  string,
  Partial<Record<"nl" | "en" | "de", string>>
>;

export function buildReferenceTables(
  observations: NormalizedObservation[],
  categoryLabelsByCode: CategoryLabelsByCode = {},
): ReferenceTables {
  const entities = new Map<string, EntityReference>();
  const categories = new Map<string, CategoryReference>();
  const hasWalloniaData = observations.some(
    (observation) => observation.source === "iweps",
  );

  if (hasWalloniaData) {
    entities.set("BE-WAL", {
      entityId: "BE-WAL",
      entityName: "Région wallonne",
      entityType: "region",
      source: "iweps",
      sourceUrl: "https://opendata.iweps.be/statdcat-ap/walstat",
    });
  }

  for (const observation of observations) {
    const parentEntityId =
      observation.source === "iweps" ? "BE-WAL" : undefined;
    const entity: EntityReference = {
      entityId: observation.entityId,
      entityName: observation.entityName ?? observation.entityId,
      entityType: observation.entityType,
      niCode: observation.niCode,
      parentEntityId,
      source: observation.source,
      sourceUrl: observation.sourceUrl,
    };
    const existingEntity = entities.get(entity.entityId);

    if (
      existingEntity &&
      (existingEntity.entityName !== entity.entityName ||
        existingEntity.entityType !== entity.entityType ||
        existingEntity.niCode !== entity.niCode)
    ) {
      throw new Error(
        `Conflicting reference data for entity ${entity.entityId}.`,
      );
    }

    entities.set(entity.entityId, existingEntity ?? entity);

    const categoryId = [
      observation.source,
      observation.sourceIndicatorId ?? observation.category,
      observation.category,
      observation.subcategory ?? "",
    ].join(":");
    const category: CategoryReference = {
      categoryId,
      flow: observation.flow,
      source: observation.source,
      sourceCode: observation.category,
      sourceIndicatorId: observation.sourceIndicatorId,
      subcategory: observation.subcategory,
      labels: {
        fr: observation.categoryLabel,
        ...categoryLabelsByCode[observation.category],
      },
    };
    const existingCategory = categories.get(categoryId);

    if (
      existingCategory &&
      (existingCategory.labels.fr !== category.labels.fr ||
        existingCategory.flow !== category.flow)
    ) {
      throw new Error(
        `Conflicting reference data for category ${categoryId}.`,
      );
    }

    categories.set(categoryId, existingCategory ?? category);
  }

  for (const entity of entities.values()) {
    if (
      entity.parentEntityId &&
      !entities.has(entity.parentEntityId)
    ) {
      throw new Error(
        `Missing parent entity ${entity.parentEntityId} for ${entity.entityId}.`,
      );
    }
  }

  return {
    entities: [...entities.values()],
    categories: [...categories.values()],
  };
}
