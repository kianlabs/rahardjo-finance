import { useState, useEffect, type ChangeEvent } from 'react'
import { Card } from '../components/common/Card'
import { supabase } from '../lib/supabase'
import {
  executeBackupNow,
  executeRestore,
  listBackupLogs,
  validateBackupPayload,
  type BackupLogEntry,
  type BackupResult,
  type RestoreSummary,
} from '../lib/backup/backupNow'
import {
  fetchAuditTrail,
  formatAuditTimestamp,
  formatMovementBadge,
  type AuditRecord,
  MOVEMENT_TYPE_LABELS,
} from '../lib/audit/auditLog'
import {
  ShieldCheck,
  DatabaseBackup,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Search,
  PackageOpen,
  Upload,
  History,
} from 'lucide-react'

export function SettingsPage() {
  // Backup State
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [backupResult, setBackupResult] = useState<BackupResult | null>(null)
  const [backupError, setBackupError] = useState<string | null>(null)

  // Restore State (BR-018: ADMIN-only, konfirmasi eksplisit, tercatat di backup_logs)
  const [restoreFileName, setRestoreFileName] = useState<string | null>(null)
  const [restoreJson, setRestoreJson] = useState<string | null>(null)
  const [restorePreview, setRestorePreview] = useState<{
    timestamp: string
    totalRecords: number
    tableCounts: Record<string, number>
  } | null>(null)
  const [restoreConfirmed, setRestoreConfirmed] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [restoreSummary, setRestoreSummary] = useState<RestoreSummary | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  // Backup History State
  const [backupLogs, setBackupLogs] = useState<BackupLogEntry[]>([])
  const [logsError, setLogsError] = useState<string | null>(null)

  // Audit Log State
  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([])
  const [isLoadingAudit, setIsLoadingAudit] = useState(true)
  const [auditError, setAuditError] = useState<string | null>(null)
  const [selectedMovementType, setSelectedMovementType] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  // Handle Backup Now
  const handleBackupNow = async () => {
    setIsBackingUp(true)
    setBackupError(null)
    setBackupResult(null)

    try {
      const result = await executeBackupNow(supabase)
      setBackupResult(result)
      void loadBackupLogs()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses backup data.'
      setBackupError(msg)
    } finally {
      setIsBackingUp(false)
    }
  }

  // Load backup/restore history
  const loadBackupLogs = async () => {
    try {
      const logs = await listBackupLogs(supabase)
      setBackupLogs(logs)
      setLogsError(null)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat riwayat backup.'
      setLogsError(msg)
    }
  }

  useEffect(() => {
    void loadBackupLogs()
  }, [])

  // Handle Restore file selection: parse + validate, show preview before confirm
  const handleRestoreFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setRestoreSummary(null)
    setRestoreError(null)
    setRestoreConfirmed(false)
    if (!file) {
      setRestoreFileName(null)
      setRestoreJson(null)
      setRestorePreview(null)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      setRestoreFileName(file.name)
      setRestoreJson(text)
      try {
        const parsed: unknown = JSON.parse(text)
        const validation = validateBackupPayload(parsed)
        if (!validation.ok) {
          setRestorePreview(null)
          setRestoreError(validation.error)
          return
        }
        setRestorePreview({
          timestamp: validation.payload.metadata.timestamp,
          totalRecords: validation.payload.metadata.totalRecords,
          tableCounts: validation.payload.metadata.tableCounts,
        })
      } catch {
        setRestorePreview(null)
        setRestoreError('File backup tidak valid: bukan JSON yang benar.')
      }
    }
    reader.onerror = () => {
      setRestoreError('Gagal membaca file backup.')
    }
    reader.readAsText(file)
  }

  // Handle Restore Now (only after explicit checkbox confirmation)
  const handleRestoreNow = async () => {
    if (!restoreJson || !restoreConfirmed) return
    setIsRestoring(true)
    setRestoreError(null)
    setRestoreSummary(null)
    try {
      const summary = await executeRestore(supabase, restoreJson)
      setRestoreSummary(summary)
      setRestoreConfirmed(false)
      void loadBackupLogs()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memulihkan data.'
      setRestoreError(msg)
    } finally {
      setIsRestoring(false)
    }
  }

  // Refresh handler
  const handleRefreshAudit = () => {
    setIsLoadingAudit(true)
    setAuditError(null)
    setRefreshTrigger((prev) => prev + 1)
  }

  // Load Audit Trail asynchronously on filter or refresh change
  useEffect(() => {
    let isCancelled = false

    fetchAuditTrail(supabase, {
      limit: 100,
      movementType: selectedMovementType !== 'ALL' ? selectedMovementType : undefined,
    })
      .then((res) => {
        if (isCancelled) return
        if (res.error) {
          setAuditError(res.error)
        } else {
          setAuditRecords(res.data || [])
        }
      })
      .catch((err: unknown) => {
        if (isCancelled) return
        const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memuat audit log.'
        setAuditError(msg)
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoadingAudit(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [selectedMovementType, refreshTrigger])

  // Filter records by search query
  const filteredRecords = auditRecords.filter((rec) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      rec.movementNumber.toLowerCase().includes(q) ||
      rec.movementTypeLabel.toLowerCase().includes(q) ||
      rec.referenceTypeLabel.toLowerCase().includes(q) ||
      (rec.notes && rec.notes.toLowerCase().includes(q)) ||
      rec.itemsSummary.toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6">
      {/* Backup Now Card */}
      <Card
        title="Pencadangan Sistem (Backup Now)"
        subtitle="Unduh arsip lengkap database dalam format JSON v1.0 untuk pemulihan darurat dan arsip offline"
      >
        <div className="space-y-4 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-white border border-neutral-200">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-coffee-800 text-cream-50 rounded-lg shrink-0">
                <DatabaseBackup className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-coffee-950">Cadangkan Snapshot Data</h4>
                <p className="text-xs text-coffee-700 mt-0.5 leading-relaxed">
                  Menyimpan seluruh data bisnis — master, operasional, keuangan, dan pengaturan (27 tabel) — termasuk biaya perolehan yang disembunyikan dari Barista.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleBackupNow}
              disabled={isBackingUp}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-coffee-800 text-cream-50 hover:bg-coffee-900 transition-colors font-medium text-xs disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer shrink-0"
            >
              {isBackingUp ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Sedang Mencadangkan...</span>
                </>
              ) : (
                <>
                  <DatabaseBackup className="w-4 h-4" />
                  <span>Cadangkan Data Sekarang</span>
                </>
              )}
            </button>
          </div>

          {/* Success Notice */}
          {backupResult && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
              <div className="flex items-center gap-2 font-medium text-sm text-emerald-800">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Cadangan data berhasil dibuat dan diunduh!</span>
              </div>
              <p className="text-xs text-emerald-700">
                Berkas cadangan <code className="bg-emerald-100 px-1.5 py-0.5 rounded text-emerald-950 font-mono font-semibold">{backupResult.filename}</code> telah tersimpan otomatis di perangkat Anda.
              </p>
              <div className="pt-2 border-t border-emerald-200/70 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-semibold text-emerald-900">
                  Total: {backupResult.totalRecords} baris data
                </span>
                <span className="text-emerald-400">•</span>
                {Object.entries(backupResult.tableCounts).map(([tbl, count]) => (
                  <span
                    key={tbl}
                    className="bg-white/80 px-2 py-0.5 rounded-md border border-emerald-200 text-emerald-800"
                  >
                    {tbl}: <strong>{count}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Error Notice */}
          {backupError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold">Gagal memproses cadangan data:</p>
                <p className="mt-0.5">{backupError}</p>
              </div>
            </div>
          )}

          {/* Restore Section */}
          <div className="pt-4 mt-2 border-t border-neutral-200 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-white border border-neutral-200 text-coffee-800 rounded-lg shrink-0">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-coffee-950">Pulihkan Data dari Backup</h4>
                <p className="text-xs text-coffee-700 mt-0.5 leading-relaxed">
                  Restore mengganti SEMUA data saat ini dengan isi file backup (versi 1.0).
                  Buat Backup Now dulu sebelum restore, dan pastikan file berasal dari sistem ini.
                </p>
              </div>
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-neutral-200 bg-white text-coffee-900 text-xs font-medium cursor-pointer hover:bg-neutral-100 transition-colors">
              <Upload className="w-4 h-4 text-coffee-700" />
              <span>{restoreFileName ?? 'Pilih file backup (.json)'}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleRestoreFile}
                className="hidden"
              />
            </label>

            {restorePreview && (
              <div className="p-4 rounded-xl bg-white border border-neutral-200 text-xs text-coffee-800 space-y-2">
                <p className="font-semibold text-coffee-950">
                  File siap dipulihkan: {restoreFileName}
                </p>
                <p>
                  Dibuat {formatAuditTimestamp(restorePreview.timestamp)} · Total{' '}
                  {restorePreview.totalRecords} baris data
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(restorePreview.tableCounts)
                    .filter(([, count]) => count > 0)
                    .map(([tbl, count]) => (
                      <span
                        key={tbl}
                        className="bg-white px-2 py-0.5 rounded-md border border-neutral-200"
                      >
                        {tbl}: <strong>{count}</strong>
                      </span>
                    ))}
                </div>
                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={restoreConfirmed}
                    onChange={(e) => setRestoreConfirmed(e.target.checked)}
                    className="mt-0.5 accent-coffee-800"
                  />
                  <span>
                    Saya mengerti: restore akan{' '}
                    <strong>menghapus semua data saat ini</strong> dan menggantinya dengan isi
                    file ini.
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleRestoreNow}
                  disabled={!restoreConfirmed || isRestoring}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-700 text-white hover:bg-red-800 transition-colors font-medium text-xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isRestoring ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sedang Memulihkan...</span>
                    </>
                  ) : (
                    <span>Pulihkan Data Sekarang</span>
                  )}
                </button>
              </div>
            )}

            {restoreSummary && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
                <p className="font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Restore berhasil: {restoreSummary.totalRestored} baris dipulihkan.
                </p>
                {restoreSummary.totalSkipped > 0 && (
                  <p>
                    {restoreSummary.totalSkipped} baris dilewati (merujuk pengguna yang sudah
                    tidak ada).
                  </p>
                )}
              </div>
            )}

            {restoreError && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold">Gagal memulihkan data:</p>
                  <p className="mt-0.5">{restoreError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Backup History */}
          <div className="pt-4 mt-2 border-t border-neutral-200 space-y-2">
            <h4 className="text-sm font-semibold text-coffee-950 flex items-center gap-2">
              <History className="w-4 h-4 text-coffee-700" />
              Riwayat Backup &amp; Restore
            </h4>
            {logsError ? (
              <p className="text-xs text-rose-700">{logsError}</p>
            ) : backupLogs.length === 0 ? (
              <p className="text-xs text-coffee-600">
                Belum ada riwayat backup atau restore tercatat.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 text-xs">
                {backupLogs.map((log) => (
                  <li
                    key={log.id}
                    className="py-2 flex flex-wrap items-center gap-x-3 gap-y-1"
                  >
                    <span className="font-semibold text-coffee-950">
                      {log.action === 'restore' ? 'Restore' : 'Backup'}
                    </span>
                    <span className="text-coffee-600">
                      {formatAuditTimestamp(log.createdAt)}
                    </span>
                    <span className="text-coffee-800">{log.totalRecords} baris</span>
                    <span
                      className={
                        log.status === 'success'
                          ? 'text-emerald-700 font-medium'
                          : 'text-rose-700 font-medium'
                      }
                    >
                      {log.status === 'success' ? 'Berhasil' : 'Gagal'}
                    </span>
                    {log.filename && (
                      <span className="text-coffee-600 font-mono text-[11px]">
                        {log.filename}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

      {/* Audit Log Card */}
      <Card
        title="Audit Log & Jejak Mutasi"
        subtitle="Mencatat setiap mutasi stok dan aktivitas inventaris secara transparan dan berurutan"
        action={
          <button
            type="button"
            onClick={handleRefreshAudit}
            disabled={isLoadingAudit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-coffee-800 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
            title="Muat ulang audit log"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingAudit ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        }
      >
        <div className="space-y-4 pt-1">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-coffee-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari no. mutasi, item, referensi, atau catatan..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-neutral-200 bg-white placeholder-coffee-500 focus:outline-none focus:ring-1 focus:ring-coffee-700 focus:border-coffee-700"
              />
            </div>

            {/* Movement Type Filter */}
            <div className="flex items-center gap-2">
              <label htmlFor="movement-type-select" className="text-xs font-medium text-coffee-800 shrink-0">
                Tipe Mutasi:
              </label>
              <select
                id="movement-type-select"
                value={selectedMovementType}
                onChange={(e) => {
                  setIsLoadingAudit(true)
                  setSelectedMovementType(e.target.value)
                }}
                className="text-xs rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-coffee-900 focus:outline-none focus:ring-1 focus:ring-coffee-700 focus:border-coffee-700"
              >
                <option value="ALL">Semua Tipe Mutasi</option>
                {Object.entries(MOVEMENT_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Audit Error */}
          {auditError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{auditError}</span>
              </div>
              <button
                type="button"
                onClick={handleRefreshAudit}
                className="underline hover:text-rose-950 font-medium cursor-pointer"
              >
                Coba lagi
              </button>
            </div>
          )}

          {/* Table Container */}
          <div className="bg-white rounded-xl border border-neutral-200 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-white/90 border-b border-neutral-200 text-coffee-600 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">No. Mutasi</th>
                    <th className="py-3 px-4">Tipe Mutasi</th>
                    <th className="py-3 px-4">Referensi</th>
                    <th className="py-3 px-4">Rincian Barang</th>
                    <th className="py-3 px-4">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-coffee-900">
                  {isLoadingAudit ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-coffee-600">
                        <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-coffee-700" />
                        <p className="text-xs">Memuat data audit log...</p>
                      </td>
                    </tr>
                  ) : filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-coffee-500">
                        <PackageOpen className="w-8 h-8 mx-auto mb-2 opacity-40 text-coffee-600" />
                        <p className="text-xs font-medium text-coffee-700">
                          Belum ada catatan mutasi atau aktivitas audit tercatat.
                        </p>
                        <p className="text-[11px] text-coffee-500 mt-0.5">
                          Setiap mutasi stok, kalibrasi, penerimaan, dan opname akan tercatat di sini.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const badge = formatMovementBadge(rec.movementType)
                      return (
                        <tr key={rec.id} className="hover:bg-neutral-100/50 transition-colors">
                          <td className="py-3 px-4 whitespace-nowrap text-coffee-700 font-medium">
                            {rec.formattedDate}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-coffee-900 font-semibold">
                            {rec.movementNumber}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${badge.bg} ${badge.text} ${badge.border}`}
                            >
                              {rec.movementTypeLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-coffee-700">
                            {rec.referenceTypeLabel}
                          </td>
                          <td className="py-3 px-4 text-coffee-800 max-w-xs truncate" title={rec.itemsSummary}>
                            {rec.itemsSummary}
                          </td>
                          <td className="py-3 px-4 text-coffee-600 max-w-xs truncate" title={rec.notes || '-'}>
                            {rec.notes || '-'}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer */}
            {!isLoadingAudit && filteredRecords.length > 0 && (
              <div className="py-2.5 px-4 bg-white border-t border-neutral-200 text-[11px] text-coffee-600 flex justify-between items-center">
                <span>Menampilkan {filteredRecords.length} catatan audit log</span>
                <span className="flex items-center gap-1 text-emerald-700 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Immutable Ledger Active
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
