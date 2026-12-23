import { describe, expect, it } from 'vitest';
import { safeReturnPath } from './mrfqy-path';

describe('safeReturnPath', () => {
  it('keeps paths on this site', () => {
    expect(safeReturnPath('/websites')).toBe('/websites');
    expect(safeReturnPath('/websites/abc?range=7d#top')).toBe('/websites/abc?range=7d#top');
  });

  it('refuses other sites and tricks', () => {
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '\\\\evil.example',
      'javascript:alert(1)',
      'websites',
      '',
      null,
      undefined,
      `/${'a'.repeat(600)}`,
    ]) {
      expect(safeReturnPath(bad as string)).toBeUndefined();
    }
  });
});
