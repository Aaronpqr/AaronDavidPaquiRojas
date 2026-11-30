import express from 'express';
import cors from 'cors';
import { conectarDB } from './database.js';
import { registrarRutasAuth } from './auth.js';
import { registrarRutasPresentaciones } from './presentaciones.js';

const app = express();
const PORT = 8080;

app.use(cors());
app.use(express.json());

export function responder(res, metodo, codigo, ans = null, err = [], nav = []) {
    return res.status(codigo).json({
        http_status: [metodo, String(codigo)],
        ans,
        err,
        nav
    });
}

export const db = await conectarDB();
console.log('Base de datos SQLite conectada y tablas creadas.');

app.get('/', (req, res) => {
    responder(
        res,
        'GET',
        200,
        { mensaje: 'API REST de WebSlides funcionando' },
        [],
        ['/propietarios', '/propietarios/login', '/presentaciones']
    );
});

registrarRutasAuth(app, db, responder);
registrarRutasPresentaciones(app, db, responder);

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});