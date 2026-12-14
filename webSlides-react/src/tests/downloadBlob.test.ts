import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { downloadBlob } from '../infrastructure/downloadBlob';

describe('downloadBlob', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('crea un enlace con el nombre de archivo, lo pulsa y lo elimina', () => {
    const createObjectURL = jest.fn<(obj: Blob | MediaSource) => string>(() => 'blob:fake');
    const revokeObjectURL = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true, writable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true, writable: true });

    let downloadName: string | null = null;
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {
      downloadName = document.querySelector('a[download]')?.getAttribute('download') ?? null;
    });

    const blob = new Blob(['hola'], { type: 'text/html' });
    downloadBlob(blob, 'demo.html');

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(downloadName).toBe('demo.html');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});
