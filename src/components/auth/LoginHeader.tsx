import { BrandMark } from '@/components/common/BrandMark'

export function LoginHeader() {
  return (
    <div className="mb-8 grid gap-6">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <BrandMark className="h-4 w-auto" />
        </span>
        <span className="grid leading-tight">
          <span className="text-sm font-semibold">Rahardjo Coffee</span>
          <span className="text-xs text-muted-foreground">Finance & Inventory</span>
        </span>
      </div>
      <div className="grid gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Masuk ke akun Anda</h1>
        <p className="text-sm text-muted-foreground">
          Gunakan username staf dan PIN 6 digit milik Anda.
        </p>
      </div>
    </div>
  )
}
