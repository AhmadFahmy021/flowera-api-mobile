/** Isi `errors[0]` dari Expo Push API bila satu request ditolak seluruhnya. */
export interface ExpoRequestError {
  code?: string;
  message?: string;
  details?: unknown;
}

/**
 * Satu akun bisa login di beberapa aplikasi Flowera (project Expo berbeda),
 * sedangkan Expo menolak satu request yang mencampur project
 * (`PUSH_TOO_MANY_EXPERIENCE_IDS`). `details` pada error itu memetakan nama
 * project ke token miliknya, jadi token bisa dikirim ulang per project.
 *
 * Mengembalikan `null` bila errornya lain atau pembagiannya tidak jelas.
 */
export function groupTokensByProject(
  error: ExpoRequestError | undefined,
  tokens: string[],
): string[][] | null {
  if (error?.code !== 'PUSH_TOO_MANY_EXPERIENCE_IDS') return null;
  if (!error.details || typeof error.details !== 'object') return null;

  const groups = Object.values(error.details as Record<string, unknown>)
    .filter((group): group is string[] => Array.isArray(group))
    .map((group) => tokens.filter((token) => group.includes(token)))
    .filter((group) => group.length > 0);

  // Kurang dari dua kelompok berarti request berikutnya pasti gagal lagi.
  return groups.length > 1 ? groups : null;
}
