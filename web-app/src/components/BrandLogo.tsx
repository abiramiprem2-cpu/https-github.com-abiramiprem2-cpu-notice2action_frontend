interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  subtitle,
  inverted = false,
}: BrandLogoProps) {
  const iconDim = size === 'sm' ? 32 : size === 'lg' ? 44 : 38;
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="40" height="40" rx="11" fill="#0F172A" />
        <rect
          x="0.75"
          y="0.75"
          width="38.5"
          height="38.5"
          rx="10.25"
          stroke="#2563EB"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        <path
          d="M13 10.5H22.5L27.5 15.5V28.5C27.5 29.3284 26.8284 30 26 30H13C12.1716 30 11.5 29.3284 11.5 28.5V12C11.5 11.1716 12.1716 10.5 13 10.5Z"
          fill="#1E293B"
          stroke="#60A5FA"
          strokeWidth="1.5"
        />
        <path d="M22 10.5V16H27.5" stroke="#60A5FA" strokeWidth="1.5" strokeLinejoin="round" />
        <path
          d="M15.5 21.5L18.25 24.25L24 18.5"
          stroke="#38BDF8"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={`${textSize} font-extrabold tracking-tight ${
              inverted ? 'text-white' : 'text-slate-900 dark:text-white'
            }`}
          >
            Notice<span className={inverted ? 'text-sky-400' : 'text-blue-600 dark:text-blue-400'}>2</span>Action
          </span>
          {subtitle && (
            <span
              className={`mt-0.5 text-[11px] font-medium ${
                inverted ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
