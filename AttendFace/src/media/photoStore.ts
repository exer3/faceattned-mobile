import * as FileSystem from 'expo-file-system';

import { STUDENT_PHOTO_DIR } from '@/constants';

const dir = `${FileSystem.documentDirectory}${STUDENT_PHOTO_DIR}/`;

/** Normalize a bare native path (VisionCamera `photo.path`) to a file:// URI. */
export function toFileUri(pathOrUri: string): string {
  return pathOrUri.startsWith('file://') ? pathOrUri : `file://${pathOrUri}`;
}

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  }
}

/**
 * Persist a captured reference photo into the app document directory and return
 * its stable `file://` URI. The source temp file is left untouched.
 */
export async function saveStudentPhoto(sourceUriOrPath: string): Promise<string> {
  await ensureDir();
  const name = `student_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const dest = `${dir}${name}`;
  await FileSystem.copyAsync({ from: toFileUri(sourceUriOrPath), to: dest });
  return dest;
}

/** Best-effort delete of a previously saved student photo. */
export async function deleteStudentPhoto(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // ignore — orphaned file is harmless
  }
}
