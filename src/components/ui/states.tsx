import { useEffect, useState, type ReactNode } from 'react'
import { AlertCircle, Inbox, RefreshCw, ShieldAlert, WifiOff } from 'lucide-react'

import { Skeleton as BaseSkeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { Button } from './button'

export const Skeleton = BaseSkeleton

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({ icon, title, description, actionLabel, onAction, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center whitespace-normal',
        className,
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-5">
        {icon ?? <Inbox />}
      </div>
      <div className="grid max-w-md gap-1">
        <h3 className="text-sm font-medium">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <Button type="button" variant="outline" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({ title = 'Terjadi kesalahan', message, onRetry, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-danger-border bg-danger-soft p-4 text-danger-foreground sm:flex-row sm:items-start',
        className,
      )}
    >
      <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
      <div className="grid flex-1 gap-1">
        <h4 className="text-sm font-medium">{title}</h4>
        <p className="text-sm opacity-90">{message}</p>
      </div>
      {onRetry && (
        <Button type="button" variant="outline" size="sm" onClick={onRetry} className="self-start">
          <RefreshCw />
          Coba lagi
        </Button>
      )}
    </div>
  )
}

export interface AccessDeniedProps {
  onBackToHome?: () => void
}

export function AccessDeniedState({ onBackToHome }: AccessDeniedProps) {
  return (
    <EmptyState
      icon={<ShieldAlert />}
      title="Akses dibatasi"
      description="Modul ini hanya untuk Owner dan Finance. Barista tetap bisa memakai semua modul operasional."
      actionLabel={onBackToHome ? 'Kembali ke Beranda' : undefined}
      onAction={onBackToHome}
      className="mx-auto my-8 max-w-lg"
    />
  )
}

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
      role="status"
      className="fixed right-4 bottom-4 left-4 z-50 flex items-start gap-3 rounded-lg border border-warning-border bg-card p-4 shadow-lg animate-in fade-in slide-in-from-bottom-4 sm:left-auto sm:max-w-md"
    >
      <WifiOff className="size-5 shrink-0 text-warning-foreground" aria-hidden="true" />
      <div className="grid gap-1 text-sm">
        <p className="font-medium">Koneksi internet terputus</p>
        <p className="text-muted-foreground">
          Aplikasi ini hanya berjalan online. Sambungkan kembali sebelum menyimpan laporan.
        </p>
      </div>
    </aside>
  )
}
