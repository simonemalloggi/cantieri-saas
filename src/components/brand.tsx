export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#E07A1F" />
      <path d="M7 22h18M9 22V13l7-5 7 5v9" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M13.5 22v-5h5v5" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinejoin="round" />
    </svg>
  );
}
