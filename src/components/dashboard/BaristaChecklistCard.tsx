import { useState } from 'react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'

interface ChecklistItem {
  id: string
  text: string
  completed: boolean
}

const STORAGE_KEY = 'rahardjo_barista_checklist'

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: '1', text: 'Cek kebersihan meja bar, porta filter & steam wand', completed: true },
  { id: '2', text: 'Cek stok biji kopi espresso & susu segar di kulkas bar', completed: true },
  { id: '3', text: 'Kalibrasi grinder pagi (dial-in rasa espresso & timbang yield)', completed: false },
  { id: '4', text: 'Catat stok bahan baku yang diambil dari gudang utama', completed: false },
  { id: '5', text: 'Hitung sisa fisik bahan baku bar saat closing shift', completed: false },
  { id: '6', text: 'Hitung setoran omzet kasir & submit Laporan Shift', completed: false },
]

function isChecklist(value: unknown): value is ChecklistItem[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item?.id === 'string' && typeof item?.text === 'string' && typeof item?.completed === 'boolean')
  )
}

function loadChecklist(): ChecklistItem[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return isChecklist(saved) ? saved : DEFAULT_CHECKLIST
  } catch {
    return DEFAULT_CHECKLIST
  }
}

export function BaristaChecklistCard() {
  const [items, setItems] = useState<ChecklistItem[]>(loadChecklist)
  const done = items.filter((item) => item.completed).length

  function toggle(id: string) {
    setItems((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Storage can be unavailable (private mode); the checklist still works for this session.
      }
      return next
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Checklist shift</CardTitle>
        <CardDescription>
          {done} dari {items.length} langkah buka/tutup bar selesai
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <Progress value={(done / items.length) * 100} aria-label="Progres checklist" />
        <ul className="grid gap-1">
          {items.map((item) => (
            <li key={item.id}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md px-2 py-2 hover:bg-muted/60">
                <Checkbox checked={item.completed} onCheckedChange={() => toggle(item.id)} className="mt-0.5" />
                <span className={item.completed ? 'text-sm text-muted-foreground line-through' : 'text-sm'}>
                  {item.text}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
