export const Logo = ({ size = 'md', dark = false, id = 'main' }: { size?: 'sm' | 'md' | 'lg' | 'xl', dark?: boolean, id?: string }) => {
  const sizes = {
    sm: 'h-6 w-auto',
    md: 'h-8 w-auto',
    lg: 'h-10 w-auto',
    xl: 'h-14 w-auto',
  };

  const gradId = `logo-grad-${id}`;

  return (
    <div className="flex items-center gap-3 select-none group">
      <div className={`${sizes[size]} aspect-square relative flex items-center justify-center transition-all duration-500 transform group-hover:scale-105`}>
        <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-xl" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop stopColor="#005bc4"/>
              <stop offset="1" stopColor="#4388fd"/>
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="10" fill={`url(#${gradId})`} />
          <path d="M11 9.5C11 8.67157 11.6716 8 12.5 8H19.5C20.3284 8 21 8.67157 21 9.5V11.5C21 11.7761 20.7761 12 20.5 12H18V20H20.5C20.7761 20 21 20.2239 21 20.5V22.5C21 23.3284 20.3284 24 19.5 24H12.5C11.6716 24 11 23.3284 11 22.5V20.5C11 20.2239 11.2239 20 11.5 20H14V12H11.5C11.2239 12 11 11.7761 11 11.5V9.5Z" fill="white"/>
          <rect x="0.5" y="0.5" width="31" height="31" rx="9.5" stroke="white" strokeOpacity="0.2"/>
        </svg>
      </div>

      <span className={`font-black tracking-tighter transition-all duration-500
        ${dark ? 'text-white' : 'text-slate-900'}
        ${size === 'sm' ? 'text-lg' : size === 'md' ? 'text-2xl' : size === 'lg' ? 'text-3xl' : 'text-4xl'}`}>
        Infino
      </span>
    </div>
  );
};
