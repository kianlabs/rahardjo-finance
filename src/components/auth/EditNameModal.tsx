import { useState, type FormEvent } from 'react'
import { Check, Loader2, User, X } from 'lucide-react'

import { updateUserFullName } from '../../lib/auth/profile'

interface EditNameModalProps {
  isOpen: boolean
  onClose: () => void
  currentName: string
  userId: string
  onNameUpdated: (newName: string) => void
}

export function EditNameModal({
  isOpen,
  onClose,
  currentName,
  userId,
  onNameUpdated,
}: EditNameModalProps) {
  const [name, setName] = useState(currentName)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    const result = await updateUserFullName(userId, name)
    setLoading(false)

    if (result.success) {
      onNameUpdated(name.trim())
      onClose()
    } else {
      setError(result.error || 'Gagal mengubah nama')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="px-5 py-4 bg-white border-b border-neutral-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 text-coffee-700 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-coffee-950">Ubah Nama Anda</h3>
              <p className="text-[11px] text-coffee-600">Nama ini akan tampil di laporan shift & sistem</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-coffee-500 hover:text-coffee-800 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-coffee-800 mb-1">
              Nama Lengkap / Panggilan
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              autoFocus
              className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-lg text-sm text-coffee-950 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 font-medium"
            />
            <p className="text-[10px] text-coffee-500 mt-1">Gunakan nama yang mudah dikenali rekan kerja</p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-coffee-700 hover:bg-neutral-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || !name.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#271B14] hover:bg-[#3E2B20] text-amber-100 text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Simpan Nama</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
