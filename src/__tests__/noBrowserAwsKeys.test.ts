import { describe, expect, it } from 'vitest';

// Vite writes every VITE_ variable into the public JavaScript, so a key the
// browser code reads is a key every visitor has.
const sources = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('browser code', () => {
  it('reads no AWS keys and calls no AWS service directly', () => {
    const files = Object.entries(sources).filter(([path]) => !path.includes('.test.'));
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter(([, code]) => /VITE_\w*(ACCESS_KEY|SECRET)|@aws-sdk\//.test(code)).map(([path]) => path);
    expect(offenders).toEqual([]);
  });
});
