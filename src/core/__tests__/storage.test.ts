import { describe, expect, it } from 'vitest';
import { createDefaultDocument } from '../defaults';
import {
  STORAGE_KEY,
  loadDocument,
  parseImportedDocument,
  saveDocument,
  serializeDocument,
  validateDocument,
} from '../storage';

describe('core/storage', () => {
  it('returns default document when storage is empty or corrupted', () => {
    const emptyStorage = { getItem: () => null };
    const doc = loadDocument(emptyStorage);
    expect(doc.version).toBe(1);
    expect(doc.activeMode).toBe('json-crack');
    expect(doc.flowCanvas.nodes.length).toBeGreaterThan(0);

    const corruptStorage = { getItem: () => '{broken json' };
    const recovered = loadDocument(corruptStorage);
    expect(recovered.version).toBe(1);
    expect(recovered.name).toBe('Cloud Architecture Workbench');
  });

  it('persists and reloads document round-trip', () => {
    const map = new Map<string, string>();
    const memoryStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };

    const doc = createDefaultDocument();
    doc.name = 'Payments Platform';
    doc.activeMode = 'mermaid-studio';
    doc.mermaidStudio.look = 'handDrawn';

    expect(saveDocument(doc, memoryStorage)).toBe(true);
    expect(map.has(STORAGE_KEY)).toBe(true);

    const loaded = loadDocument(memoryStorage);
    expect(loaded.name).toBe('Payments Platform');
    expect(loaded.activeMode).toBe('mermaid-studio');
    expect(loaded.mermaidStudio.look).toBe('handDrawn');
  });

  it('validates imported project JSON and drops dangling edges', () => {
    const doc = createDefaultDocument();
    doc.name = 'Imported Project';
    doc.flowCanvas.edges.push({
      id: 'dangling',
      source: 'non-existent',
      target: 'client-1',
    });

    const parsed = parseImportedDocument(serializeDocument(doc));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.document.name).toBe('Imported Project');
      expect(parsed.document.flowCanvas.edges.some((e) => e.id === 'dangling')).toBe(false);
    }
  });

  it('rejects unsupported version or malformed JSON', () => {
    expect(validateDocument({ version: 99 })).toBeNull();
    const badVersion = parseImportedDocument(JSON.stringify({ version: 2 }));
    expect(badVersion.ok).toBe(false);

    const badJson = parseImportedDocument('not-json');
    expect(badJson.ok).toBe(false);
  });
});
