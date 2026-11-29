import { describe, expect, it } from 'vitest';
import {
  MERMAID_TEMPLATES,
  getMermaidTemplateById,
  type MermaidDiagramCategory,
} from '../templates';

const VALID_HEADERS = ['flowchart', 'sequenceDiagram', 'erDiagram', 'stateDiagram-v2'];
const ALL_CATEGORIES: readonly MermaidDiagramCategory[] = [
  'architecture',
  'sequence',
  'er',
  'state',
  'c4',
];

describe('MERMAID_TEMPLATES', () => {
  it('ships at least five templates with unique ids', () => {
    expect(MERMAID_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    const ids = MERMAID_TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('represents every diagram category', () => {
    const categories = new Set(MERMAID_TEMPLATES.map((template) => template.category));
    for (const category of ALL_CATEGORIES) {
      expect(categories.has(category)).toBe(true);
    }
  });

  it.each(MERMAID_TEMPLATES)('gives $id a name, description, and valid header', (template) => {
    expect(template.name.trim().length).toBeGreaterThan(0);
    expect(template.description.trim().length).toBeGreaterThan(0);
    expect(template.code.trim().length).toBeGreaterThan(0);
    const header = template.code.trim().split(/\s+/)[0];
    expect(VALID_HEADERS).toContain(header);
  });
});

describe('getMermaidTemplateById', () => {
  it('returns the microservices template by id', () => {
    const template = getMermaidTemplateById('microservices');
    expect(template).toBeDefined();
    expect(template?.id).toBe('microservices');
    expect(template?.category).toBe('architecture');
    expect(template?.code.startsWith('flowchart LR')).toBe(true);
  });

  it('returns undefined for unknown or empty ids', () => {
    expect(getMermaidTemplateById('does-not-exist')).toBeUndefined();
    expect(getMermaidTemplateById('')).toBeUndefined();
  });
});
