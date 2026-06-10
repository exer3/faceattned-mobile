/** Shared domain types. DB rows map 1:1 to these (snake_case columns -> camelCase). */

export interface ClassRoom {
  id: number;
  name: string;
}

export interface Student {
  id: number;
  classId: number;
  fullName: string;
  /** `file://` URI of the saved reference photo in the document directory. */
  photoUri: string | null;
  /** L2-normalized face embedding, length === EMBEDDING_SIZE. */
  embedding: number[];
}

export interface Session {
  id: number;
  classId: number;
  /** ISO date (YYYY-MM-DD) the session was held. */
  date: string;
  /** ISO timestamp when the session started. */
  startedAt: string;
}

export type AttendanceStatus = 'present' | 'absent';

export interface Attendance {
  id: number;
  sessionId: number;
  studentId: number;
  status: AttendanceStatus;
  /** ISO timestamp of the match, or null if never marked present. */
  matchedAt: string | null;
}

/** Attendance joined with the student's name, for results screens / CSV. */
export interface AttendanceRecord extends Attendance {
  fullName: string;
}

/** Result of comparing a probe embedding against an enrolled student. */
export interface MatchResult {
  student: Student;
  similarity: number;
}
