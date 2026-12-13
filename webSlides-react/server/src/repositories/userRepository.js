const toUser = (row) =>
  row && { id: row.id, email: row.email, passwordHash: row.password_hash, createdAt: row.created_at };

export function createUserRepository(db) {
  const insert = db.prepare(
    'INSERT INTO users (id, email, password_hash, created_at) VALUES (@id, @email, @passwordHash, @createdAt)',
  );
  const byEmail = db.prepare('SELECT * FROM users WHERE email = ?');
  const byId = db.prepare('SELECT * FROM users WHERE id = ?');

  return {
    create({ id, email, passwordHash }) {
      const createdAt = new Date().toISOString();
      insert.run({ id, email, passwordHash, createdAt });
      return { id, email, passwordHash, createdAt };
    },
    findByEmail: (email) => toUser(byEmail.get(email)),
    findById: (id) => toUser(byId.get(id)),
  };
}
