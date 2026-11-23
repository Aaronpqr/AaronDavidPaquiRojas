import '@testing-library/jest-dom/jest-globals';
import { describe, expect, it } from '@jest/globals';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../views/App';
import { makeProject } from './helpers/factories';
import { InMemoryProjectRepository } from './helpers/InMemoryProjectRepository';

function seed() {
  return new InMemoryProjectRepository([
    makeProject({
      id: 'a',
      name: 'Origen',
      slides: [
        { id: 'a0', type: 'title', title: 'Portada', text: '', order: 0 },
        { id: 'a1', type: 'content', layout: 'text-only', title: 'Uno', text: 'x', order: 1 },
      ],
    }),
    makeProject({ id: 'b', name: 'Destino' }),
  ]);
}

async function openOriginAndPickTarget(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Abrir Origen' }));
  await user.click(await screen.findByRole('button', { name: 'Diapositiva 2: Uno' }));
  await user.selectOptions(screen.getByLabelText('Presentación destino'), 'b');
}

describe('App (integración HU-04)', () => {
  it('copia una diapositiva a otra presentación', async () => {
    const user = userEvent.setup();
    const repo = seed();
    render(<App repository={repo} />);

    await openOriginAndPickTarget(user);
    await user.click(screen.getByRole('button', { name: 'Copiar' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/copiada/i);
    await waitFor(async () => expect((await repo.getById('b'))?.slides).toHaveLength(2));
    expect((await repo.getById('a'))?.slides).toHaveLength(2);
  });

  it('mueve una diapositiva a otra presentación', async () => {
    const user = userEvent.setup();
    const repo = seed();
    render(<App repository={repo} />);

    await openOriginAndPickTarget(user);
    await user.click(screen.getByRole('button', { name: 'Mover' }));

    await waitFor(async () => expect((await repo.getById('b'))?.slides).toHaveLength(2));
    await waitFor(async () => expect((await repo.getById('a'))?.slides).toHaveLength(1));
  });
});
