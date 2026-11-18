import { Coffee } from 'lucide-react'

export function LoginHeader() {
  return (
    <div className="flex flex-col items-center text-center mb-6">
      <div className="w-14 h-14 rounded-2xl bg-[#B07335] text-cream-50 flex items-center justify-center shadow-md mb-3">
        <Coffee className="w-7 h-7" />
      </div>
      <h1 className="text-2xl font-bold font-serif text-[#2B1B14] tracking-tight">
        Rahardjo Coffee
      </h1>
      <p className="text-xs text-[#6B5A4E] mt-1 font-medium">
        Finance &amp; Inventory Management
      </p>
      <span className="inline-block mt-2 text-[11px] font-semibold text-coffee-800 bg-[#EADFCC] px-2.5 py-0.5 rounded-full">
        Masuk dengan Akun Staf &amp; PIN
      </span>
    </div>
  )
}
