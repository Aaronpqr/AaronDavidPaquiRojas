import { Router } from 'express';
import { HttpError } from '../errors.js';
import { ForbiddenError } from '../repositories/projectRepository.js';
import { validateProject } from '../validators.js';

export function createProjectsRouter({ projects }) {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await projects.getAll(req.user.id));
  });

  router.get('/:id', async (req, res) => {
    const project = await projects.getById(req.user.id, req.params.id);
    if (!project) throw new HttpError(404, 'Proyecto no encontrado');
    res.json(project);
  });

  // PUT = crear o actualizar (upsert), igual que IProjectRepository.save
  router.put('/:id', async (req, res) => {
    const body = req.body;
    const problem = validateProject(body);
    if (problem) throw new HttpError(400, problem);
    if (body.id !== req.params.id) {
      throw new HttpError(400, 'El id de la URL y el del cuerpo deben coincidir');
    }
    try {
      res.json(await projects.save(req.user.id, body));
    } catch (err) {
      if (err instanceof ForbiddenError) throw new HttpError(403, 'No tienes acceso a este proyecto');
      throw err;
    }
  });

  router.delete('/:id', async (req, res) => {
    await projects.delete(req.user.id, req.params.id);
    res.status(204).end();
  });

  return router;
}