import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { AlertCircle, Lock, User } from 'lucide-react'

import { AuthInput } from './AuthInput'
import { useAuth } from '../../lib/auth/useAuth'
import { pinSchema, usernameSchema } from '../../lib/auth/credentials'

interface LoginFormValues {
  username: string
  pin: string
}

function FormAlert({ message }: { message: string }) {
  return (
    <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  )
}

export function LoginForm() {
  const { signIn } = useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: { username: '', pin: '' },
  })

  async function onSubmit(values: LoginFormValues) {
    setFormError(null)
    const userRes = usernameSchema.safeParse(values.username)
    const pinRes = pinSchema.safeParse(values.pin)

    if (!userRes.success || !pinRes.success) {
      setFormError('Username atau PIN salah')
      return
    }

    const res = await signIn(userRes.data, pinRes.data)
    if (!res.error) return

    const isRateLimit =
      res.error.status === 429 ||
      res.error.message.toLowerCase().includes('rate') ||
      res.error.message.toLowerCase().includes('too many')

    setFormError(
      isRateLimit
        ? 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.'
        : 'Username atau PIN salah'
    )
  }

  return (
    <div>
      {formError && <FormAlert message={formError} />}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <AuthInput
          id="username"
          label="Username"
          autoComplete="username"
          placeholder="nama_pengguna"
          disabled={isSubmitting}
          icon={User}
          registration={register('username')}
        />

        <AuthInput
          id="pin"
          label="PIN (6 Digit)"
          type="password"
          inputMode="numeric"
          maxLength={6}
          autoComplete="current-password"
          placeholder="••••••"
          disabled={isSubmitting}
          icon={Lock}
          registration={register('pin')}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full mt-2 py-2.5 px-4 bg-[#2A1D17] hover:bg-[#3D2B22] text-white text-xs font-bold rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </div>
  )
}
