import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { errorHandler, notFoundHandler } from './errors.js';
import { createAuthenticate } from './middleware/authenticate.js';
import { createProjectRepository } from './repositories/projectRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createAuthRouter } from './routes/auth.js';
import { createProjectsRouter } from './routes/projects.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Desde server/src -> ../../dist apunta a webSlides-react/dist
const distDir = path.resolve(__dirname, '../../dist');

/**
 * Fábrica de la aplicación: recibe la base y el secreto (inyección de dependencias),
 * así los tests usan una base en memoria sin abrir ningún puerto.
 */
export function createApp({
  db,
  jwtSecret,
  jwtExpiresIn = '2h',
  corsOrigin = 'http://localhost:5173',
}) {
  const app = express();
  const users = createUserRepository(db);
  const projects = createProjectRepository(db);
  const authenticate = createAuthenticate({ jwtSecret, users });

  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '5mb' })); // margen para imágenes data: URL

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', createAuthRouter({ users, jwtSecret, jwtExpiresIn, authenticate }));
  app.use('/api/projects', authenticate, createProjectsRouter({ projects }));

  // Servir frontend compilado (producción / deploy unificado) si existe dist/
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res, next) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return next();
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}