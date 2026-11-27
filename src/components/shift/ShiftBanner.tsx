import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ShiftBannerProps {
  status?: string | null
  submittedAt?: string | null
  isOtherUser?: boolean
  error?: string | null
  successMessage?: string | null
}

const TONES = {
  danger: 'border-danger-border bg-danger-soft text-danger-foreground',
  success: 'border-success-border bg-success-soft text-success-foreground',
  warning: 'border-warning-border bg-warning-soft text-warning-foreground',
  info: 'border-info-border bg-info-soft text-info-foreground',
}

interface BannerProps {
  tone: keyof typeof TONES
  icon: ReactNode
  title: ReactNode
  children: ReactNode
}

function Banner({ tone, icon, title, children }: BannerProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-lg border px-4 py-3 text-sm', TONES[tone])}
    >
      <span className="mt-0.5 shrink-0 [&_svg]:size-4" aria-hidden="true">
        {icon}
      </span>
      <div className="grid gap-0.5">
        <p className="font-medium">{title}</p>
        <div className="opacity-90">{children}</div>
      </div>
    </div>
  )
}

function formatSubmittedAt(value: string): string {
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

export function ShiftBanner({ status, submittedAt, isOtherUser, error, successMessage }: ShiftBannerProps) {
  const isSubmitted = status === 'SUBMITTED' || status === 'LOCKED'
  if (!error && !successMessage && !isOtherUser && !isSubmitted) return null

  return (
    <div className="grid gap-3">
      {error && (
        <Banner tone="danger" icon={<AlertTriangle />} title="Terjadi kesalahan">
          {error}
        </Banner>
      )}
      {successMessage && (
        <Banner tone="success" icon={<CheckCircle2 />} title="Berhasil">
          {successMessage}
        </Banner>
      )}
      {isOtherUser && (
        <Banner tone="warning" icon={<Lock />} title="Mode hanya baca">
          Laporan shift ini sedang atau telah diisi barista lain. Anda bisa melihat data, tetapi tidak bisa mengubah draf.
        </Banner>
      )}
      {isSubmitted && (
        <Banner
          tone="info"
          icon={<ShieldCheck />}
          title={
            <>
              {status === 'LOCKED' ? 'Laporan terkunci' : 'Laporan sudah dikirim'}
              {submittedAt && <span className="font-normal"> · {formatSubmittedAt(submittedAt)}</span>}
            </>
          }
        >
          {status === 'LOCKED'
            ? 'Laporan ini telah dikunci permanen oleh sistem.'
            : 'Data stok sudah dibukukan ke jurnal inventaris. Pemilik laporan atau Admin dapat menghapus laporan ini untuk kirim ulang, atau Admin dapat melakukan koreksi.'}
        </Banner>
      )}
    </div>
  )
}
