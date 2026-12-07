/**
 * One selection state shared by the "What would you stock?" cans and the inquiry form.
 * Always kept in canonical catalog order. Independent of consumer picks storage.
 */
export function normalizeSelection(selection: readonly string[], catalog: readonly string[]): string[] {
  return catalog.filter((id) => selection.includes(id));
}

export function toggleFlavor(selection: readonly string[], id: string, catalog: readonly string[]): string[] {
  if (!catalog.includes(id)) return normalizeSelection(selection, catalog);
  const next = selection.includes(id) ? selection.filter((item) => item !== id) : [...selection, id];
  return normalizeSelection(next, catalog);
}

export function selectAllFlavors(catalog: readonly string[]): string[] {
  return [...catalog];
}

export function selectionSummary(count: number, total: number): string {
  if (count === 0) return "No flavors selected";
  if (count === total) return `All ${total} selected`;
  return `${count} of ${total} selected`;
}
