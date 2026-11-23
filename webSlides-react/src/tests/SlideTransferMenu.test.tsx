import '@testing-library/jest-dom/jest-globals';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SlideTransferMenu } from '../views/components/SlideTransferMenu';

const targets = [
  { id: 'p2', name: 'Otra' },
  { id: 'p3', name: 'Tercera' },
];

function setup(over: { canMove?: boolean; list?: typeof targets } = {}) {
  const onCopy = jest.fn<(id: string) => Promise<boolean>>().mockResolvedValue(true);
  const onMove = jest.fn<(id: string) => Promise<boolean>>().mockResolvedValue(true);
  render(
    <SlideTransferMenu
      targets={over.list ?? targets}
      canMove={over.canMove ?? true}
      onCopy={onCopy}
      onMove={onMove}
    />,
  );
  return { onCopy, onMove };
}

describe('SlideTransferMenu', () => {
  it('sin otras presentaciones muestra un aviso y no el selector', () => {
    setup({ list: [] });
    expect(screen.getByText(/Crea otra presentación/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Presentación destino')).toBeNull();
  });

  it('los botones están deshabilitados hasta elegir destino', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Copiar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mover' })).toBeDisabled();
  });

  it('copiar llama a onCopy con el destino y avisa del resultado', async () => {
    const user = userEvent.setup();
    const { onCopy } = setup();

    await user.selectOptions(screen.getByLabelText('Presentación destino'), 'p2');
    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(onCopy).toHaveBeenCalledWith('p2');
    expect(await screen.findByRole('status')).toHaveTextContent(/copiada/i);
  });

  it('mover llama a onMove con el destino', async () => {
    const user = userEvent.setup();
    const { onMove } = setup();

    await user.selectOptions(screen.getByLabelText('Presentación destino'), 'p3');
    await user.click(screen.getByRole('button', { name: 'Mover' }));

    expect(onMove).toHaveBeenCalledWith('p3');
  });

  it('no permite mover si canMove es falso (portada)', async () => {
    const user = userEvent.setup();
    setup({ canMove: false });

    await user.selectOptions(screen.getByLabelText('Presentación destino'), 'p2');

    expect(screen.getByRole('button', { name: 'Copiar' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Mover' })).toBeDisabled();
  });
});
