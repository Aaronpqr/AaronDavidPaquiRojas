import type { IExporter } from '../models/ports/IExporter';
import type { Project } from '../models/Project';
import { buildStandaloneHtml } from '../utils/buildStandaloneHtml';

/** Exporta la presentación como un único archivo .html autónomo. */
export class HtmlExporter implements IExporter {
  readonly extension = 'html';
  readonly mimeType = 'text/html';

  async export(project: Project): Promise<Blob> {
    return new Blob([buildStandaloneHtml(project)], { type: `${this.mimeType};charset=utf-8` });
  }
}
