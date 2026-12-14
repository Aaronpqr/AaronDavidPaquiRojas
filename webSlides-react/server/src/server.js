import 'dotenv/config';
import { createApp } from './app.js';
import { initDb, openDb } from './db.js';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 16) {
  console.error('Falta JWT_SECRET (mínimo 16 caracteres). Copia .env.example a .env y complétalo.');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);
const db = openDb(process.env.DB_FILE ?? './data/webslides.db', process.env.DATABASE_URL);
await initDb(db);

const app = createApp({
  db,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
});

app.listen(port, () => console.log(`API WebSlides escuchando en http://localhost:${port}/api`));