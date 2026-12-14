# WebSlides (Frontend + Backend)

Aplicación web multiusuario para crear, editar, presentar y exportar presentaciones de diapositivas (HTML, PPTX, ODP), con soporte de persistencia en **SQLite** (entorno local) o **PostgreSQL** (producción mediante `DATABASE_URL`) a través de una API REST en **Express 5** y autenticación **JWT** mediante cookies **HttpOnly**.

---

## Aplicación Desplegada (Producción)

- **Enlace en vivo:** [https://webslides-vx7g.onrender.com](https://webslides-vx7g.onrender.com)

---

## Guía de Instalación y Ejecución Local en Linux (Ubuntu/Debian)

1. **Instalar dependencias del sistema** (Node.js 20+, npm y herramientas de compilación para `better-sqlite3`):
   ```bash
   sudo apt update
   sudo apt install -y nodejs npm python3 build-essential git
   ```

2. **Clonar el repositorio y entrar al proyecto:**
   ```bash
   git clone https://github.com/Aaronpqr/AaronDavidPaquiRojas.git
   cd AaronDavidPaquiRojas/webSlides-react
   ```

3. **Configurar variables de entorno del backend:**
   ```bash
   cp server/.env.example server/.env
   ```
   *(Opcional: edita `server/.env` si deseas cambiar `JWT_SECRET`, `PORT` o definir `DATABASE_URL`.)*

4. **Instalar dependencias y compilar el frontend:**
   ```bash
   npm install && npm run build
   ```

5. **Instalar dependencias del servidor y levantarlo:**
   ```bash
   cd server && npm install && npm start
   ```

6. **Abrir en el navegador:**
   Ingresa a `http://localhost:3000` (el servidor Express sirve tanto la API en `/api` como la aplicación compilada en `dist/`).

---

## Arquitectura Frontend / Backend

```
webSlides-react/
├── src/                        # Frontend (React 19 + TypeScript + Vite + Tailwind)
│   ├── models/                 # Entidades (Project, Slide, AuthUser) y puertos (IProjectRepository, IAuthService)
│   ├── controllers/            # Hooks de estado (useAuthController, useProjectController, useSlideController, useExportController)
│   ├── infrastructure/         # Adaptadores HTTP (AuthService, HttpMicroserviceRepository), exportadores e IndexedDB (alternativo)
│   ├── views/                  # App.tsx, AuthView, ProjectListView, EditorView, PresentationView y componentes
│   └── tests/                  # Pruebas unitarias y de integración (Jest + React Testing Library)
└── server/                     # Backend (Node.js + Express 5 + better-sqlite3 / pg + JWT + bcryptjs)
    ├── src/
    │   ├── db.js               # Conexión y esquema dual SQLite / PostgreSQL (users, projects, slides)
    │   ├── middleware/         # authenticate.js (verifica JWT en cookie HttpOnly o Bearer)
    │   ├── repositories/       # userRepository.js y projectRepository.js
    │   ├── routes/             # auth.js (/api/auth/*) y projects.js (/api/projects/*)
    │   ├── validators.js       # Validación de credenciales y proyectos
    │   └── app.js / server.js  # Configuración de Express, CORS, estáticos de dist/ y arranque
    └── test/                   # Pruebas de API con node:test y supertest
```

* En desarrollo, **Vite** (`vite.config.ts`) redirige las peticiones `/api/*` hacia `http://localhost:3000` (configurable con `VITE_API_TARGET`).
* En producción (cuando existe la carpeta `dist/`), **Express** (`app.js`) sirve directamente los archivos estáticos del frontend compilado y redirige las rutas que no son `/api` a `dist/index.html`.
* El frontend utiliza `HttpMicroserviceRepository` y `AuthService` con `credentials: 'include'` para enviar y recibir la cookie de sesión automáticamente.
* `IndexedDbProjectRepository` se conserva como implementación alternativa del puerto `IProjectRepository`, pero no se usa por defecto.

---

## Estructura de la Base de Datos (SQLite / PostgreSQL)

En entorno local, `db.js` utiliza SQLite en `server/data/webslides.db` (modo `WAL`, `foreign_keys = ON`). En producción, si está definida la variable `DATABASE_URL`, `db.js` se conecta a **PostgreSQL** (`pg`) e inicializa automáticamente el mismo esquema:

```sql
users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL
)

projects (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  author     TEXT NOT NULL,
  topic      TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)

slides (
  id              TEXT NOT NULL,
  project_id      TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  type            TEXT NOT NULL CHECK (type IN ('title', 'content')),
  layout          TEXT CHECK (layout IN ('text-only', 'image-only', 'text-and-image')),
  title           TEXT NOT NULL,
  text            TEXT NOT NULL,
  image_url       TEXT,
  image_transform TEXT,
  position        INTEGER NOT NULL,
  PRIMARY KEY (project_id, id)
)
```

Cada consulta de proyectos filtra por `user_id`, garantizando aislamiento total entre usuarios.

---

## Endpoints Disponibles

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/health` | No | Estado del servidor (`{ status: "ok" }`) |
| `POST` | `/api/auth/register` | No | Registra usuario, establece cookie `HttpOnly` y devuelve `201 { token, user }` |
| `POST` | `/api/auth/login` | No | Inicia sesión, establece cookie `HttpOnly` y devuelve `200 { token, user }` |
| `POST` | `/api/auth/logout` | No | Limpia la cookie de sesión (`204`) |
| `GET` | `/api/auth/me` | JWT | Devuelve el usuario autenticado (`200 { user }`) |
| `GET` | `/api/projects` | JWT | Lista los proyectos del usuario (ordenados por `updated_at DESC`) |
| `GET` | `/api/projects/:id` | JWT | Obtiene un proyecto con sus slides (`404` si no existe o es ajeno) |
| `PUT` | `/api/projects/:id` | JWT | Crea o actualiza un proyecto y reemplaza sus slides (`403` si es ajeno) |
| `DELETE` | `/api/projects/:id` | JWT | Elimina un proyecto y sus slides en cascada (`204`, idempotente) |

---

## Funcionamiento de JWT y Seguridad

1. Las contraseñas se almacenan hasheadas con `bcryptjs` (coste 10) y nunca se devuelven en las respuestas.
2. Al registrarse o iniciar sesión, el servidor firma un JWT (`HS256`, expiración configurable con `JWT_EXPIRES_IN`) usando `JWT_SECRET` (que **nunca** se expone al frontend).
3. El servidor envía el JWT en una cookie `webslides_token` con `HttpOnly`, `SameSite=Lax` y `Secure` (en producción o `COOKIE_SECURE=true`), evitando que scripts del navegador lean el token.
4. El middleware `authenticate` acepta tanto la cookie `HttpOnly` como la cabecera `Authorization: Bearer <token>` (útil para Postman y pruebas automatizadas).
5. Si el token expira o es inválido (`401`), el frontend cierra el workspace y redirige a la pantalla de inicio de sesión.

---

## Configuración de Variables de Entorno

### Backend (`server/.env`)

```bash
cd server
cp .env.example .env
```

Contenido de `server/.env.example`:
```env
PORT=3000
JWT_SECRET=cambia-esto-por-un-secreto-largo-y-aleatorio
JWT_EXPIRES_IN=2h
DB_FILE=./data/webslides.db
CORS_ORIGIN=http://localhost:5173
```

Para generar un `JWT_SECRET` seguro:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend (`.env`, opcional)

```env
VITE_API_TARGET=http://localhost:3000
```

---

## Instalación y Ejecución

### 1. Instalar dependencias

```bash
# Frontend (en webSlides-react/)
npm install

# Backend (en webSlides-react/server/)
cd server
npm install
```

### 2. Iniciar el Backend

```bash
cd webSlides-react/server
npm run dev
# Escucha en http://localhost:3000/api
```

### 3. Iniciar el Frontend

En otra terminal:
```bash
cd webSlides-react
npm run dev
# Disponible en http://localhost:5173
```

---

## Ejecutar Pruebas y Build

### Pruebas del Backend (`node:test` + `supertest`)
```bash
cd webSlides-react/server
npm test
```

### Pruebas del Frontend (`jest` + Testing Library)
```bash
cd webSlides-react
npm test
```

### Build de producción del Frontend
```bash
cd webSlides-react
npm run build
```
