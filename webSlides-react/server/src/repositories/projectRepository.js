export class ForbiddenError extends Error { }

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
  if (db?.dialect === 'pg') {
    const { pool } = db;
    return {
      async getAll(userId) {
        const [{ rows: projectRows }, { rows: slideRows }] = await Promise.all([
          pool.query('SELECT * FROM projects WHERE user_id = $1 ORDER BY updated_at DESC', [userId]),
          pool.query(
            `SELECT s.* FROM slides s JOIN projects p ON p.id = s.project_id
             WHERE p.user_id = $1 ORDER BY s.project_id, s.position`,
            [userId],
          ),
        ]);
        const byProject = new Map();
        for (const row of slideRows) {
          if (!byProject.has(row.project_id)) byProject.set(row.project_id, []);
          byProject.get(row.project_id).push(toSlide(row));
        }
        return projectRows.map((row) => toProject(row, byProject.get(row.id) ?? []));
      },

      async getById(userId, id) {
        const { rows: projectRows } = await pool.query(
          'SELECT * FROM projects WHERE id = $1 AND user_id = $2',
          [id, userId],
        );
        const row = projectRows[0];
        if (!row) return null;
        const { rows: slideRows } = await pool.query(
          'SELECT * FROM slides WHERE project_id = $1 ORDER BY position',
          [id],
        );
        return toProject(row, slideRows.map(toSlide));
      },

      async save(userId, project) {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const { rows: existing } = await client.query(
            'SELECT user_id FROM projects WHERE id = $1',
            [project.id],
          );
          if (existing[0] && existing[0].user_id !== userId) {
            throw new ForbiddenError('El proyecto pertenece a otro usuario');
          }

          await client.query(
            `INSERT INTO projects (id, user_id, name, author, topic, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT(id) DO UPDATE SET
               name = EXCLUDED.name,
               author = EXCLUDED.author,
               topic = EXCLUDED.topic,
               updated_at = EXCLUDED.updated_at
             WHERE projects.user_id = EXCLUDED.user_id`,
            [
              project.id,
              userId,
              project.name,
              project.author,
              project.topic,
              project.createdAt,
              project.updatedAt,
            ],
          );

          await client.query('DELETE FROM slides WHERE project_id = $1', [project.id]);
          for (const slide of project.slides) {
            await client.query(
              `INSERT INTO slides (id, project_id, type, layout, title, text, image_url, image_transform, position)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
              [
                slide.id,
                project.id,
                slide.type,
                slide.layout ?? null,
                slide.title,
                slide.text,
                slide.imageUrl ?? null,
                slide.imageTransform ? JSON.stringify(slide.imageTransform) : null,
                slide.order,
              ],
            );
          }
          await client.query('COMMIT');
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
        return this.getById(userId, project.id);
      },

      async delete(userId, id) {
        await pool.query('DELETE FROM projects WHERE id = $1 AND user_id = $2', [id, userId]);
      },
    };
  }

  const listProjects = db.prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC');
  const listSlides = db.prepare(
    `SELECT s.* FROM slides s JOIN projects p ON p.id = s.project_id
     WHERE p.user_id = ? ORDER BY s.project_id, s.position`,
  );
  const oneProject = db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?');
  const oneSlides = db.prepare('SELECT * FROM slides WHERE project_id = ? ORDER BY position');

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
    async getAll(userId) {
      const byProject = new Map();
      for (const row of listSlides.all(userId)) {
        if (!byProject.has(row.project_id)) byProject.set(row.project_id, []);
        byProject.get(row.project_id).push(toSlide(row));
      }
      return listProjects.all(userId).map((row) => toProject(row, byProject.get(row.id) ?? []));
    },

    async getById(userId, id) {
      const row = oneProject.get(id, userId);
      return row ? toProject(row, oneSlides.all(id).map(toSlide)) : null;
    },

    async save(userId, project) {
      saveTx(userId, project);
      return this.getById(userId, project.id);
    },

    async delete(userId, id) {
      remove.run(id, userId);
    },
  };
}