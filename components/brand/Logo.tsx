interface LogoIconProps {
  size?: number;
  className?: string;
}

export function LogoIcon({ size = 24, className = '' }: LogoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`.trim()}
    >
      {/* Outer coin ring */}
      <circle
        cx="16"
        cy="16"
        r="13.5"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      {/* Three ascending bars */}
      <rect x="9.5" y="18" width="3" height="5.5" rx="1" fill="currentColor" />
      <rect x="14.5" y="15" width="3" height="8.5" rx="1" fill="currentColor" />
      <rect x="19.5" y="12" width="3" height="11.5" rx="1" fill="currentColor" />
      {/* Upward trend line */}
      <path
        d="M9.5 14.5L15 10.5L22.5 8.5"
        stroke="#10b981"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 8L23 8.3L22.1 11.7"
        stroke="#10b981"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type LogoSize = 'sm' | 'md' | 'lg';

interface LogoProps {
  size?: LogoSize;
  className?: string;
}

const SIZE_CONFIG: Record<LogoSize, { icon: number; text: string; gap: string }> = {
  sm: { icon: 20, text: 'text-sm', gap: 'gap-1.5' },
  md: { icon: 24, text: 'text-base', gap: 'gap-2' },
  lg: { icon: 32, text: 'text-xl', gap: 'gap-2.5' },
};

export function Logo({ size = 'md', className = '' }: LogoProps) {
  const { icon, text, gap } = SIZE_CONFIG[size];

  return (
    <span
      className={`inline-flex items-center ${gap} text-slate-900 ${className}`.trim()}
    >
      <LogoIcon size={icon} />
      <span className={`${text} font-semibold tracking-tight`}>Coinsight</span>
    </span>
  );
}
