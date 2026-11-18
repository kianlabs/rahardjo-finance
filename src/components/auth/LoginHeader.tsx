import { BrandMark } from '../common/BrandMark'

export function LoginHeader() {
  return (
    <div className="flex flex-col items-center text-center mb-6">
      <BrandMark className="h-12 w-auto text-[#2B1B14] mb-3" />
      <h1 className="text-2xl font-bold tracking-[0.18em] text-[#2B1B14]">
        RAHARDJO
      </h1>
      <p className="text-[11px] font-medium tracking-[0.35em] text-[#6B5A4E] mt-1">
        COFFEE
      </p>
      <p className="text-xs text-[#6B5A4E] mt-2 font-medium">
        Finance &amp; Inventory Management
      </p>
      <span className="inline-block mt-2 text-[11px] font-semibold text-coffee-800 bg-white px-2.5 py-0.5 rounded-full">
        Masuk dengan Akun Staf &amp; PIN
      </span>
    </div>
  )
}
