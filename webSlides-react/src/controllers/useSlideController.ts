import { useCallback, useMemo, useState } from 'react';
import type { Project } from '../models/Project';
import type { Slide, SlideChanges } from '../models/Slide';
import { generateId } from '../utils/generateId';

interface UseSlideControllerOptions {
  /** Proyecto actualmente abierto (null si no hay ninguno). */
  project: Project | null;
  /** Persistencia delegada al controlador de proyectos. */
  saveProject: (project: Project) => Promise<Project | null>;
  /** Todos los proyectos (necesarios para copiar o mover slides entre ellos). */
  projects?: Project[];
}

const NO_PROJECTS: Project[] = [];

/** Mantiene order = posición en el arreglo (0, 1, 2…). */
function reindex(slides: Slide[]): Slide[] {
  return slides.map((slide, index) => ({ ...slide, order: index }));
}

/** Una portada copiada a otro proyecto pasa a ser un slide de desarrollo. */
function toContentCopy(source: Slide, order: number): Slide {
  return {
    id: generateId(),
    type: 'content',
    layout: source.layout ?? 'text-only',
    title: source.title,
    text: source.text,
    ...(source.imageUrl ? { imageUrl: source.imageUrl } : {}),
    order,
  };
}

function sortedSlides(project: Project): Slide[] {
  return [...project.slides].sort((a, b) => a.order - b.order);
}

export function useSlideController({
  project,
  saveProject,
  projects = NO_PROJECTS,
}: UseSlideControllerOptions) {
  const [activeSlideId, setActiveSlideId] = useState<string | null>(null);
  const [isPresentation, setIsPresentation] = useState(false);

  const slides = useMemo(
    () => [...(project?.slides ?? [])].sort((a, b) => a.order - b.order),
    [project],
  );

  // Estado derivado: si el id guardado no existe (otro proyecto), cae al primero.
  const activeIndex = useMemo(() => {
    const index = slides.findIndex((s) => s.id === activeSlideId);
    return index === -1 ? 0 : index;
  }, [slides, activeSlideId]);

  const activeSlide: Slide | null = slides[activeIndex] ?? null;

  const persist = useCallback(
    async (next: Slide[]): Promise<Project | null> => {
      if (!project) return null;
      return saveProject({ ...project, slides: reindex(next) });
    },
    [project, saveProject],
  );

  const selectSlide = useCallback((id: string) => setActiveSlideId(id), []);

  const nextSlide = useCallback(() => {
    const next = slides[activeIndex + 1];
    if (next) setActiveSlideId(next.id);
  }, [slides, activeIndex]);

  const prevSlide = useCallback(() => {
    const prev = slides[activeIndex - 1];
    if (prev) setActiveSlideId(prev.id);
  }, [slides, activeIndex]);

  const addSlide = useCallback(async (): Promise<Slide | null> => {
    // Regla HU-02: el primer slide es Portada, los siguientes son Desarrollo
    const newSlide: Slide =
      slides.length === 0
        ? { id: generateId(), type: 'title', title: 'Portada', text: '', order: 0 }
        : {
            id: generateId(),
            type: 'content',
            layout: 'text-only',
            title: 'Nuevo slide',
            text: '',
            order: slides.length,
          };

    const saved = await persist([...slides, newSlide]);
    if (!saved) return null;
    setActiveSlideId(newSlide.id);
    return newSlide;
  }, [slides, persist]);

  const updateSlide = useCallback(
    async (id: string, changes: SlideChanges): Promise<boolean> => {
      const target = slides.find((s) => s.id === id);
      if (!target) return false;

      const safe: SlideChanges = { ...changes };
      // La portada no tiene layout
      if (target.type === 'title') delete safe.layout;

      const saved = await persist(
        slides.map((s) => (s.id === id ? { ...s, ...safe } : s)),
      );
      return saved !== null;
    },
    [slides, persist],
  );

  const deleteSlide = useCallback(
    async (id: string): Promise<boolean> => {
      const index = slides.findIndex((s) => s.id === id);
      const target = slides[index];
      // La portada no se puede eliminar
      if (!target || target.type === 'title') return false;

      const remaining = slides.filter((s) => s.id !== id);
      const saved = await persist(remaining);
      if (!saved) return false;

      if (activeSlide?.id === id) {
        const fallback = remaining[Math.max(0, index - 1)];
        if (fallback) setActiveSlideId(fallback.id);
      }
      return true;
    },
    [slides, activeSlide, persist],
  );

  /** HU-04: copia un slide al final de otro proyecto. */
  const copySlideToProject = useCallback(
    async (slideId: string, targetProjectId: string): Promise<boolean> => {
      const source = slides.find((s) => s.id === slideId);
      const target = projects.find((p) => p.id === targetProjectId);
      if (!source || !target || target.id === project?.id) return false;

      const targetSlides = sortedSlides(target);
      const copy = toContentCopy(source, targetSlides.length);
      const saved = await saveProject({
        ...target,
        slides: reindex([...targetSlides, copy]),
      });
      return saved !== null;
    },
    [slides, projects, project, saveProject],
  );

  /** HU-04: mueve un slide a otro proyecto (copia + eliminación). La portada no se mueve. */
  const moveSlideToProject = useCallback(
    async (slideId: string, targetProjectId: string): Promise<boolean> => {
      const index = slides.findIndex((s) => s.id === slideId);
      const source = slides[index];
      const target = projects.find((p) => p.id === targetProjectId);
      if (!source || source.type === 'title') return false;
      if (!target || target.id === project?.id) return false;

      const targetSlides = sortedSlides(target);
      const copy = toContentCopy(source, targetSlides.length);
      const savedTarget = await saveProject({
        ...target,
        slides: reindex([...targetSlides, copy]),
      });
      if (!savedTarget) return false;

      const remaining = slides.filter((s) => s.id !== slideId);
      const savedSource = await persist(remaining);
      if (!savedSource) {
        // Revierte el destino para no dejar el slide duplicado
        await saveProject(target);
        return false;
      }

      if (activeSlide?.id === slideId) {
        const fallback = remaining[Math.max(0, index - 1)];
        if (fallback) setActiveSlideId(fallback.id);
      }
      return true;
    },
    [slides, projects, project, saveProject, persist, activeSlide],
  );

  const startPresentation = useCallback(() => setIsPresentation(true), []);
  const stopPresentation = useCallback(() => setIsPresentation(false), []);

  return {
    slides,
    activeSlide,
    activeIndex,
    isPresentation,
    selectSlide,
    nextSlide,
    prevSlide,
    addSlide,
    updateSlide,
    deleteSlide,
    copySlideToProject,
    moveSlideToProject,
    startPresentation,
    stopPresentation,
  };
}
