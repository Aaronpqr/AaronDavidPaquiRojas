/**
 * Imprime un documento HTML en un iframe oculto (no abre ventanas emergentes).
 * El diálogo de impresión del navegador permite "Guardar como PDF".
 * Las reglas @media print del propio HTML hacen que cada slide sea una página.
 */
export function printHtml(html: string, doc: Document = document): void {
  const iframe = doc.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.title = 'Impresión de la presentación';
  Object.assign(iframe.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
  });
  iframe.srcdoc = html;
  iframe.addEventListener('load', () => {
    const win = iframe.contentWindow;
    if (!win) return;
    win.focus();
    win.print();
    setTimeout(() => iframe.remove(), 1000);
  });
  doc.body.appendChild(iframe);
}
