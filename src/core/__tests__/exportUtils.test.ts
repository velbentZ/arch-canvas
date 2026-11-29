import { describe, expect, it } from 'vitest';
import { sanitizeFilename } from '../exportUtils';

describe('core/exportUtils', () => {
  it('sanitizes arbitrary project names into safe filenames', () => {
    expect(sanitizeFilename('Cloud Architecture Workbench')).toBe('cloud-architecture-workbench');
    expect(sanitizeFilename('  API / v2.0 (Prod)  ')).toBe('api-v2-0-prod');
    expect(sanitizeFilename('!!!', 'fallback')).toBe('fallback');
  });
});
