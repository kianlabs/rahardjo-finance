import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { validateCreateAccount, type CreateAccountForm, type FieldErrors } from '@/lib/auth/accounts'
import { errorMessage } from '@/queries/unwrap'
import { accountErrorCode, useCreateAccountMutation } from '@/queries/accounts'

const EMPTY: CreateAccountForm = { fullName: '', username: '', role: 'BARISTA', pin: '', confirmPin: '' }

/** Contract codes that belong to one field; everything else is shown above the form. */
const FIELD_FOR_CODE: Partial<Record<string, keyof CreateAccountForm>> = {
  username_taken: 'username',
  weak_pin: 'pin',
}

export function useCreateAccountForm(onDone: () => void) {
  const mutation = useCreateAccountMutation()
  const [values, setValues] = useState<CreateAccountForm>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<CreateAccountForm>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const submitting = useRef(false)

  function reset() {
    setValues(EMPTY)
    setErrors({})
    setFormError(null)
  }

  function setField<K extends keyof CreateAccountForm>(key: K, value: CreateAccountForm[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function showServerError(error: unknown) {
    const field = FIELD_FOR_CODE[accountErrorCode(error) ?? '']
    if (field) setErrors({ [field]: errorMessage(error) })
    else setFormError(errorMessage(error))
  }

  async function submit() {
    if (submitting.current) return
    setFormError(null)
    const validation = validateCreateAccount(values)
    setErrors(validation.success ? {} : validation.errors)
    if (!validation.success) return
    submitting.current = true
    try {
      const account = await mutation.mutateAsync(validation.data)
      toast.success(`Akun ${account.username} dibuat. Berikan PIN secara langsung, jangan lewat chat.`)
      reset()
      onDone()
    } catch (error) {
      showServerError(error)
    } finally {
      submitting.current = false
    }
  }

  return {
    values,
    errors,
    formError,
    saving: mutation.isPending,
    isSubmitting: () => submitting.current,
    setField,
    reset,
    submit,
  }
}
