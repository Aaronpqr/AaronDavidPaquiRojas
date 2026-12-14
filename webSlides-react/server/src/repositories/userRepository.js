const toUser = (row) =>
  row && {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
  };

export function createUserRepository(db) {
  if (db?.dialect === 'pg') {
    const { pool } = db;
    return {
      async create({ id, email, passwordHash }) {
        const createdAt = new Date().toISOString();
        await pool.query(
          'INSERT INTO users (id, email, password_hash, created_at) VALUES ($1, $2, $3, $4)',
          [id, email, passwordHash, createdAt],
        );
        return { id, email, passwordHash, createdAt };
      },
      async findByEmail(email) {
        const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        return toUser(rows[0]);
      },
      async findById(id) {
        const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        return toUser(rows[0]);
      },
    };
  }

  const insert = db.prepare(
    'INSERT INTO users (id, email, password_hash, created_at) VALUES (@id, @email, @passwordHash, @createdAt)',
  );
  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const byId = db.prepare('SELECT * FROM users WHERE id = ?');

  return {
    async create({ id, email, passwordHash }) {
      const createdAt = new Date().toISOString();
      insert.run({ id, email, passwordHash, createdAt });
      return { id, email, passwordHash, createdAt };
    },
    async findByEmail(email) {
      return toUser(byEmail.get(email));
    },
    async findById(id) {
      return toUser(byId.get(id));
    },
  };
}