import { cardVariants, type CardVariant, type CardVariantDetail } from "@/types/cards";

const variantLabels: Record<(typeof cardVariants)[number], string> = {
  normal: "Normal",
  holo: "Holo",
  "reverse holo": "Reverse Holo",
  promo: "Promo",
  other: "Other / Manual"
};

const confidenceRank = {
  high: 3,
  medium: 2,
  low: 1
};

export function getVariantLabel(variant: string) {
  const normalizedVariant = normalizeVariant(variant);
  const canonicalLabel = variantLabels[normalizedVariant as (typeof cardVariants)[number]];

  return canonicalLabel ?? titleCase(variant);
}

export function normalizeVariant(variant: string) {
  return variant.trim().toLowerCase().replaceAll("-", " ");
}

export function getManualVariantDetail(): CardVariantDetail {
  return {
    value: "other",
    label: variantLabels.other,
    source: "manual",
    confidence: "high",
    note: "Use this when the external data is uncertain or your card has a special finish."
  };
}

export function dedupeVariantDetails(details: CardVariantDetail[]) {
  const detailsByValue = new Map<string, CardVariantDetail>();

  details.forEach((detail) => {
    const key = normalizeVariant(detail.value);
    const existingDetail = detailsByValue.get(key);

    if (!existingDetail || confidenceRank[detail.confidence] > confidenceRank[existingDetail.confidence]) {
      detailsByValue.set(key, {
        ...detail,
        value: normalizeVariant(detail.value),
        label: detail.label || getVariantLabel(detail.value)
      });
    }
  });

  return Array.from(detailsByValue.values()).sort(compareVariantDetails);
}

export function getVariantValues(details: CardVariantDetail[]) {
  return dedupeVariantDetails(details).map((detail) => detail.value);
}

export function titleCase(value: string) {
  return value
    .split(/[\s_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function compareVariantDetails(first: CardVariantDetail, second: CardVariantDetail) {
  const firstIndex = getVariantIndex(first.value);
  const secondIndex = getVariantIndex(second.value);

  if (firstIndex !== secondIndex) {
    return firstIndex - secondIndex;
  }

  return first.label.localeCompare(second.label, undefined, {
    numeric: true,
    sensitivity: "base"
  });
}

function getVariantIndex(variant: CardVariant) {
  const index = cardVariants.findIndex((knownVariant) => knownVariant === normalizeVariant(variant));

  return index === -1 ? cardVariants.length : index;
}
