export const Logo = ({ size = 'md', dark = false }: { size?: 'sm' | 'md' | 'lg' | 'xl', dark?: boolean }) => {
  const sizes = {
    sm: 'h-6 w-auto',
    md: 'h-8 w-auto',
    lg: 'h-10 w-auto',
    xl: 'h-14 w-auto',
  };

  return (
    <div className="flex items-center gap-3 select-none group">
      <div className={`${sizes[size]} aspect-square relative flex items-center justify-center transition-all duration-500 transform group-hover:scale-105`}>
        <svg viewBox="0 0 100 100" className="w-full h-full" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="logo-grad-primary" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
          
          <rect width="100" height="100" rx="24" fill="url(#logo-grad-primary)" />
          
          <path
            d="M30 70V30L50 50L70 30V70"
            stroke="white"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          
          <circle cx="50" cy="50" r="4" fill="white" opacity="0.8" />
        </svg>
      </div>

      <span className={`font-bold tracking-tight transition-all duration-500
        ${dark ? 'text-white' : 'text-slate-900'}
        ${size === 'sm' ? 'text-lg' : size === 'md' ? 'text-2xl' : size === 'lg' ? 'text-3xl' : 'text-4xl'}`}>
        Infino
      </span>
    </div>
  );
};
