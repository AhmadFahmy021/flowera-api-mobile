import { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL (`pg`) mengembalikan kolom NUMERIC/DECIMAL sebagai string supaya
 * presisi tidak hilang. Transformer ini mengubahnya kembali menjadi number agar
 * bentuk response API tidak berubah.
 */
export const decimalNumberTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | number | null) =>
    value === null || value === undefined ? value : Number(value),
};
