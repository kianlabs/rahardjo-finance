/** Minimal RFC 4180 CSV parser for master data import. Pure: no I/O. */

const DELIMITERS = [',', ';', '\t'] as const

function firstLine(text: string): string {
  let inQuotes = false
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '"') inQuotes = !inQuotes
    else if (!inQuotes && (char === '\n' || char === '\r')) return text.slice(0, i)
  }
  return text
}

/** Picks the delimiter used most in the header line (Excel in Indonesia writes ";"). Defaults to ",". */
export function detectDelimiter(text: string): string {
  const header = firstLine(text)
  let best = ','
  let bestCount = 0
  for (const delimiter of DELIMITERS) {
    let count = 0
    let inQuotes = false
    for (const char of header) {
      if (char === '"') inQuotes = !inQuotes
      else if (!inQuotes && char === delimiter) count += 1
    }
    if (count > bestCount) {
      best = delimiter
      bestCount = count
    }
  }
  return best
}

/** Parses CSV text into rows of strings. Handles BOM, quoted fields, doubled quotes and CRLF/LF/CR. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '')
  const delimiter = detectDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  const endField = () => {
    row.push(field)
    field = ''
  }
  const endRow = () => {
    endField()
    rows.push(row)
    row = []
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (inQuotes) {
      if (char !== '"') field += char
      else if (text[i + 1] === '"') {
        field += '"'
        i += 1
      } else inQuotes = false
      continue
    }
    if (char === '"' && field === '') inQuotes = true
    else if (char === delimiter) endField()
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && text[i + 1] === '\n') i += 1
      endRow()
    } else field += char
  }
  if (field !== '' || row.length > 0) endRow()
  return rows
}
