import React, { useEffect, useState } from 'react'
import { AlertCircle, Coffee, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react'
import { Button } from './button'

/* --------------------------------------------------------------------------
   SKELETON COMPONENT
   -------------------------------------------------------------------------- */
export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-neutral-100/80 ${className || ''}`}
      {...props}
    />
  )
}

/* --------------------------------------------------------------------------
   EMPTY STATE COMPONENT
   -------------------------------------------------------------------------- */
export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`py-12 px-4 text-center rounded-2xl border-2 border-dashed border-neutral-200 bg-white/50 flex flex-col items-center justify-center space-y-3 ${className}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-neutral-100/80 text-coffee-700 flex items-center justify-center shadow-2xs">
        {icon || <Coffee className="w-6 h-6 text-coffee-600" />}
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-sm sm:text-base font-bold text-coffee-950">{title}</h3>
        {description && <p className="text-xs text-coffee-600">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <Button
          type="button"
          onClick={onAction}
          variant="outline"
          size="sm"
          className="mt-1 min-h-[44px]"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

/* --------------------------------------------------------------------------
   ERROR STATE COMPONENT
   -------------------------------------------------------------------------- */
export interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({
  title = 'Terjadi Kesalahan',
  message,
  onRetry,
  className = '',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`p-5 rounded-2xl border border-red-200 bg-red-50/80 text-red-950 space-y-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-red-100 text-red-700 shrink-0">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-red-950">{title}</h4>
          <p className="text-xs text-red-800 leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && (
        <div className="pt-1 flex justify-end">
          <Button
            type="button"
            onClick={onRetry}
            variant="outline"
            size="sm"
            className="border-red-300 text-red-900 bg-white hover:bg-red-50 min-h-[44px]"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
            Coba Lagi
          </Button>
        </div>
      )}
    </div>
  )
}

/* --------------------------------------------------------------------------
   ACCESS DENIED COMPONENT
   -------------------------------------------------------------------------- */
export interface AccessDeniedProps {
  onBackToHome?: () => void
}

export function AccessDeniedState({ onBackToHome }: AccessDeniedProps) {
  return (
    <div className="py-16 px-6 text-center rounded-3xl border border-neutral-200 bg-white shadow-xs max-w-lg mx-auto space-y-4 my-8">
      <div className="w-16 h-16 rounded-3xl bg-neutral-100 text-coffee-700 flex items-center justify-center mx-auto shadow-2xs">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-bold font-serif text-coffee-950">Akses Dibatasi</h2>
        <p className="text-xs text-coffee-600 leading-relaxed">
          Modul ini hanya dapat dibuka oleh Owner dan Tim Finance. Sebagai Barista, Anda memiliki akses penuh ke Laporan Shift, Gudang, dan operasional meja bar.
        </p>
      </div>
      {onBackToHome && (
        <div className="pt-2">
          <Button
            type="button"
            onClick={onBackToHome}
            className="min-h-[44px] bg-coffee-950 hover:bg-coffee-900 text-cream-50"
          >
            Kembali ke Beranda
          </Button>
        </div>
      )}
    </div>
  )
}

/* --------------------------------------------------------------------------
   OFFLINE NOTICE BANNER
   -------------------------------------------------------------------------- */
export function OfflineNotice() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (!isOffline) return null

  return (
    <aside
      aria-label="Peringatan offline"
      className="fixed bottom-4 left-4 right-4 z-50 sm:left-auto sm:right-6 sm:max-w-md p-4 rounded-2xl bg-coffee-950 text-white shadow-xl border border-amber-500/40 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="p-2 rounded-xl bg-amber-500 text-coffee-950 shrink-0">
        <WifiOff className="w-5 h-5" />
      </div>
      <div className="text-xs space-y-1">
        <div className="font-bold text-amber-300">Koneksi Internet Terputus</div>
        <p className="text-cream-200 leading-relaxed">
          Rahardjo Coffee bekerja online-only untuk menjaga konsistensi inventaris &amp; keuangan. Sambungkan kembali perangkat ke internet sebelum menyimpan laporan.
        </p>
      </div>
    </aside>
  )
}
