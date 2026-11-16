export function LoginHeader() {
  return (
    <div className="flex flex-col items-center text-center mb-6">
      <div className="w-12 h-12 rounded-xl bg-[#271B14] border border-[#3E2B20] flex items-center justify-center text-amber-200 shadow-inner mb-3">
        <svg
          className="w-6 h-6 fill-current"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M7 4h6.5a4.5 4.5 0 0 1 3.18 7.68L20 20h-3.2l-3.08-7.7H9.5V20H7V4zm2.5 2.5v5.8h4a2.9 2.9 0 0 0 0-5.8h-4z" />
        </svg>
      </div>
      <h1 className="text-xl font-bold tracking-tight text-stone-900 font-sans">
        Rahardjo Coffee
      </h1>
      <p className="text-xs text-stone-500 mt-1">
        Masuk dengan Akun Staf & PIN 6 Digit
      </p>
    </div>
  )
}
