import { LoginForm } from '../components/auth/LoginForm'
import { LoginHeader } from '../components/auth/LoginHeader'

export function LoginPage() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-neutral-200 rounded-3xl shadow-md p-6 sm:p-8">
        <LoginHeader />
        <LoginForm />
      </div>
    </div>
  )
}
