# WebSlides API

API REST con **Node.js + Express**, base de datos **SQLite** y autenticación **JWT**.

## Puesta en marcha

```bash
cd server
npm install
cp .env.example .env        # y cambia JWT_SECRET por un valor propio
npm run dev                 # http://localhost:3000/api
npm test                    # pruebas automáticas
```

Genera un secreto: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

## Endpoints

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/api/health` | no | Estado del servidor |
| POST | `/api/auth/register` | no | Crea usuario → `201 { token, user }` |
| POST | `/api/auth/login` | no | Inicia sesión → `200 { token, user }` + cookie `HttpOnly` |
| POST | `/api/auth/logout` | no | Cierra sesión (limpia cookie) → `204` |
| GET | `/api/auth/me` | JWT | Usuario del token |
| GET | `/api/projects` | JWT | Lista los proyectos del usuario (más reciente primero) |
| GET | `/api/projects/:id` | JWT | Un proyecto con sus slides (`404` si no existe o es ajeno) |
| PUT | `/api/projects/:id` | JWT | Crea o actualiza (upsert) |
| DELETE | `/api/projects/:id` | JWT | Elimina el proyecto y sus slides (`204`, idempotente) |

Las rutas protegidas exigen la cabecera `Authorization: Bearer <token>`.

Códigos: `400` validación · `401` sin token / inválido / expirado / credenciales erróneas · `403` proyecto de otro usuario · `404` no encontrado · `409` correo repetido.

## Base de datos (SQLite)

```
users(id PK, email UNIQUE, password_hash, created_at)
projects(id PK, user_id FK→users, name, author, topic, created_at, updated_at)
slides(project_id FK→projects, id, type, layout, title, text, image_url, position)  PK(project_id, id)
```

`ON DELETE CASCADE`: al eliminar un proyecto se eliminan sus slides. El archivo se crea solo en `server/data/webslides.db`.

## Probar con Postman

1. Postman → **Import** → `server/postman/WebSlides.postman_collection.json`.
2. Con el servidor encendido, abre la colección → **Run** (Collection Runner) → **Run WebSlides API**.
3. Las peticiones *Registrar* y *Login* guardan el JWT en la variable `{{token}}`; el resto lo envía solas (Authorization → Bearer Token a nivel de colección).
4. Para probar a mano: ejecuta **Registrar usuario**, luego cualquier petición de **Proyectos**.

Cada petición lleva pruebas (pestaña *Tests*) que verifican el código de estado y el contenido.
