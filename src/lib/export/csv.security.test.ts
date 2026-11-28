import { describe, expect, it } from 'vitest'
import { escapeCsvField, generateCsv, tablesToCsv } from './csv'

describe('CSV formula injection guard', () => {
  it.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tTabbed', ' =1+1', '  +SUM(A1)', ' -2+3', ' @cmd'])(
    'should prefix a single quote when text starts with a formula trigger: %s',
    (value) => {
      expect(escapeCsvField(value)).toBe(`'${value}`)
    },
  )

  it('should prefix and quote text that starts with CR or LF', () => {
    expect(escapeCsvField('\rcmd')).toBe(`"'\rcmd"`)
    expect(escapeCsvField('\ncmd')).toBe(`"'\ncmd"`)
  })

  it('should neutralise dangerous text that also needs RFC 4180 quoting', () => {
    expect(escapeCsvField('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`)
  })

  it('should leave real negative and positive numbers intact', () => {
    expect(escapeCsvField(-45.67)).toBe('-45.67')
    expect(escapeCsvField(-1)).toBe('-1')
    expect(escapeCsvField(0)).toBe('0')
    expect(escapeCsvField(12)).toBe('12')
  })

  it('should keep the lone "-" placeholder and ordinary text unchanged', () => {
    expect(escapeCsvField('-')).toBe('-')
    expect(escapeCsvField('Kopi - Susu')).toBe('Kopi - Susu')
    expect(escapeCsvField('a=b')).toBe('a=b')
  })

  it('should apply the guard to headers and rows in generateCsv', () => {
    expect(generateCsv(['=x'], [['@y', -3]])).toBe("'=x\r\n'@y,-3")
  })
})

describe('tablesToCsv', () => {
  it('should write the first table bare and title the following ones', () => {
    const csv = tablesToCsv([
      { name: 'A', headers: ['x'], rows: [[1]] },
      { name: 'Rincian', headers: ['y'], rows: [[2]] },
    ])
    expect(csv).toBe('x\r\n1\r\n\r\nRincian\r\ny\r\n2')
  })

  it('should escape formula-like table names', () => {
    const csv = tablesToCsv([
      { name: 'A', headers: ['x'], rows: [[1]] },
      { name: '=SUM(A1:A2)', headers: ['y'], rows: [[2]] },
    ])
    expect(csv).toBe("x\r\n1\r\n\r\n'=SUM(A1:A2)\r\ny\r\n2")
  })
})
