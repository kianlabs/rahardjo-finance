export const ZIP_LIMITS = {
  maxEntries: 200,
  maxUncompressedBytes: 25 * 1024 * 1024,
} as const

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const EOCD_MIN_SIZE = 22
const MAX_COMMENT = 0xffff
const MAX_CENTRAL_BYTES = 512 * 1024
const ZIP64_UINT32_SENTINEL = 0xffffffff
const ZIP64_UINT16_SENTINEL = 0xffff

export const ZIP_TOO_MANY_ENTRIES = 'File .xlsx berisi terlalu banyak bagian. Gunakan file Excel biasa tanpa lampiran.'
export const ZIP_TOO_LARGE = 'Isi file .xlsx terlalu besar setelah dibuka (maksimal 25 MB). Kurangi isinya.'
export const ZIP_INVALID = 'File .xlsx tidak valid, rusak, atau tidak didukung (ZIP64). Gunakan file Excel biasa.'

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

/** Sums the declared uncompressed sizes in a central directory; null when it is malformed or ZIP64. */
export function sumUncompressedBytes(central: Uint8Array, entries: number): number | null {
  const view = new DataView(central.buffer, central.byteOffset, central.byteLength)
  let position = 0
  let total = 0
  for (let n = 0; n < entries; n++) {
    if (position + 46 > central.length || view.getUint32(position, true) !== CENTRAL_SIGNATURE) return null
    const compressed = view.getUint32(position + 20, true)
    const uncompressed = view.getUint32(position + 24, true)
    if (compressed === ZIP64_UINT32_SENTINEL || uncompressed === ZIP64_UINT32_SENTINEL) return null
    total += uncompressed
    const nameLength = view.getUint16(position + 28, true)
    const extraLength = view.getUint16(position + 30, true)
    const commentLength = view.getUint16(position + 32, true)
    position += 46 + nameLength + extraLength + commentLength
  }
  return total
}

/** Returns an Indonesian message when the zip is invalid or declares too much content, otherwise null. */
export function zipLimitProblem(info: ZipDirectoryInfo, central: Uint8Array | null): string | null {
  if (
    info.entries === ZIP64_UINT16_SENTINEL ||
    info.centralSize === ZIP64_UINT32_SENTINEL ||
    info.centralOffset === ZIP64_UINT32_SENTINEL
  ) {
    return ZIP_INVALID
  }
  if (info.entries > ZIP_LIMITS.maxEntries) return ZIP_TOO_MANY_ENTRIES
  if (!central) return ZIP_INVALID
  const total = sumUncompressedBytes(central, info.entries)
  if (total === null) return ZIP_INVALID
  if (total > ZIP_LIMITS.maxUncompressedBytes) return ZIP_TOO_LARGE
  return null
}

/** Reads only the zip directory from the file. Fails closed on malformed, unreadable, or ZIP64 archives. */
export async function checkXlsxZip(file: Blob): Promise<string | null> {
  try {
    const tailStart = Math.max(0, file.size - EOCD_MIN_SIZE - MAX_COMMENT)
    const tail = new Uint8Array(await file.slice(tailStart).arrayBuffer())
    const info = parseEndOfCentralDirectory(tail)
    if (!info) return ZIP_INVALID
    if (
      info.entries === ZIP64_UINT16_SENTINEL ||
      info.centralSize === ZIP64_UINT32_SENTINEL ||
      info.centralOffset === ZIP64_UINT32_SENTINEL
    ) {
      return ZIP_INVALID
    }
    if (info.entries > ZIP_LIMITS.maxEntries) return ZIP_TOO_MANY_ENTRIES
    if (info.centralSize > MAX_CENTRAL_BYTES || info.centralOffset + info.centralSize > file.size) {
      return ZIP_INVALID
    }
    const central = new Uint8Array(
      await file.slice(info.centralOffset, info.centralOffset + info.centralSize).arrayBuffer(),
    )
    return zipLimitProblem(info, central)
  } catch {
    return ZIP_INVALID
  }
}
