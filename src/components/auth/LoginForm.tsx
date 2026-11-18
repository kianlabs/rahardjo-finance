import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { AlertCircle, Loader2, Lock, User } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { pinSchema, usernameSchema } from '@/lib/auth/credentials'
import { useAuth } from '@/lib/auth/useAuth'
import { AuthInput } from './AuthInput'

interface LoginFormValues {
  username: string
  pin: string
}

function FormAlert({ message }: { message: string }) {
  return (
    <Alert variant="destructive" className="mb-5" role="alert">
      <AlertCircle />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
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

        <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
          {isSubmitting && <Loader2 className="animate-spin" />}
          {isSubmitting ? 'Memproses…' : 'Masuk'}
        </Button>
      </form>
    </div>
  )
}
