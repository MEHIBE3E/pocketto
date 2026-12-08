type MascotProps = {
  size?: number;
  className?: string;
  title?: string;
};

/** Friendly round Pocketto blob for empty / onboarding states. */
export function Mascot({ size = 96, className, title = "Pocketto" }: MascotProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={title}
      className={className}
    >
      <defs>
        <radialGradient id="pocketto-blob" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="var(--color-sun)" stopOpacity="0.95" />
          <stop offset="45%" stopColor="var(--color-accent)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.82" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="108" rx="34" ry="6" fill="currentColor" opacity="0.12" />
      <path
        d="M60 14c24 0 44 18 44 42 0 26-18 46-44 46S16 82 16 56C16 32 36 14 60 14Z"
        fill="url(#pocketto-blob)"
      />
      <circle cx="44" cy="52" r="7" fill="#1a1714" />
      <circle cx="76" cy="52" r="7" fill="#1a1714" />
      <circle cx="46.5" cy="49.5" r="2.2" fill="#fffdf9" />
      <circle cx="78.5" cy="49.5" r="2.2" fill="#fffdf9" />
      <path
        d="M44 72c6 9 26 9 32 0"
        fill="none"
        stroke="#1a1714"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="88" cy="66" r="5" fill="#fffdf9" opacity="0.55" />
    </svg>
  );
}
