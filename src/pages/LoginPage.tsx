import { BarChart3, ClipboardList, Package, ShieldCheck } from 'lucide-react'

import { LoginForm } from '@/components/auth/LoginForm'
import { LoginHeader } from '@/components/auth/LoginHeader'

const HIGHLIGHTS = [
  { icon: ClipboardList, title: 'Laporan shift', text: 'Shift 1 dan Shift 2 dicatat terpisah, lalu digabung di laporan harian.' },
  { icon: Package, title: 'Stok tertelusur', text: 'Setiap perubahan stok tercatat sebagai mutasi.' },
  { icon: BarChart3, title: 'Laba rugi', text: 'HPP weighted average dibanding skenario 40%.' },
  { icon: ShieldCheck, title: 'Akses per peran', text: 'Barista hanya melihat modul operasional.' },
]

export function LoginPage() {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm">
          <LoginHeader />
          <LoginForm />
        </div>
      </div>
      <aside className="hidden flex-col justify-center gap-8 border-l bg-primary p-12 text-primary-foreground lg:flex">
        <div className="max-w-md">
          <p className="text-sm font-medium text-primary-foreground/75">Satu sumber data</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Operasional dan keuangan kedai dalam satu aplikasi.
          </h2>
        </div>
        <ul className="grid max-w-md gap-5">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary-foreground/15 bg-primary-foreground/10 text-primary-foreground">
                <Icon className="size-4" />
              </span>
              <span className="grid gap-0.5">
                <span className="text-sm font-medium">{title}</span>
                <span className="text-sm text-primary-foreground/75">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}
