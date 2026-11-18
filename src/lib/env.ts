import { z } from 'zod';

const envSchema = z.object({
  VITE_SUPABASE_URL: z
    .string('Variabel VITE_SUPABASE_URL wajib diisi.')
    .min(1, 'Variabel VITE_SUPABASE_URL tidak boleh kosong.')
    .pipe(z.string().url('Variabel VITE_SUPABASE_URL harus berupa URL yang valid.'))
    .pipe(
      z.string().refine(
        (url) => {
          try {
            return new URL(url).protocol === 'https:';
          } catch {
            return false;
          }
        },
        'Variabel VITE_SUPABASE_URL harus menggunakan protokol https://',
      ),
    ),
  VITE_SUPABASE_ANON_KEY: z
    .string('Variabel VITE_SUPABASE_ANON_KEY wajib diisi.')
    .min(1, 'Variabel VITE_SUPABASE_ANON_KEY tidak boleh kosong.'),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function parseEnv(raw: unknown): EnvConfig {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Konfigurasi environment harus berupa objek yang valid.');
  }

  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const errorMessages = result.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Validasi environment gagal: ${errorMessages}`);
  }

  return result.data;
}
