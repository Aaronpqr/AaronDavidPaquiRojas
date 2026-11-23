import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { useExportController, type ExportDeps } from '../controllers/useExportController';
import { OdpExporterAdapter } from '../infrastructure/OdpExporterAdapter';
import { PptxExporterAdapter } from '../infrastructure/PptxExporterAdapter';
import type { IExporter } from '../models/ports/IExporter';
import { makeProject } from './helpers/factories';

function makeDeps() {
  const html: IExporter = {
    extension: 'html',
    mimeType: 'text/html',
    export: async () => new Blob(['<p>x</p>'], { type: 'text/html' }),
  };
  const download = jest.fn<ExportDeps['download']>();
  const print = jest.fn<ExportDeps['print']>();
  const deps: ExportDeps = {
    exporters: { html, pptx: new PptxExporterAdapter(), odp: new OdpExporterAdapter() },
    download,
    print,
  };
  return { deps, download, print };
}

const project = makeProject({ name: 'Mi Presentación' });

describe('useExportController', () => {
  it('exporta HTML y descarga el archivo con nombre seguro', async () => {
    const { deps, download } = makeDeps();
    const { result } = renderHook(() => useExportController(project, deps));

    let ok = false;
    await act(async () => {
      ok = await result.current.exportAs('html');
    });

    expect(ok).toBe(true);
    expect(download).toHaveBeenCalledWith(expect.any(Blob), 'mi-presentacion.html');
    expect(result.current.error).toBeNull();
  });

  it('PDF dispara la impresión con el HTML de la presentación', async () => {
    const { deps, print, download } = makeDeps();
    const { result } = renderHook(() => useExportController(project, deps));

    await act(async () => {
      await result.current.exportAs('pdf');
    });

    expect(print).toHaveBeenCalledTimes(1);
    expect(print.mock.calls[0][0]).toContain('Mi Presentación');
    expect(download).not.toHaveBeenCalled();
  });

  it('un stub no disponible expone el error y no descarga nada', async () => {
    const { deps, download } = makeDeps();
    const { result } = renderHook(() => useExportController(project, deps));

    let ok = true;
    await act(async () => {
      ok = await result.current.exportAs('pptx');
    });

    expect(ok).toBe(false);
    expect(result.current.error).toMatch(/PowerPoint/);
    expect(download).not.toHaveBeenCalled();
  });

  it('un nuevo intento exitoso limpia el error', async () => {
    const { deps } = makeDeps();
    const { result } = renderHook(() => useExportController(project, deps));

    await act(async () => {
      await result.current.exportAs('odp');
    });
    expect(result.current.error).not.toBeNull();

    await act(async () => {
      await result.current.exportAs('html');
    });
    expect(result.current.error).toBeNull();
  });

  it('sin proyecto no hace nada', async () => {
    const { deps, download, print } = makeDeps();
    const { result } = renderHook(() => useExportController(null, deps));

    let ok = true;
    await act(async () => {
      ok = await result.current.exportAs('html');
    });

    expect(ok).toBe(false);
    expect(download).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();
  });
});
