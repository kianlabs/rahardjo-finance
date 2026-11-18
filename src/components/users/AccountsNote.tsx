import { Info } from 'lucide-react'

export function AccountsNote() {
  return (
    <aside className="flex gap-3 rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground md:p-5">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <ul className="grid list-disc gap-1 pl-4">
        <li>Berikan PIN awal atau PIN hasil reset secara langsung, jangan lewat chat.</li>
        <li>Setiap staf bisa mengganti PIN sendiri lewat menu pengguna di pojok kanan atas.</li>
        <li>Akun tidak dihapus, hanya dinonaktifkan, agar jejak audit tetap utuh.</li>
      </ul>
    </aside>
  )
}
