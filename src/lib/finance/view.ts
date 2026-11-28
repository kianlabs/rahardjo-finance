// Kontrak tampilan FinancePage (G7): menu "HPP & Pemakaian" dan "Laba Rugi" adalah
// dua layar berbeda sesuai doc 03, bukan satu halaman yang sama.
// - 'hpp': kartu analisis HPP aktual vs skenario 40% + breakdown pemakaian bahan.
// - 'pnl': tabel laba rugi lengkap + toolbar ekspor + pengaturan insentif manual.
// Mode HPP (aktual vs skenario 40%) dan banner peringatan dipakai kedua tampilan.

export type FinanceView = 'hpp' | 'pnl'

export interface FinanceViewSections {
  /** Toolbar Ekspor Laporan + Atur Insentif (hanya Laba Rugi). */
  showToolbar: boolean
  /** Tabel laba rugi Pendapatan -> HPP -> Laba Kotor -> Biaya -> Laba Bersih. */
  showPnlTable: boolean
  /** Kartu HPP aktual vs skenario + kartu pemakaian bahan. */
  showHppCards: boolean
  /** Dialog input insentif manual bulanan (hanya Laba Rugi). */
  showRateSettings: boolean
}

export function financeViewSections(view: FinanceView): FinanceViewSections {
  if (view === 'hpp') {
    return {
      showToolbar: false,
      showPnlTable: false,
      showHppCards: true,
      showRateSettings: false,
    }
  }
  return {
    showToolbar: true,
    showPnlTable: true,
    showHppCards: false,
    showRateSettings: true,
  }
}
