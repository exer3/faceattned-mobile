import * as SQLite from 'expo-sqlite';

import type {
  AttendanceRecord,
  AttendanceStatus,
  ClassRoom,
  Session,
  Student,
} from '@/types';

const DB_NAME = 'attendface.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Lazily open (once) and migrate the database. */
export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await migrate(db);
      return db;
    })();
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS classes (
      id   INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      full_name  TEXT NOT NULL,
      photo_uri  TEXT,
      embedding  TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id   INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      date       TEXT NOT NULL,
      started_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      status     TEXT NOT NULL CHECK (status IN ('present','absent')),
      matched_at TEXT,
      UNIQUE (session_id, student_id)
    );
  `);
}

/* ----------------------------- row mappers ------------------------------ */

interface StudentRow {
  id: number;
  class_id: number;
  full_name: string;
  photo_uri: string | null;
  embedding: string;
}

function mapStudent(row: StudentRow): Student {
  return {
    id: row.id,
    classId: row.class_id,
    fullName: row.full_name,
    photoUri: row.photo_uri,
    embedding: JSON.parse(row.embedding) as number[],
  };
}

/* ------------------------------- classes -------------------------------- */

export async function listClasses(): Promise<ClassRoom[]> {
  const db = await getDb();
  return db.getAllAsync<ClassRoom>('SELECT id, name FROM classes ORDER BY name COLLATE NOCASE');
}

export async function getClass(id: number): Promise<ClassRoom | null> {
  const db = await getDb();
  return db.getFirstAsync<ClassRoom>('SELECT id, name FROM classes WHERE id = ?', id);
}

export async function createClass(name: string): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO classes (name) VALUES (?)', name.trim());
  return res.lastInsertRowId;
}

export async function updateClass(id: number, name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE classes SET name = ? WHERE id = ?', name.trim(), id);
}

export async function deleteClass(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM classes WHERE id = ?', id);
}

/* ------------------------------- students ------------------------------- */

export async function listStudents(classId: number): Promise<Student[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<StudentRow>(
    'SELECT * FROM students WHERE class_id = ? ORDER BY full_name COLLATE NOCASE',
    classId,
  );
  return rows.map(mapStudent);
}

export async function createStudent(input: {
  classId: number;
  fullName: string;
  photoUri: string | null;
  embedding: number[];
}): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync(
    'INSERT INTO students (class_id, full_name, photo_uri, embedding) VALUES (?, ?, ?, ?)',
    input.classId,
    input.fullName.trim(),
    input.photoUri,
    JSON.stringify(input.embedding),
  );
  return res.lastInsertRowId;
}

export async function deleteStudent(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM students WHERE id = ?', id);
}

export async function countStudents(classId: number): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM students WHERE class_id = ?',
    classId,
  );
  return row?.n ?? 0;
}

/* ------------------------------- sessions ------------------------------- */

/**
 * Create a session and seed every enrolled student as 'absent'. Check-ins then
 * flip rows to 'present', so anyone never matched stays absent by construction.
 */
export async function startSession(classId: number): Promise<Session> {
  const db = await getDb();
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const startedAt = now.toISOString();

  let session!: Session;
  await db.withTransactionAsync(async () => {
    const res = await db.runAsync(
      'INSERT INTO sessions (class_id, date, started_at) VALUES (?, ?, ?)',
      classId,
      date,
      startedAt,
    );
    const sessionId = res.lastInsertRowId;
    await db.runAsync(
      `INSERT INTO attendance (session_id, student_id, status, matched_at)
       SELECT ?, id, 'absent', NULL FROM students WHERE class_id = ?`,
      sessionId,
      classId,
    );
    session = { id: sessionId, classId, date, startedAt };
  });
  return session;
}

export async function getSession(id: number): Promise<Session | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{
    id: number;
    class_id: number;
    date: string;
    started_at: string;
  }>('SELECT * FROM sessions WHERE id = ?', id);
  if (!row) return null;
  return { id: row.id, classId: row.class_id, date: row.date, startedAt: row.started_at };
}

export async function listSessions(classId: number): Promise<Session[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    class_id: number;
    date: string;
    started_at: string;
  }>('SELECT * FROM sessions WHERE class_id = ? ORDER BY started_at DESC', classId);
  return rows.map((r) => ({
    id: r.id,
    classId: r.class_id,
    date: r.date,
    startedAt: r.started_at,
  }));
}

/* ------------------------------ attendance ------------------------------ */

export async function setAttendanceStatus(
  sessionId: number,
  studentId: number,
  status: AttendanceStatus,
): Promise<void> {
  const db = await getDb();
  const matchedAt = status === 'present' ? new Date().toISOString() : null;
  await db.runAsync(
    `UPDATE attendance SET status = ?, matched_at = ?
     WHERE session_id = ? AND student_id = ?`,
    status,
    matchedAt,
    sessionId,
    studentId,
  );
}

/**
 * Finalize a session: force every enrolled student NOT in `presentStudentIds`
 * to 'absent'. Students are already seeded absent at session start, so this is
 * mainly a safety net that guarantees "anyone not recognized is marked absent".
 */
export async function markRemainingAbsent(
  sessionId: number,
  presentStudentIds: number[],
): Promise<void> {
  const db = await getDb();
  if (presentStudentIds.length === 0) {
    await db.runAsync(
      `UPDATE attendance SET status = 'absent', matched_at = NULL WHERE session_id = ?`,
      sessionId,
    );
    return;
  }
  const placeholders = presentStudentIds.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE attendance SET status = 'absent', matched_at = NULL
     WHERE session_id = ? AND student_id NOT IN (${placeholders})`,
    sessionId,
    ...presentStudentIds,
  );
}

export async function getAttendanceRecords(
  sessionId: number,
): Promise<AttendanceRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{
    id: number;
    session_id: number;
    student_id: number;
    status: AttendanceStatus;
    matched_at: string | null;
    full_name: string;
  }>(
    `SELECT a.id, a.session_id, a.student_id, a.status, a.matched_at, s.full_name
     FROM attendance a
     JOIN students s ON s.id = a.student_id
     WHERE a.session_id = ?
     ORDER BY s.full_name COLLATE NOCASE`,
    sessionId,
  );
  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id,
    studentId: r.student_id,
    status: r.status,
    matchedAt: r.matched_at,
    fullName: r.full_name,
  }));
}
