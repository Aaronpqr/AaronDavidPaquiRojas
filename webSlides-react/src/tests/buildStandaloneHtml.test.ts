import { describe, expect, it } from '@jest/globals';
import { buildStandaloneHtml, escapeHtml, safeImageUrl } from '../utils/buildStandaloneHtml';
import { makeProject } from './helpers/factories';

const project = makeProject({
  name: 'Proyecto de prueba',
  author: 'Ana',
  topic: 'React',
  slides: [
    { id: 's0', type: 'title', title: 'Portada', text: 'Sub', order: 0 },
    { id: 's1', type: 'content', layout: 'text-only', title: '<script>alert(1)</script>', text: 'Cuerpo', order: 1 },
    { id: 's2', type: 'content', layout: 'text-and-image', title: 'Mixto', text: 'Texto', imageUrl: 'https://example.com/a.png', order: 2 },
    { id: 's3', type: 'content', layout: 'image-only', title: 'Malo', text: '', imageUrl: 'javascript:alert(1)', order: 3 },
  ],
});

describe('buildStandaloneHtml', () => {
  const html = buildStandaloneHtml(project);

  it('genera un documento HTML completo con el nombre como título', () => {
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<title>Proyecto de prueba</title>');
  });

  it('incluye una sección por slide', () => {
    expect((html.match(/<section class="slide /g) ?? []).length).toBe(4);
  });

  it('incluye estilos de impresión para exportar a PDF', () => {
    expect(html).toContain('@media print');
    expect(html).toContain('@page');
  });

  it('muestra autor y tópico en los slides de desarrollo', () => {
    expect(html).toContain('<span>Ana</span>');
    expect(html).toContain('<span>React</span>');
  });

  it('escapa el HTML del contenido del usuario', () => {
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('incluye imágenes http(s) y descarta esquemas peligrosos', () => {
    expect(html).toContain('https://example.com/a.png');
    expect(html).not.toContain('javascript:alert(1)');
  });
});

describe('helpers', () => {
  it('escapeHtml escapa los caracteres especiales', () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
  });

  it('safeImageUrl solo acepta http, https y data:image', () => {
    expect(safeImageUrl('https://a.com/x.png')).toBe('https://a.com/x.png');
    expect(safeImageUrl('data:image/png;base64,AAA')).toContain('data:image/png');
    expect(safeImageUrl('javascript:alert(1)')).toBe('');
    expect(safeImageUrl(undefined)).toBe('');
  });
});
