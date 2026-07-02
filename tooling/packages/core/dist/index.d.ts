export interface ShovelLocation {
  file: string;
  line: number;
  column: number;
}

export interface StyleChange {
  property: string;
  value: string;
}

export type EditTarget = "inline" | "className" | "unsupported";

export function parseLocation(sourceAttr: string): ShovelLocation;
export function detectEditTarget(source: string, location: ShovelLocation): EditTarget;
export function applyStyleChange(
  source: string,
  location: ShovelLocation,
  change: StyleChange,
): string;
export function applyStyleChanges(
  source: string,
  location: ShovelLocation,
  changes: StyleChange[],
): string;
export function propertyToTailwindClass(property: string, value: string): string | null;
