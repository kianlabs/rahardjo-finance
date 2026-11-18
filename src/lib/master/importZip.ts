export const ZIP_LIMITS = {
  maxEntries: 200,
  maxUncompressedBytes: 25 * 1024 * 1024,
} as const

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const EOCD_MIN_SIZE = 22
const MAX_COMMENT = 0xffff
const MAX_CENTRAL_BYTES = 512 * 1024

export const ZIP_TOO_MANY_ENTRIES = 'File .xlsx berisi terlalu banyak bagian. Gunakan file Excel biasa tanpa lampiran.'
export const ZIP_TOO_LARGE = 'Isi file .xlsx terlalu besar setelah dibuka (maksimal 25 MB). Kurangi isinya.'

export interface ZipDirectoryInfo {
  entries: number
  centralSize: number
  centralOffset: number
}

/** Finds the end-of-central-directory record in the tail of a zip file; null when absent. */
export function parseEndOfCentralDirectory(tail: Uint8Array): ZipDirectoryInfo | null {
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength)
  for (let i = tail.length - EOCD_MIN_SIZE; i >= 0; i--) {
    if (view.getUint32(i, true) !== EOCD_SIGNATURE) continue
    return {
      entries: view.getUint16(i + 10, true),
      centralSize: view.getUint32(i + 12, true),
      centralOffset: view.getUint32(i + 16, true),
    }
  }
  return null
}

/** Sums the declared uncompressed sizes in a central directory; null when it is malformed. */
export function sumUncompressedBytes(central: Uint8Array, entries: number): number | null {
  const view = new DataView(central.buffer, central.byteOffset, central.byteLength)
  let position = 0
  let total = 0
  for (let n = 0; n < entries; n++) {
    if (position + 46 > central.length || view.getUint32(position, true) !== CENTRAL_SIGNATURE) return null
    total += view.getUint32(position + 24, true)
    const nameLength = view.getUint16(position + 28, true)
    const extraLength = view.getUint16(position + 30, true)
    const commentLength = view.getUint16(position + 32, true)
    position += 46 + nameLength + extraLength + commentLength
  }
  return total
}

/** Returns an Indonesian message when the zip declares too much content, otherwise null. */
export function zipLimitProblem(info: ZipDirectoryInfo, central: Uint8Array | null): string | null {
  if (info.entries > ZIP_LIMITS.maxEntries) return ZIP_TOO_MANY_ENTRIES
  if (!central) return null
  const total = sumUncompressedBytes(central, info.entries)
  if (total !== null && total > ZIP_LIMITS.maxUncompressedBytes) return ZIP_TOO_LARGE
  return null
}

/** Reads only the zip directory from the file. Any trouble reading returns null (size limit still applies). */
export async function checkXlsxZip(file: Blob): Promise<string | null> {
  try {
    const tailStart = Math.max(0, file.size - EOCD_MIN_SIZE - MAX_COMMENT)
    const tail = new Uint8Array(await file.slice(tailStart).arrayBuffer())
    const info = parseEndOfCentralDirectory(tail)
    if (!info) return null
    if (info.entries > ZIP_LIMITS.maxEntries) return ZIP_TOO_MANY_ENTRIES
    const readable = info.centralSize <= MAX_CENTRAL_BYTES && info.centralOffset + info.centralSize <= file.size
    const central = readable
      ? new Uint8Array(await file.slice(info.centralOffset, info.centralOffset + info.centralSize).arrayBuffer())
      : null
    return zipLimitProblem(info, central)
  } catch {
    return null
  }
}
