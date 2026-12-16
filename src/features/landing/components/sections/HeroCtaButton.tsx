import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface HeroCtaButtonProps {
  children: ReactNode;
  onClick?: () => void;
  to?: string;
  variant?: 'primary' | 'secondary';
  isLive?: boolean;
}

const VARIANT_CLASSES: Record<'primary' | 'secondary', string> = {
  primary:
    'bg-[#4A148F] text-white shadow-[0_4px_20px_rgba(74,20,143,0.4)]',
  secondary:
    'bg-white text-[#4A148F] shadow-[0_4px_15px_rgba(255,255,255,0.15)]',
};

export const HeroCtaButton = ({
  children,
  onClick,
  to,
  variant = 'primary',
  isLive = false,
}: HeroCtaButtonProps) => {
  const sharedClassName = `group relative w-full sm:w-auto sm:min-w-[200px] min-h-[52px] sm:h-[54px] py-2 sm:py-0 ${VARIANT_CLASSES[variant]} text-center px-5 sm:px-8 rounded-[100px] text-[15px] sm:text-[20px] font-semibold leading-tight flex items-center justify-center gap-2.5 transition-transform duration-300 ease-out active:scale-[0.95] cursor-pointer sm:whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`;

  const innerContent = (
    <>
      {/* Animated Border */}
      <div
        className="absolute inset-0 rounded-[100px] pointer-events-none overflow-hidden"
        style={{
          padding: '2px',
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      >
        <div
          className="absolute left-1/2 top-1/2 w-[200%] aspect-square -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:rotate-90 motion-reduce:transition-none"
          style={{
            background:
              'conic-gradient(from 315deg, #6700FF 0%, rgba(255, 255, 255, 0.04) 25%, #FFFFFF 50%, rgba(255, 255, 255, 0.07) 75%, #6700FF 100%)',
          }}
        />
      </div>

      {isLive && (
        <span className="relative z-10 flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
          <span className="animate-ping motion-reduce:animate-none absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
        </span>
      )}
      <span className="relative z-10 ponnala-nudge">{children}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} className={sharedClassName}>
        {innerContent}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={sharedClassName}>
      {innerContent}
    </button>
  );
};
