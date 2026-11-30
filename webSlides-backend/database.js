import sqlite3 from 'sqlite3';
import { open } from 'sqlite';

export async function conectarDB() {
    const db = await open({
        filename: './webslides.sqlite',
        driver: sqlite3.Database
    });

    await db.exec('PRAGMA foreign_keys = ON;');

    await db.exec(`
    CREATE TABLE IF NOT EXISTS propietarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    );
  `);

    await db.exec(`
    CREATE TABLE IF NOT EXISTS presentaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      author TEXT NOT NULL,
      topic TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      propietario_id INTEGER NOT NULL,
      FOREIGN KEY (propietario_id) REFERENCES propietarios(id) ON DELETE CASCADE
    );
  `);

    await db.exec(`
    CREATE TABLE IF NOT EXISTS slides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      layout TEXT DEFAULT NULL,
      title TEXT NOT NULL,
      text TEXT NOT NULL DEFAULT '',
      imageUrl TEXT DEFAULT NULL,
      imageTransform TEXT DEFAULT NULL,
      "order" INTEGER NOT NULL,
      presentacion_id INTEGER NOT NULL,
      FOREIGN KEY (presentacion_id) REFERENCES presentaciones(id) ON DELETE CASCADE
    );
  `);

    return db;
}