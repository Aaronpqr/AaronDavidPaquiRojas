export class ForbiddenError extends Error {}

function toSlide(row) {
  const slide = {
    id: row.id,
    type: row.type,
    title: row.title,
    text: row.text,
    order: row.position,
  };
  if (row.layout) slide.layout = row.layout;
  if (row.image_url) slide.imageUrl = row.image_url;
  if (row.image_transform) slide.imageTransform = JSON.parse(row.image_transform);
  return slide;
}

function toProject(row, slides) {
  return {
    id: row.id,
    name: row.name,
    author: row.author,
    topic: row.topic,
    slides,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Todas las consultas filtran por user_id: cada usuario solo ve sus proyectos. */
export function createProjectRepository(db) {
  const listProjects = db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC');
  const listSlides = db.prepare(
    `SELECT s.* FROM slides s JOIN projects p ON p.id = s.project_id
     WHERE p.user_id = ? ORDER BY s.project_id, s.position`,
  );
  const oneProject = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?');
  const oneSlides = db.prepare('SELECT * FROM slides WHERE project_id = ? ORDER BY position');

  // Upsert que solo actualiza si el proyecto es del mismo usuario (changes = 0 si es ajeno)
  const upsert = db.prepare(`
    INSERT INTO projects (id, user_id, name, author, topic, created_at, updated_at)
    VALUES (@id, @userId, @name, @author, @topic, @createdAt, @updatedAt)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name, author = excluded.author,
      topic = excluded.topic, updated_at = excluded.updated_at
    WHERE projects.user_id = excluded.user_id`);
  const clearSlides = db.prepare('DELETE FROM slides WHERE project_id = ?');
  const insertSlide = db.prepare(`
    INSERT INTO slides (id, project_id, type, layout, title, text, image_url, image_transform, position)
    VALUES (@id, @projectId, @type, @layout, @title, @text, @imageUrl, @imageTransform, @position)`);
  const remove = db.prepare('DELETE FROM projects WHERE id = ? AND user_id = ?');

  const saveTx = db.transaction((userId, project) => {
    const info = upsert.run({
      id: project.id,
      userId,
      name: project.name,
      author: project.author,
      topic: project.topic,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    });
    if (info.changes === 0) throw new ForbiddenError('El proyecto pertenece a otro usuario');

    clearSlides.run(project.id);
    for (const slide of project.slides) {
      insertSlide.run({
        id: slide.id,
        projectId: project.id,
        type: slide.type,
        layout: slide.layout ?? null,
        title: slide.title,
        text: slide.text,
        imageUrl: slide.imageUrl ?? null,
        imageTransform: slide.imageTransform ? JSON.stringify(slide.imageTransform) : null,
        position: slide.order,
      });
    }
  });

  return {
    getAll(userId) {
      const byProject = new Map();
      for (const row of listSlides.all(userId)) {
        if (!byProject.has(row.project_id)) byProject.set(row.project_id, []);
        byProject.get(row.project_id).push(toSlide(row));
      }
      return listProjects.all(userId).map((row) => toProject(row, byProject.get(row.id) ?? []));
    },

    getById(userId, id) {
      const row = oneProject.get(id, userId);
      return row ? toProject(row, oneSlides.all(id).map(toSlide)) : null;
    },

    save(userId, project) {
      saveTx(userId, project);
      return this.getById(userId, project.id);
    },

    /** Idempotente: eliminar algo inexistente no es un error. Los slides caen por ON DELETE CASCADE. */
    delete(userId, id) {
      remove.run(id, userId);
    },
  };
}
