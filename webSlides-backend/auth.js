import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const SECRET_KEY = 'webslides_clave_secreta_jwt';

export function verificarToken(responder) {
    return (req, res, next) => {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];

        if (!token) {
            return responder(
                res,
                req.method,
                401,
                null,
                ['Acceso denegado: falta el token JWT en la cabecera Authorization (Bearer <token>)'],
                ['/propietarios/login']
            );
        }

        jwt.verify(token, SECRET_KEY, (err, decoded) => {
            if (err) {
                return responder(
                    res,
                    req.method,
                    403,
                    null,
                    ['Token JWT inválido o expirado'],
                    ['/propietarios/login']
                );
            }

            req.propietario = decoded;
            next();
        });
    };
}

export function registrarRutasAuth(app, db, responder) {
    app.post('/propietarios', async (req, res) => {
        const { nombre, email, password } = req.body;

        if (!nombre || !email || !password) {
            return responder(
                res,
                'POST',
                400,
                null,
                ['Faltan datos obligatorios: nombre, email y password'],
                ['/propietarios']
            );
        }

        try {
            const passwordHash = await bcrypt.hash(password, 10);
            const resultado = await db.run(
                'INSERT INTO propietarios (nombre, email, password) VALUES (?, ?, ?)',
                [nombre, email, passwordHash]
            );

            return responder(
                res,
                'POST',
                201,
                { id: resultado.lastID, nombre, email },
                [],
                ['/propietarios/login', `/propietarios/${resultado.lastID}`]
            );
        } catch (error) {
            if (error.message.includes('UNIQUE')) {
                return responder(
                    res,
                    'POST',
                    409,
                    null,
                    ['Ese correo electrónico ya está registrado'],
                    ['/propietarios/login']
                );
            }
            return responder(res, 'POST', 500, null, [error.message], []);
        }
    });

    app.post('/propietarios/login', async (req, res) => {
        const { email, password } = req.body;

        if (!email || !password) {
            return responder(
                res,
                'POST',
                400,
                null,
                ['Debes enviar email y password'],
                ['/propietarios/login']
            );
        }

        try {
            const propietario = await db.get(
                'SELECT * FROM propietarios WHERE email = ?',
                [email]
            );

            if (!propietario || !(await bcrypt.compare(password, propietario.password))) {
                return responder(
                    res,
                    'POST',
                    401,
                    null,
                    ['Credenciales incorrectas'],
                    ['/propietarios/login']
                );
            }

            const token = jwt.sign(
                { id: propietario.id, email: propietario.email },
                SECRET_KEY,
                { expiresIn: '24h' }
            );

            return responder(
                res,
                'POST',
                200,
                {
                    token,
                    propietario: {
                        id: propietario.id,
                        nombre: propietario.nombre,
                        email: propietario.email
                    }
                },
                [],
                ['/presentaciones']
            );
        } catch (error) {
            return responder(res, 'POST', 500, null, [error.message], []);
        }
    });

    app.get('/propietarios', async (req, res) => {
        try {
            const lista = await db.all('SELECT id, nombre, email FROM propietarios');
            return responder(res, 'GET', 200, lista, [], ['/propietarios']);
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });

    app.get('/propietarios/:id', async (req, res) => {
        try {
            const propietario = await db.get(
                'SELECT id, nombre, email FROM propietarios WHERE id = ?',
                [req.params.id]
            );

            if (!propietario) {
                return responder(res, 'GET', 404, null, ['Propietario no encontrado'], ['/propietarios']);
            }

            return responder(res, 'GET', 200, propietario, [], ['/propietarios', '/presentaciones']);
        } catch (error) {
            return responder(res, 'GET', 500, null, [error.message], []);
        }
    });
}
