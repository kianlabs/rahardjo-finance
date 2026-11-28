import { useState } from 'react'
import { CheckCircle2, ChevronRight, Circle, Sparkles, X } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { DashboardModel } from '@/lib/dashboard/summary'
import type { PnlView } from '@/lib/finance/calc'
import { cn } from '@/lib/utils'
import type { PageId } from '@/types/navigation'

const STORAGE_KEY = 'rahardjo.onboarding.dismissed'

interface OnboardingChecklistCardProps {
  model: DashboardModel
  pnl: PnlView | undefined
  isLoadingPnl?: boolean
  onNavigate?: (page: PageId) => void
}

interface OnboardingStep {
  id: string
  title: string
  description: string
  page: PageId
  done: boolean
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function writeDismissed(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, 'true')
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

export function OnboardingChecklistCard({
  model,
  pnl,
  isLoadingPnl,
  onNavigate,
}: OnboardingChecklistCardProps) {
  const [dismissed, setDismissed] = useState(readDismissed)

  const hasMasterItems = model.stock.totalItems > 0
  const hasInitialStock =
    model.stock.totalItems > 0 && model.stock.outOfStockCount < model.stock.totalItems
  const hasDailyRecap = model.revenue > 0
  const hasReadyPnl = pnl?.hppStatus === 'ready' && pnl.actualHpp !== null

  const steps: OnboardingStep[] = [
    {
      id: 'master',
      title: 'Master Data Bahan & Satuan',
      description: 'Daftarkan bahan baku, satuan dasar, dan konversi.',
      page: 'master',
      done: hasMasterItems,
    },
    {
      id: 'warehouse',
      title: 'Stok Awal Gudang',
      description: 'Isi stok awal atau penerimaan barang agar saldo gudang akurat.',
      page: 'warehouse',
      done: hasInitialStock,
    },
    {
      id: 'financialRecap',
      title: 'Rekapan Keuangan Harian',
      description: 'Catat omzet Moka, GoFood, ShopeeFood, dan pengeluaran harian.',
      page: 'financialRecap',
      done: hasDailyRecap,
    },
    {
      id: 'finance',
      title: 'Cek Laba Rugi & HPP',
      description: 'Pastikan HPP aktual (WAC), laba kotor, dan laba bersih sudah terhitung.',
      page: 'finance',
      done: hasReadyPnl,
    },
  ]

  const completedCount = steps.filter((step) => step.done).length
  const allDone = completedCount === steps.length

  if (dismissed || allDone) return null
  if (isLoadingPnl && hasMasterItems && hasInitialStock && hasDailyRecap) return null

  function handleDismiss() {
    writeDismissed()
    setDismissed(true)
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="size-4 text-primary" aria-hidden="true" />
          <CardTitle className="text-base">Panduan Pengaturan Awal</CardTitle>
          <Badge variant="neutral">
            {completedCount} / {steps.length} selesai
          </Badge>
        </div>
        <CardDescription>
          Lengkapi langkah berikut agar stok gudang, HPP aktual, dan laporan laba rugi terhitung otomatis.
        </CardDescription>
        <CardAction>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" aria-hidden="true" />
            Sembunyikan
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-2">
        <div className="grid gap-2 sm:grid-cols-2">
          {steps.map((step, index) => (
            <button
              key={step.id}
              type="button"
              onClick={() => onNavigate?.(step.page)}
              className={cn(
                'flex items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                step.done ? 'border-border/60 bg-muted/30' : 'border-border bg-card',
              )}
            >
              {step.done ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success-foreground" aria-hidden="true" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p
                  className={cn(
                    'text-sm font-medium leading-snug',
                    step.done && 'text-muted-foreground line-through',
                  )}
                >
                  {index + 1}. {step.title}
                </p>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </div>
              <ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
