function readUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    className: row.class_name,
    role: row.role,
    avatar: row.avatar,
    passwordHash: row.password_hash,
  };
}

function readAttempt(row) {
  return {
    id: row.id,
    studentId: row.student_id,
    questionId: row.question_id,
    questionTitle: row.question_title,
    level: row.question_level,
    correct: Boolean(row.correct),
    constraints: JSON.parse(row.constraints_json),
    createdAt: row.created_at,
  };
}

export function createRepository(database) {
  async function first(statement, values) {
    const [row] = await database.all(statement, values);
    return row;
  }

  return {
    kind: database.kind,
    close: () => database.close(),
    lock: (key) => database.lock(key),
    transaction: (action) => database.transaction((connection) => action(createRepository(connection))),

    async hasMarker(key) {
      return Boolean(await first('SELECT key FROM app_meta WHERE key = ?', [key]));
    },
    setMarker(key) {
      return database.run('INSERT INTO app_meta (key, value) VALUES (?, ?)', [key, '1']);
    },

    async userByUsername(username) {
      return readUser(await first('SELECT * FROM users WHERE username = ?', [username]));
    },
    async userById(id) {
      return readUser(await first('SELECT * FROM users WHERE id = ?', [id]));
    },
    async addUser({ id, username, name, className, role, avatar, passwordHash }) {
      await database.run(
        'INSERT INTO users (id, username, name, class_name, role, avatar, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [id, username, name, className, role, avatar, passwordHash],
      );
    },
    async students(className) {
      const filter = typeof className === 'string' ? ' AND class_name = ?' : '';
      const rows = await database.all(
        `SELECT * FROM users WHERE role = 'student'${filter} ORDER BY name, id`,
        filter ? [className] : [],
      );
      return rows.map(readUser);
    },
    async userBySession(tokenHash, now) {
      return readUser(await first(
        'SELECT users.* FROM users JOIN sessions ON users.id = sessions.user_id WHERE token_hash = ? AND expires_at > ?',
        [tokenHash, now],
      ));
    },
    addSession(tokenHash, userId, expiresAt) {
      return database.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenHash, userId, expiresAt]);
    },
    removeSession(tokenHash) {
      return database.run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash]);
    },
    removeExpiredSessions(now) {
      return database.run('DELETE FROM sessions WHERE expires_at <= ?', [now]);
    },

    async questions() {
      const rows = await database.all('SELECT data FROM questions WHERE deleted_at IS NULL ORDER BY level, position, id');
      return rows.map(({ data }) => JSON.parse(data));
    },
    async question(id) {
      const row = await first('SELECT data FROM questions WHERE id = ? AND deleted_at IS NULL', [id]);
      return row ? JSON.parse(row.data) : null;
    },
    addQuestion(question) {
      return database.run(
        'INSERT INTO questions (id, level, position, data) VALUES (?, ?, ?, ?)',
        [question.id, question.level, question.position, JSON.stringify(question)],
      );
    },
    updateQuestion(question) {
      return database.run(
        'UPDATE questions SET level = ?, position = ?, data = ? WHERE id = ? AND deleted_at IS NULL',
        [question.level, question.position, JSON.stringify(question), question.id],
      );
    },
    archiveQuestion(id, now) {
      return database.run('UPDATE questions SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL', [now, id]);
    },

    async attempts(studentId) {
      const filter = studentId ? ' WHERE student_id = ?' : '';
      const rows = await database.all(`SELECT * FROM attempts${filter} ORDER BY created_at DESC, id DESC`, studentId ? [studentId] : []);
      return rows.map(readAttempt);
    },
    async questionAttemptCount(studentId, questionId) {
      const row = await first('SELECT COUNT(*) AS count FROM attempts WHERE student_id = ? AND question_id = ?', [studentId, questionId]);
      return Number(row.count);
    },
    addAttempt(attempt) {
      return database.run(
        `INSERT INTO attempts (id, student_id, question_id, question_title, question_level, card_ids, correct, constraints_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [attempt.id, attempt.studentId, attempt.question.id, attempt.question.title, attempt.question.level, JSON.stringify(attempt.cardIds),
          Number(attempt.correct), JSON.stringify(attempt.constraints), attempt.createdAt],
      );
    },
    async completions(studentId) {
      const filter = studentId ? ' WHERE student_id = ?' : '';
      return database.all(
        `SELECT student_id AS "studentId", question_id AS "questionId", stars FROM completions${filter}`,
        studentId ? [studentId] : [],
      );
    },
    addCompletion(studentId, questionId, stars, now) {
      return database.run(
        'INSERT INTO completions (student_id, question_id, stars, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING',
        [studentId, questionId, stars, now],
      );
    },
  };
}
