export function AppLoading() {
  return (
    <div className="min-h-screen bg-[#F7F4EC] flex flex-col items-center justify-center p-4">
      <div className="w-10 h-10 rounded-xl bg-[#271B14] border border-[#3E2B20] flex items-center justify-center text-amber-200 shadow-inner mb-4 animate-pulse">
        <svg
          className="w-5 h-5 fill-current"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M7 4h6.5a4.5 4.5 0 0 1 3.18 7.68L20 20h-3.2l-3.08-7.7H9.5V20H7V4zm2.5 2.5v5.8h4a2.9 2.9 0 0 0 0-5.8h-4z" />
        </svg>
      </div>
      <p className="text-xs font-semibold text-coffee-700 tracking-wider uppercase animate-pulse">
        Memuat Rahardjo Coffee...
      </p>
    </div>
  )
}
