import { describe, expect, it } from '@jest/globals';
import { HtmlExporter } from '../infrastructure/HtmlExporter';
import { OdpExporterAdapter } from '../infrastructure/OdpExporterAdapter';
import { PptxExporterAdapter } from '../infrastructure/PptxExporterAdapter';
import type { IExporter } from '../models/ports/IExporter';
import { makeProject } from './helpers/factories';

describe('HtmlExporter', () => {
  it('genera un Blob HTML no vacío', async () => {
    const exporter: IExporter = new HtmlExporter();
    const blob = await exporter.export(makeProject());

    expect(exporter.extension).toBe('html');
    expect(blob.type).toContain('text/html');
    expect(blob.size).toBeGreaterThan(0);
  });
});

describe('adaptadores simulados (stubs)', () => {
  it('PptxExporterAdapter cumple el contrato y aún no está disponible', async () => {
    const exporter: IExporter = new PptxExporterAdapter();

    expect(exporter.extension).toBe('pptx');
    expect(exporter.mimeType).toContain('presentationml');
    await expect(exporter.export(makeProject())).rejects.toThrow(/aún no está disponible/);
  });

  it('OdpExporterAdapter cumple el contrato y aún no está disponible', async () => {
    const exporter: IExporter = new OdpExporterAdapter();

    expect(exporter.extension).toBe('odp');
    expect(exporter.mimeType).toContain('opendocument.presentation');
    await expect(exporter.export(makeProject())).rejects.toThrow(/aún no está disponible/);
  });
});
