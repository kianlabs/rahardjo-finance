import { LoginForm } from '../components/auth/LoginForm'
import { LoginHeader } from '../components/auth/LoginHeader'

export function LoginPage() {
  return (
    <div className="min-h-screen bg-[#F6EFE4] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#FFFDF8] border border-[#F0E6D6] rounded-3xl shadow-md p-6 sm:p-8">
        <LoginHeader />
        <LoginForm />
      </div>
    </div>
  )
}
