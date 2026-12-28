/**
 * Kolom `USERS` yang tidak boleh pernah keluar di respons API: hash password,
 * refresh token (bisa dipakai membajak sesi), dan ID Google.
 *
 * Entity `User` tidak memakai `select: false` (login butuh membaca
 * password), jadi respons yang memuat user — langsung atau lewat relasi —
 * wajib melewati helper ini.
 */
const SECRET_USER_FIELDS = ['password', 'refreshToken', 'googleId'] as const;

type SecretField = (typeof SECRET_USER_FIELDS)[number];

export type SafeUser<T> = Omit<T, SecretField> & { hasPassword?: boolean };

/** Salinan user tanpa kolom rahasia. `null`/`undefined` dikembalikan apa adanya. */
export function toSafeUser<T extends object>(
  user: T | null | undefined,
): SafeUser<T> | null | undefined {
  if (!user) return user as null | undefined;

  const copy: Record<string, unknown> = { ...(user as Record<string, unknown>) };
  for (const field of SECRET_USER_FIELDS) delete copy[field];
  return copy as SafeUser<T>;
}

/**
 * Bersihkan objek yang punya relasi user di properti `key`
 * (mis. `seller.user`, `order.user_id`).
 */
export function withSafeUser<T extends object, K extends keyof T>(
  entity: T | null | undefined,
  key: K,
): T | null | undefined {
  if (!entity) return entity;
  const nested = entity[key];
  if (!nested || typeof nested !== 'object') return entity;
  return { ...entity, [key]: toSafeUser(nested as object) } as T;
}

/** Data pembeli yang boleh dilihat penjual pada sebuah pesanan. */
const ORDER_CUSTOMER_FIELDS = [
  'id',
  'name',
  'email',
  'phone_number',
  'avatar',
] as const;

/**
 * Pembeli untuk penjual: hanya kolom di atas, supaya kolom baru di `User`
 * tidak otomatis ikut terkirim.
 */
export function toOrderCustomer(
  user: object | null | undefined,
): Record<string, unknown> | null {
  if (!user) return null;

  const source = user as Record<string, unknown>;
  return Object.fromEntries(
    ORDER_CUSTOMER_FIELDS.map((field) => [field, source[field] ?? null]),
  );
}
