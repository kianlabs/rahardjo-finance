// Monogram "R" Rahardjo Coffee — line-art approximation of the reference logo.
// Stroke-based so it stays crisp at any size; uses currentColor for the theme.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 26 30"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 2v26"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M6 2h9a6 6 0 0 1 0 12H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M13.5 14l8 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
