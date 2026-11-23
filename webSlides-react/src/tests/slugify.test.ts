import { describe, expect, it } from '@jest/globals';
import { slugify } from '../utils/slugify';

describe('slugify', () => {
  it('quita tildes y espacios', () => {
    expect(slugify('Mi Presentación')).toBe('mi-presentacion');
    expect(slugify('Programación Web 2026')).toBe('programacion-web-2026');
  });

  it('usa un nombre por defecto si queda vacío', () => {
    expect(slugify('¡¡¡')).toBe('presentacion');
  });
});
