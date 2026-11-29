import type { JsonGraphNodeData } from './types';

export function searchJsonGraph(nodes: JsonGraphNodeData[], query: string): string[] {
  const term = query.trim().toLowerCase();
  if (!term) return [];

  const includesTerm = (value: string) => value.toLowerCase().includes(term);
  const matches = new Set<string>();
  for (const { id, title, jsonPath, rows } of nodes) {
    if (includesTerm(title) || includesTerm(jsonPath) || rows.some(
      (row) => includesTerm(row.key) || includesTerm(row.valuePreview) || includesTerm(row.jsonPath),
    )) {
      matches.add(id);
    }
  }
  return [...matches];
}
