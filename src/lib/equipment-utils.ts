export const EQUIPMENT_DIVISIONS: string[] = [
  "Bioprocess & Fermentation",
  "Analytical Instrumentation",
  "Microscopy & Cell Imaging",
  "Molecular Biology & Electrophoresis",
  "Centrifugation & Incubation",
  "Sterilization & Cleanroom",
  "Photobioreactors & Pilot Systems",
];

export const CHEMICAL_DIVISIONS: string[] = [
  "Culture Media & Broths",
  "Buffers & Analytical Salts",
  "Fine Chemicals & Solvents",
  "Enzymes & Biochemical Substrates",
  "Antibiotics & Selective Agents",
  "Stains, Dyes & Indicators",
  "Molecular Biology Reagents",
];

export function isChemicalItem(
  category: string,
  specifications?: unknown
): boolean {
  if (
    specifications &&
    typeof specifications === "object" &&
    !Array.isArray(specifications)
  ) {
    const itemType = (specifications as Record<string, unknown>)._itemType;
    if (itemType === "CHEMICAL") return true;
    if (itemType === "EQUIPMENT") return false;
  }

  const lower = (category || "").toLowerCase();
  return (
    lower.includes("chemical") ||
    lower.includes("reagent") ||
    lower.includes("media") ||
    lower.includes("broth") ||
    lower.includes("buffer") ||
    lower.includes("solvent") ||
    lower.includes("enzyme") ||
    lower.includes("antibiotic") ||
    lower.includes("stain") ||
    lower.includes("dye") ||
    lower.includes("salt") ||
    lower.includes("acid") ||
    lower.includes("substrate") ||
    lower.includes("consumable") ||
    CHEMICAL_DIVISIONS.some((d) => d.toLowerCase() === lower)
  );
}
