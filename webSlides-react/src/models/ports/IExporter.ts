import type { Project } from '../Project';

/** Formatos disponibles en el menú de exportación. */
export type ExportFormat = 'html' | 'pdf' | 'pptx' | 'odp';

/**
 * Puerto de exportación. Cada formato (HTML, PPTX, ODP)
 * se implementa como un adaptador de esta interfaz.
 */
export interface IExporter {
  /** Extensión del archivo generado, sin punto (ej. 'html'). */
  readonly extension: string;
  /** Tipo MIME del Blob generado. */
  readonly mimeType: string;

  /** Genera el archivo exportado a partir del proyecto. */
  export(project: Project): Promise<Blob>;
}
