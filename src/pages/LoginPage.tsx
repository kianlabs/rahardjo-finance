import { LoginForm } from '../components/auth/LoginForm'
import { LoginHeader } from '../components/auth/LoginHeader'

export function LoginPage() {
  return (
    <div className="min-h-screen bg-[#F7F4EC] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-stone-200/90 rounded-2xl shadow-sm p-6 sm:p-8">
        <LoginHeader />
        <LoginForm />
      </div>
    </div>
  )
}
