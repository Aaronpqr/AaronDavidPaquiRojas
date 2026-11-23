import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useProjectController } from '../controllers/useProjectController';
import { useSlideController } from '../controllers/useSlideController';
import type { Project } from '../models/Project';
import type { Slide } from '../models/Slide';
import { makeProject } from './helpers/factories';
import { InMemoryProjectRepository } from './helpers/InMemoryProjectRepository';

const sourceSlides: Slide[] = [
  { id: 's0', type: 'title', title: 'Portada', text: 'Sub', order: 0 },
  { id: 's1', type: 'content', layout: 'text-and-image', title: 'Uno', text: 'A', imageUrl: 'https://x.com/a.png', order: 1 },
  { id: 's2', type: 'content', layout: 'text-only', title: 'Dos', text: 'B', order: 2 },
];

async function setup() {
  const repo = new InMemoryProjectRepository([
    makeProject({ id: 'p1', name: 'Origen', slides: sourceSlides }),
    makeProject({ id: 'p2', name: 'Destino' }),
  ]);
  const hook = renderHook(() => {
    const projectCtl = useProjectController(repo);
    const slideCtl = useSlideController({
      project: projectCtl.currentProject,
      saveProject: projectCtl.saveProject,
      projects: projectCtl.projects,
    });
    return { projectCtl, slideCtl };
  });
  await waitFor(() => expect(hook.result.current.projectCtl.loading).toBe(false));
  act(() => hook.result.current.projectCtl.selectProject('p1'));
  return { repo, ...hook };
}

const stored = async (repo: InMemoryProjectRepository, id: string): Promise<Project> =>
  (await repo.getById(id))!;

describe('useSlideController: copiar y mover entre proyectos (HU-04)', () => {
  it('copySlideToProject agrega una copia al final del destino y no toca el origen', async () => {
    const { result, repo } = await setup();

    let ok = false;
    await act(async () => {
      ok = await result.current.slideCtl.copySlideToProject('s1', 'p2');
    });

    expect(ok).toBe(true);
    const target = await stored(repo, 'p2');
    expect(target.slides).toHaveLength(2);
    expect(target.slides[1]).toMatchObject({
      type: 'content',
      layout: 'text-and-image',
      title: 'Uno',
      imageUrl: 'https://x.com/a.png',
      order: 1,
    });
    expect(target.slides[1].id).not.toBe('s1'); // id nuevo
    expect((await stored(repo, 'p1')).slides).toHaveLength(3);
  });

  it('copiar la portada la convierte en slide de desarrollo', async () => {
    const { result, repo } = await setup();

    await act(async () => {
      await result.current.slideCtl.copySlideToProject('s0', 'p2');
    });

    const copied = (await stored(repo, 'p2')).slides[1];
    expect(copied.type).toBe('content');
    expect(copied.layout).toBe('text-only');
  });

  it('no copia al mismo proyecto ni a uno inexistente', async () => {
    const { result } = await setup();

    let same = true;
    let missing = true;
    await act(async () => {
      same = await result.current.slideCtl.copySlideToProject('s1', 'p1');
      missing = await result.current.slideCtl.copySlideToProject('s1', 'nope');
    });

    expect(same).toBe(false);
    expect(missing).toBe(false);
  });

  it('moveSlideToProject lo agrega al destino y lo elimina del origen reindexando', async () => {
    const { result, repo } = await setup();

    let ok = false;
    await act(async () => {
      ok = await result.current.slideCtl.moveSlideToProject('s1', 'p2');
    });

    expect(ok).toBe(true);
    expect((await stored(repo, 'p2')).slides.map((s) => s.title)).toEqual(['Portada', 'Uno']);
    const source = await stored(repo, 'p1');
    expect(source.slides.map((s) => s.id)).toEqual(['s0', 's2']);
    expect(source.slides.map((s) => s.order)).toEqual([0, 1]);
  });

  it('no permite mover la portada', async () => {
    const { result, repo } = await setup();

    let ok = true;
    await act(async () => {
      ok = await result.current.slideCtl.moveSlideToProject('s0', 'p2');
    });

    expect(ok).toBe(false);
    expect((await stored(repo, 'p1')).slides).toHaveLength(3);
    expect((await stored(repo, 'p2')).slides).toHaveLength(1);
  });

  it('si falla guardar el origen, revierte el destino', async () => {
    const { result, repo } = await setup();
    const original = repo.save.bind(repo);
    let calls = 0;
    jest.spyOn(repo, 'save').mockImplementation(async (project) => {
      calls += 1;
      if (calls === 2) throw new Error('fallo');
      return original(project);
    });

    let ok = true;
    await act(async () => {
      ok = await result.current.slideCtl.moveSlideToProject('s1', 'p2');
    });

    expect(ok).toBe(false);
    expect((await stored(repo, 'p2')).slides).toHaveLength(1); // revertido
    expect((await stored(repo, 'p1')).slides).toHaveLength(3); // intacto
  });
});
