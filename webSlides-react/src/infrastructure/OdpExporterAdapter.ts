import type { IExporter } from '../models/ports/IExporter';

/** Stub: el contrato existe y la UI ya lo usa; la generación real llegará después. */
export class OdpExporterAdapter implements IExporter {
  readonly extension = 'odp';
  readonly mimeType = 'application/vnd.oasis.opendocument.presentation';

  async export(): Promise<Blob> {
    throw new Error('La exportación a LibreOffice (.odp) aún no está disponible.');
  }
}
