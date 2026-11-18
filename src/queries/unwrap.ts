interface LibResult<T> {
  data: T | null
  error: string | null
}

/** Converts the `{ data, error }` shape used in src/lib into a throwing promise for TanStack Query. */
export async function unwrap<T>(promise: Promise<LibResult<T>>, fallback = 'Gagal memuat data'): Promise<T> {
  const result = await promise
  if (result.error || result.data === null) {
    throw new Error(result.error || fallback)
  }
  return result.data
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Terjadi kesalahan tak terduga'
}
