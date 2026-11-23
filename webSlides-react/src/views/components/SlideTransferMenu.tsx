import { useState } from 'react';

export interface TransferTarget {
  id: string;
  name: string;
}

interface SlideTransferMenuProps {
  targets: TransferTarget[];
  /** La portada se puede copiar, pero no mover. */
  canMove: boolean;
  onCopy: (targetId: string) => Promise<boolean>;
  onMove: (targetId: string) => Promise<boolean>;
}

/** HU-04: menú desplegable para copiar o mover la diapositiva activa a otra presentación. */
export function SlideTransferMenu({ targets, canMove, onCopy, onMove }: SlideTransferMenuProps) {
  const [targetId, setTargetId] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const targetName = targets.find((t) => t.id === targetId)?.name ?? '';

  const run = async (action: (id: string) => Promise<boolean>, done: string) => {
    if (!targetId) return;
    setBusy(true);
    const ok = await action(targetId);
    setBusy(false);
    setStatus(ok ? `${done} «${targetName}».` : 'No se pudo completar la operación.');
  };

  const buttonClass =
    'flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <section className="flex flex-col gap-3 border-t border-slate-200 pt-4">
      <h2 className="text-sm font-semibold text-slate-800">Copiar o mover a otra presentación</h2>

      {targets.length === 0 ? (
        <p className="text-xs text-slate-500">
          Crea otra presentación para poder copiar o mover diapositivas.
        </p>
      ) : (
        <>
          <select
            aria-label="Presentación destino"
            value={targetId}
            onChange={(e) => {
              setTargetId(e.target.value);
              setStatus(null);
            }}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          >
            <option value="">Elegir presentación…</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!targetId || busy}
              onClick={() => run(onCopy, 'Diapositiva copiada a')}
              className={buttonClass}
            >
              Copiar
            </button>
            <button
              type="button"
              disabled={!targetId || busy || !canMove}
              title={canMove ? undefined : 'La portada no se puede mover'}
              onClick={() => run(onMove, 'Diapositiva movida a')}
              className={buttonClass}
            >
              Mover
            </button>
          </div>

          {status && (
            <p role="status" className="text-xs text-slate-600">
              {status}
            </p>
          )}
        </>
      )}
    </section>
  );
}
