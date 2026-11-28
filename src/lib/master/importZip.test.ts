import { describe, expect, it } from 'vitest'
import {
  checkXlsxZip,
  parseEndOfCentralDirectory,
  sumUncompressedBytes,
  zipLimitProblem,
  ZIP_INVALID,
  ZIP_TOO_LARGE,
  ZIP_TOO_MANY_ENTRIES,
} from './importZip'

function centralEntry(size: number, name = 'a.xml'): number[] {
  const bytes = new Uint8Array(46 + name.length)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, 0x02014b50, true)
  view.setUint32(24, size, true)
  view.setUint16(28, name.length, true)
  return [...bytes]
}

function eocd(entries: number, centralSize: number, centralOffset: number): Uint8Array {
  const bytes = new Uint8Array(22)
  const view = new DataView(bytes.buffer)
  view.setUint32(0, 0x06054b50, true)
  view.setUint16(10, entries, true)
  view.setUint32(12, centralSize, true)
  view.setUint32(16, centralOffset, true)
  return bytes
}

describe('zip directory checks', () => {
  it('should read the directory info and sum declared sizes', () => {
    const central = new Uint8Array([...centralEntry(100), ...centralEntry(250)])
    const info = parseEndOfCentralDirectory(new Uint8Array([1, 2, 3, ...eocd(2, central.length, 10)]))
    expect(info).toEqual({ entries: 2, centralSize: central.length, centralOffset: 10 })
    expect(sumUncompressedBytes(central, 2)).toBe(350)
    expect(zipLimitProblem(info!, central)).toBeNull()
  })
  it('should reject a declared total above 25 MB', () => {
    const central = new Uint8Array([...centralEntry(20 * 1024 * 1024), ...centralEntry(6 * 1024 * 1024)])
    expect(zipLimitProblem({ entries: 2, centralSize: central.length, centralOffset: 0 }, central)).toBe(ZIP_TOO_LARGE)
  })
  it('should reject more than 200 entries', () => {
    expect(zipLimitProblem({ entries: 201, centralSize: 0, centralOffset: 0 }, null)).toBe(ZIP_TOO_MANY_ENTRIES)
  })
  it('should fail closed on malformed data and ZIP64 sentinels', async () => {
    expect(parseEndOfCentralDirectory(new Uint8Array(10))).toBeNull()
    expect(sumUncompressedBytes(new Uint8Array(10), 1)).toBeNull()
    expect(zipLimitProblem({ entries: 1, centralSize: 10, centralOffset: 0 }, new Uint8Array(10))).toBe(ZIP_INVALID)
    expect(zipLimitProblem({ entries: 1, centralSize: 10, centralOffset: 0 }, null)).toBe(ZIP_INVALID)

    const zip64Central = new Uint8Array([...centralEntry(0xffffffff)])
    expect(sumUncompressedBytes(zip64Central, 1)).toBeNull()
    expect(zipLimitProblem({ entries: 1, centralSize: zip64Central.length, centralOffset: 0 }, zip64Central)).toBe(ZIP_INVALID)
    expect(zipLimitProblem({ entries: 0xffff, centralSize: 0, centralOffset: 0 }, zip64Central)).toBe(ZIP_INVALID)

    await expect(checkXlsxZip(new Blob([new Uint8Array([0x50, 0x4b, 0x03, 0x04])]))).resolves.toBe(ZIP_INVALID)
  })
})
