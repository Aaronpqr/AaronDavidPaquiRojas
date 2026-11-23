import '@testing-library/jest-dom/jest-globals';
import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExportMenu } from '../views/components/ExportMenu';

describe('ExportMenu', () => {
  it('empieza cerrado y se abre con el botón', async () => {
    const user = userEvent.setup();
    render(<ExportMenu onExport={jest.fn()} />);

    expect(screen.queryByRole('menu')).toBeNull();
    await user.click(screen.getByRole('button', { name: /Exportar/ }));

    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);
  });

  it('elegir un formato llama a onExport y cierra el menú', async () => {
    const user = userEvent.setup();
    const onExport = jest.fn();
    render(<ExportMenu onExport={onExport} />);

    await user.click(screen.getByRole('button', { name: /Exportar/ }));
    await user.click(screen.getByRole('menuitem', { name: 'PDF (imprimir)' }));

    expect(onExport).toHaveBeenCalledWith('pdf');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('Escape cierra el menú', async () => {
    const user = userEvent.setup();
    render(<ExportMenu onExport={jest.fn()} />);

    await user.click(screen.getByRole('button', { name: /Exportar/ }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).toBeNull();
  });
});
