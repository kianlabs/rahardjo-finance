import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { normalizeUsername, type CreateAccountForm, type FieldErrors } from '@/lib/auth/accounts'

interface NameFieldsProps {
  values: CreateAccountForm
  errors: FieldErrors<CreateAccountForm>
  disabled: boolean
  onChange: (key: 'fullName' | 'username', value: string) => void
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm text-danger-foreground">
      {message}
    </p>
  )
}

/** Full name + username inputs; the username shows the normalized login name as the admin types. */
export function NameFields({ values, errors, disabled, onChange }: NameFieldsProps) {
  const loginName = normalizeUsername(values.username)
  const usernameHint = errors.username ? 'account-username-error' : 'account-username-preview'
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="account-name">Nama lengkap</Label>
        <Input
          id="account-name"
          autoComplete="off"
          autoFocus
          maxLength={100}
          value={values.fullName}
          onChange={(event) => onChange('fullName', event.target.value)}
          disabled={disabled}
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={errors.fullName ? 'account-name-error' : undefined}
          className="text-base md:text-sm"
        />
        <FieldError id="account-name-error" message={errors.fullName} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="account-username">Username</Label>
        <Input
          id="account-username"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={32}
          value={values.username}
          onChange={(event) => onChange('username', event.target.value)}
          disabled={disabled}
          aria-invalid={errors.username ? true : undefined}
          aria-describedby={usernameHint}
          className="text-base md:text-sm"
        />
        <p id="account-username-preview" className="text-xs text-muted-foreground">
          {loginName ? (
            <>
              Nama login: <span className="font-mono text-foreground">{loginName}</span>
            </>
          ) : (
            '3–32 karakter: huruf kecil, angka, titik, garis bawah, atau strip.'
          )}
        </p>
        <FieldError id="account-username-error" message={errors.username} />
      </div>
    </>
  )
}
