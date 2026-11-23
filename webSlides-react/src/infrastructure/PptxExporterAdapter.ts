import type { IExporter } from '../models/ports/IExporter';

/** Stub: el contrato existe y la UI ya lo usa; la generación real llegará después. */
export class PptxExporterAdapter implements IExporter {
  readonly extension = 'pptx';
  readonly mimeType =
    'application/vnd.openxmlformats-officedocument.presentationml.presentation';

  async export(): Promise<Blob> {
    throw new Error('La exportación a PowerPoint (.pptx) aún no está disponible.');
  }
}
