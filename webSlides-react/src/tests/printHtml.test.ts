import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { printHtml } from '../infrastructure/printHtml';

describe('printHtml', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('crea un iframe oculto con el HTML y llama a print() al cargar', () => {
    printHtml('<p>hola</p>');

    const iframe = document.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).not.toBeNull();
    expect(iframe.getAttribute('srcdoc')).toBe('<p>hola</p>');
    expect(iframe.getAttribute('aria-hidden')).toBe('true');

    const fakeWindow = { focus: jest.fn(), print: jest.fn() };
    Object.defineProperty(iframe, 'contentWindow', { value: fakeWindow, configurable: true });
    iframe.dispatchEvent(new Event('load'));

    expect(fakeWindow.print).toHaveBeenCalled();
  });
});
