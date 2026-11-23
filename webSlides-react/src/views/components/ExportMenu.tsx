import { useEffect, useRef, useState } from 'react';
import type { ExportFormat } from '../../models/ports/IExporter';

const OPTIONS: { format: ExportFormat; label: string }[] = [
  { format: 'html', label: 'HTML (.html)' },
  { format: 'pdf', label: 'PDF (imprimir)' },
  { format: 'pptx', label: 'PowerPoint (.pptx)' },
  { format: 'odp', label: 'LibreOffice (.odp)' },
];

interface ExportMenuProps {
  onExport: (format: ExportFormat) => void;
}

/** HU-05: menú desplegable de exportación. */
export function ExportMenu({ onExport }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-50"
      >
        Exportar <span aria-hidden="true">▾</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-48 rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {OPTIONS.map((o) => (
            <button
              key={o.format}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onExport(o.format);
              }}
              className="block w-full px-3 py-2 text-left text-sm hover:bg-slate-100"
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
