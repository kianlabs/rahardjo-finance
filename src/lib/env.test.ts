import { describe, expect, it } from 'vitest';

import { parseEnv } from './env';

describe('parseEnv', () => {
  const validUrl = 'https://rahardjo-finance.supabase.co';
  const validKey = 'anon-public-key-sample-12345';

  it('mengembalikan konfigurasi yang valid saat variabel lengkap dan benar', () => {
    const raw = {
      VITE_SUPABASE_URL: validUrl,
      VITE_SUPABASE_ANON_KEY: validKey,
    };

    const config = parseEnv(raw);

    expect(config).toEqual({
      VITE_SUPABASE_URL: validUrl,
      VITE_SUPABASE_ANON_KEY: validKey,
    });
  });

  it('melempar error bahasa Indonesia saat VITE_SUPABASE_URL hilang', () => {
    const raw = {
      VITE_SUPABASE_ANON_KEY: validKey,
    };

    expect(() => parseEnv(raw)).toThrowError(
      /Variabel VITE_SUPABASE_URL wajib diisi/,
    );
  });

  it('melempar error bahasa Indonesia saat VITE_SUPABASE_URL tidak menggunakan protokol https://', () => {
    const raw = {
      VITE_SUPABASE_URL: 'http://rahardjo-finance.supabase.co',
      VITE_SUPABASE_ANON_KEY: validKey,
    };

    expect(() => parseEnv(raw)).toThrowError(
      /Variabel VITE_SUPABASE_URL harus menggunakan protokol https:\/\//,
    );
  });

  it('melempar error bahasa Indonesia saat VITE_SUPABASE_ANON_KEY kosong', () => {
    const raw = {
      VITE_SUPABASE_URL: validUrl,
      VITE_SUPABASE_ANON_KEY: '',
    };

    expect(() => parseEnv(raw)).toThrowError(
      /Variabel VITE_SUPABASE_ANON_KEY tidak boleh kosong/,
    );
  });

  it('memastikan pesan error tidak pernah membocorkan nilai API key', () => {
    const sensitiveKey = 'super-secret-token-must-never-be-printed-in-errors';
    const invalidInputs = [
      {
        VITE_SUPABASE_URL: 'http://insecure-domain.com',
        VITE_SUPABASE_ANON_KEY: sensitiveKey,
      },
      {
        VITE_SUPABASE_URL: 'bukan-sebuah-url',
        VITE_SUPABASE_ANON_KEY: sensitiveKey,
      },
      {
        VITE_SUPABASE_ANON_KEY: sensitiveKey,
      },
    ];

    for (const raw of invalidInputs) {
      try {
        parseEnv(raw);
        expect.unreachable('parseEnv harus melempar error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        const err = error as Error;
        expect(err.message).not.toContain(sensitiveKey);
      }
    }
  });

  it('melempar error saat input bukan berupa objek', () => {
    expect(() => parseEnv(null)).toThrowError(
      /Konfigurasi environment harus berupa objek yang valid/,
    );
    expect(() => parseEnv('invalid-string')).toThrowError(
      /Konfigurasi environment harus berupa objek yang valid/,
    );
  });
});
