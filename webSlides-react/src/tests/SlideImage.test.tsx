import '@testing-library/jest-dom/jest-globals';
import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { SlideImage } from '../views/components/SlideImage';

describe('SlideImage', () => {
  it('muestra un marcador si no hay URL', () => {
    render(<SlideImage alt="x" />);
    expect(screen.getByText('Sin imagen')).toBeInTheDocument();
  });

  it('carga la imagen sin enviar el Referer', () => {
    render(<SlideImage url="https://x.com/ok.png" alt="x" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://x.com/ok.png');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('si la imagen falla muestra un aviso en vez del icono roto', () => {
    render(<SlideImage url="https://x.com/rota.png" alt="x" />);
    fireEvent.error(screen.getByRole('img'));

    expect(screen.getByText('No se pudo cargar la imagen')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('reintenta automáticamente cuando cambia la URL', () => {
    const { rerender } = render(<SlideImage url="https://x.com/rota.png" alt="x" />);
    fireEvent.error(screen.getByRole('img'));

    rerender(<SlideImage url="https://x.com/ok.png" alt="x" />);

    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://x.com/ok.png');
  });
});
