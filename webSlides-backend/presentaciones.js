import { verificarToken } from './auth.js';

function formatearSlide(slide) {
    return {
        ...slide,
        imageTransform: slide.imageTransform ? JSON.parse(slide.imageTransform) : null
    };
}

async function obtenerPresentacionCompleta(db, presentacionId) {
    const presentacion = await db.get(
        'SELECT * FROM presentaciones WHERE id = ?',
        [presentacionId]
    );
    if (!presentacion) return null;

    const slidesRaw = await db.all(
        'SELECT * FROM slides WHERE presentacion_id = ? ORDER BY "order" ASC',
        [presentacionId]
    );

    return {
        ...presentacion,
        slides: slidesRaw.map(formatearSlide)
    };
}

export function registrarRutasPresentaciones(app, db, responder) {
    const auth = verificarToken(responder);

    app.get('/presentaciones', auth, async (req, res) => {
        try {
            const filas = await db.all(
                'SELECT * FROM presentaciones WHERE propietario_id = ? ORDER BY updatedAt DESC',
                [req.propietario.id]
            );

            const completas = await Promise.all(
                filas.map((p) => obtenerPresentacionCompleta(db, p.id))
            );

            const enlaces = filas.map((p) => `/presentaciones/${p.id}`);
            return responder(res, 'GET', 200, completas, [], enlaces);
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });

    app.get('/presentaciones/:id', auth, async (req, res) => {
        try {
            const presentacion = await obtenerPresentacionCompleta(db, req.params.id);

            if (!presentacion) {
                return responder(res, 'GET', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'GET', 403, null, ['No tienes permiso sobre esta presentación'], ['/presentaciones']);
            }

            return responder(
                res,
                'GET',
                200,
                presentacion,
                [],
                [
                    `/presentaciones/${presentacion.id}/slides`,
                    `/presentaciones/${presentacion.id}/imagen`
                ]
            );
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });

    app.post('/presentaciones', auth, async (req, res) => {
        const { name, author, topic, slides = [] } = req.body;

        if (!name || !author || !topic) {
            return responder(
                res,
                'POST',
                400,
                null,
                ['Faltan datos obligatorios: name, author y topic'],
                ['/presentaciones']
            );
        }

        try {
            const ahora = new Date().toISOString();
            const resultado = await db.run(
                `INSERT INTO presentaciones (name, author, topic, createdAt, updatedAt, propietario_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
                [name, author, topic, ahora, ahora, req.propietario.id]
            );

            const presentacionId = resultado.lastID;
            const slidesAInsertar = slides.length > 0
                ? slides
                : [{ type: 'title', title: name, text: topic, order: 0 }];

            for (let i = 0; i < slidesAInsertar.length; i++) {
                const s = slidesAInsertar[i];
                await db.run(
                    `INSERT INTO slides (type, layout, title, text, imageUrl, imageTransform, "order", presentacion_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        s.type || 'content',
                        s.layout || null,
                        s.title || 'Sin título',
                        s.text || '',
                        s.imageUrl || null,
                        s.imageTransform ? JSON.stringify(s.imageTransform) : null,
                        s.order ?? i,
                        presentacionId
                    ]
                );
            }

            const creada = await obtenerPresentacionCompleta(db, presentacionId);
            return responder(
                res,
                'POST',
                201,
                creada,
                [],
                [`/presentaciones/${presentacionId}`, `/presentaciones/${presentacionId}/slides`]
            );
        } catch (error) {
            return responder(res, 'POST', 500, null, [error.message], []);
        }
    });

    const actualizarPresentacion = async (req, res) => {
        try {
            const existente = await db.get(
                'SELECT * FROM presentaciones WHERE id = ?',
                [req.params.id]
            );

            if (!existente) {
                return responder(res, req.method, 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (existente.propietario_id !== req.propietario.id) {
                return responder(res, req.method, 403, null, ['No tienes permiso para editar esta presentación'], ['/presentaciones']);
            }

            const name = req.body.name ?? existente.name;
            const author = req.body.author ?? existente.author;
            const topic = req.body.topic ?? existente.topic;
            const updatedAt = new Date().toISOString();

            await db.run(
                'UPDATE presentaciones SET name = ?, author = ?, topic = ?, updatedAt = ? WHERE id = ?',
                [name, author, topic, updatedAt, req.params.id]
            );

            const actualizada = await obtenerPresentacionCompleta(db, req.params.id);
            return responder(res, req.method, 200, actualizada, [], [`/presentaciones/${req.params.id}`]);
        } catch (error) {
            return responder(res, req.method, 500, null, [error.message], []);
        }
    };

    app.patch('/presentaciones/:id', auth, actualizarPresentacion);
    app.put('/presentaciones/:id', auth, actualizarPresentacion);

    app.delete('/presentaciones/:id', auth, async (req, res) => {
        try {
            const existente = await db.get(
                'SELECT * FROM presentaciones WHERE id = ?',
                [req.params.id]
            );

            if (!existente) {
                return responder(res, 'DELETE', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (existente.propietario_id !== req.propietario.id) {
                return responder(res, 'DELETE', 403, null, ['No tienes permiso para eliminar esta presentación'], ['/presentaciones']);
            }

            await db.run('DELETE FROM presentaciones WHERE id = ?', [req.params.id]);
            return responder(res, 'DELETE', 200, { eliminadoId: Number(req.params.id) }, [], ['/presentaciones']);
        } catch (error) {
            return responder(res, 'DELETE', 500, null, [error.message], []);
        }
    });

    app.get('/presentaciones/:id/slides', auth, async (req, res) => {
        try {
            const presentacion = await db.get('SELECT * FROM presentaciones WHERE id = ?', [req.params.id]);
            if (!presentacion) {
                return responder(res, 'GET', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'GET', 403, null, ['Acceso denegado'], ['/presentaciones']);
            }

            const slides = await db.all(
                'SELECT * FROM slides WHERE presentacion_id = ? ORDER BY "order" ASC',
                [req.params.id]
            );
            return responder(
                res,
                'GET',
                200,
                slides.map(formatearSlide),
                [],
                [`/presentaciones/${req.params.id}`]
            );
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });

    app.post('/presentaciones/:id/slides', auth, async (req, res) => {
        try {
            const presentacion = await db.get('SELECT * FROM presentaciones WHERE id = ?', [req.params.id]);
            if (!presentacion) {
                return responder(res, 'POST', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'POST', 403, null, ['Acceso denegado'], ['/presentaciones']);
            }

            const { type = 'content', layout = 'text-only', title, text = '', imageUrl = null, imageTransform = null, order } = req.body;
            if (!title) {
                return responder(res, 'POST', 400, null, ['El campo title es obligatorio'], [`/presentaciones/${req.params.id}/slides`]);
            }

            const total = await db.get('SELECT COUNT(*) as count FROM slides WHERE presentacion_id = ?', [req.params.id]);
            const ordenFinal = order ?? total.count;

            const resultado = await db.run(
                `INSERT INTO slides (type, layout, title, text, imageUrl, imageTransform, "order", presentacion_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    type,
                    layout,
                    title,
                    text,
                    imageUrl,
                    imageTransform ? JSON.stringify(imageTransform) : null,
                    ordenFinal,
                    req.params.id
                ]
            );

            await db.run('UPDATE presentaciones SET updatedAt = ? WHERE id = ?', [new Date().toISOString(), req.params.id]);

            const nuevoSlide = await db.get('SELECT * FROM slides WHERE id = ?', [resultado.lastID]);
            return responder(
                res,
                'POST',
                201,
                formatearSlide(nuevoSlide),
                [],
                [`/presentaciones/${req.params.id}/slides/${resultado.lastID}`, `/presentaciones/${req.params.id}`]
            );
        } catch (error) {
            return responder(res, 'POST', 500, null, [error.message], []);
        }
    });

    app.patch('/presentaciones/:id/slides/:slideId', auth, async (req, res) => {
        try {
            const presentacion = await db.get('SELECT * FROM presentaciones WHERE id = ?', [req.params.id]);
            if (!presentacion) {
                return responder(res, 'PATCH', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'PATCH', 403, null, ['Acceso denegado'], ['/presentaciones']);
            }

            const slide = await db.get(
                'SELECT * FROM slides WHERE id = ? AND presentacion_id = ?',
                [req.params.slideId, req.params.id]
            );
            if (!slide) {
                return responder(res, 'PATCH', 404, null, ['Slide no encontrado'], [`/presentaciones/${req.params.id}/slides`]);
            }

            const title = req.body.title ?? slide.title;
            const text = req.body.text ?? slide.text;
            const layout = req.body.layout ?? slide.layout;
            const imageUrl = req.body.imageUrl !== undefined ? req.body.imageUrl : slide.imageUrl;
            const imageTransform = req.body.imageTransform !== undefined
                ? (req.body.imageTransform ? JSON.stringify(req.body.imageTransform) : null)
                : slide.imageTransform;
            const order = req.body.order ?? slide.order;

            await db.run(
                `UPDATE slides SET title = ?, text = ?, layout = ?, imageUrl = ?, imageTransform = ?, "order" = ?
         WHERE id = ?`,
                [title, text, layout, imageUrl, imageTransform, order, req.params.slideId]
            );

            await db.run('UPDATE presentaciones SET updatedAt = ? WHERE id = ?', [new Date().toISOString(), req.params.id]);

            const actualizado = await db.get('SELECT * FROM slides WHERE id = ?', [req.params.slideId]);
            return responder(
                res,
                'PATCH',
                200,
                formatearSlide(actualizado),
                [],
                [`/presentaciones/${req.params.id}/slides`]
            );
        } catch (error) {
            return responder(res, 'PATCH', 500, null, [error.message], []);
        }
    });

    app.delete('/presentaciones/:id/slides/:slideId', auth, async (req, res) => {
        try {
            const presentacion = await db.get('SELECT * FROM presentaciones WHERE id = ?', [req.params.id]);
            if (!presentacion) {
                return responder(res, 'DELETE', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'DELETE', 403, null, ['Acceso denegado'], ['/presentaciones']);
            }

            const slide = await db.get(
                'SELECT * FROM slides WHERE id = ? AND presentacion_id = ?',
                [req.params.slideId, req.params.id]
            );
            if (!slide) {
                return responder(res, 'DELETE', 404, null, ['Slide no encontrado'], [`/presentaciones/${req.params.id}/slides`]);
            }

            await db.run('DELETE FROM slides WHERE id = ?', [req.params.slideId]);
            return responder(
                res,
                'DELETE',
                200,
                { slideEliminadoId: Number(req.params.slideId) },
                [],
                [`/presentaciones/${req.params.id}/slides`]
            );
        } catch (error) {
            return responder(res, 'DELETE', 500, null, [error.message], []);
        }
    });

    app.get('/presentaciones/:id/imagen', auth, async (req, res) => {
        try {
            const presentacion = await db.get('SELECT * FROM presentaciones WHERE id = ?', [req.params.id]);
            if (!presentacion) {
                return responder(res, 'GET', 404, null, ['Presentación no encontrada'], ['/presentaciones']);
            }
            if (presentacion.propietario_id !== req.propietario.id) {
                return responder(res, 'GET', 403, null, ['Acceso denegado'], ['/presentaciones']);
            }

            const slidesConImagen = await db.all(
                'SELECT id AS slideId, "order", imageUrl, imageTransform FROM slides WHERE presentacion_id = ? AND imageUrl IS NOT NULL ORDER BY "order" ASC',
                [req.params.id]
            );

            const imagenes = slidesConImagen.map((s) => ({
                slideId: s.slideId,
                order: s.order,
                imageUrl: s.imageUrl,
                imageTransform: s.imageTransform ? JSON.parse(s.imageTransform) : null
            }));

            return responder(res, 'GET', 200, imagenes, [], [`/presentaciones/${req.params.id}`]);
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });
}