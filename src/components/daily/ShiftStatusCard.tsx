import { Clock, CheckCircle2, Lock, FileEdit, AlertCircle } from 'lucide-react';

import { Card } from '../common/Card';
import type { ShiftSummary, ShiftStatus } from '../../lib/daily/aggregate';

interface ShiftStatusCardProps {
  summary: ShiftSummary;
}

const statusConfig: Record<
  ShiftStatus,
  { label: string; sublabel: string; badgeClass: string; icon: typeof Clock }
> = {
  NOT_CREATED: {
    label: 'Belum Dibuat',
    sublabel: 'Belum ada data shift',
    badgeClass: 'bg-white text-coffee-800 border-neutral-200',
    icon: Clock,
  },
  DRAFT: {
    label: 'Draft',
    sublabel: 'Belum final (draft)',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
    icon: FileEdit,
  },
  SUBMITTED: {
    label: 'Terkirim',
    sublabel: 'Final & Terkirim',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    icon: CheckCircle2,
  },
  LOCKED: {
    label: 'Terkunci',
    sublabel: 'Final & Terkunci',
    badgeClass: 'bg-neutral-100 text-[#2B1B14] border-neutral-200',
    icon: Lock,
  },
};

export function ShiftStatusCard({ summary }: ShiftStatusCardProps) {
  const conf = statusConfig[summary.status] ?? statusConfig.NOT_CREATED;
  const StatusIcon = conf.icon;
  const inchargeDisplay = summary.inchargeName ? summary.inchargeName : '—';

  return (
    <Card
      title={summary.shiftName}
      subtitle={`Incharge: ${inchargeDisplay}`}
      action={
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md border ${conf.badgeClass}`}>
          <StatusIcon className="w-3 h-3" />
          <span>{conf.label}</span>
        </span>
      }
    >
      <div className="pt-2 text-xs space-y-1.5 text-coffee-700">
        <div className="flex justify-between items-center">
          <span>Status Laporan:</span>
          <span className="font-semibold text-coffee-950">{conf.sublabel}</span>
        </div>
        {summary.status === 'DRAFT' && (
          <div className="flex items-center gap-1 text-amber-700 font-medium">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Shift ini belum final dan tidak masuk total.</span>
          </div>
        )}
      </div>
    </Card>
  );
}
