import React, { useEffect, useState } from 'react';

interface FloatingToken {
  id: string;
  symbol: string;
  className: string;
  style: React.CSSProperties;
  depth: number;
  reverse?: boolean;
}

const FLOATING_TOKENS: FloatingToken[] = [
  {
    id: 'tok-3',
    symbol: '3',
    className:
      'top-[9%] left-[3%] w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#64A8FF] to-[#1D6FD6] text-white text-2xl sm:text-3xl font-display font-extrabold shadow-[0_14px_28px_rgba(29,111,214,0.28),inset_0_-4px_0_rgba(0,0,0,0.18)]',
    style: { '--float-rot': '-9deg', '--float-dur': '7.4s', '--float-delay': '0s' } as React.CSSProperties,
    depth: 22,
  },
  {
    id: 'tok-plus',
    symbol: '+',
    className:
      'top-[22%] left-[44%] hidden lg:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FFAC8B] to-[#F06449] text-white text-2xl font-display font-extrabold shadow-[0_12px_24px_rgba(240,100,73,0.28),inset_0_-4px_0_rgba(0,0,0,0.16)]',
    style: { '--float-rot': '12deg', '--float-dur': '6.8s', '--float-delay': '0.4s' } as React.CSSProperties,
    depth: 30,
    reverse: true,
  },
  {
    id: 'tok-5',
    symbol: '5',
    className:
      'top-[12%] right-[4%] w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#6EE0B2] to-[#139F73] text-white text-xl sm:text-3xl font-display font-extrabold shadow-[0_14px_28px_rgba(19,159,115,0.28),inset_0_-4px_0_rgba(0,0,0,0.18)]',
    style: { '--float-rot': '10deg', '--float-dur': '8.2s', '--float-delay': '0.9s' } as React.CSSProperties,
    depth: 20,
    reverse: true,
  },
  {
    id: 'tok-mul',
    symbol: '×',
    className:
      'top-[34%] left-[2.5%] hidden md:flex w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFD666] to-[#F29F05] text-white text-2xl font-display font-extrabold shadow-[0_12px_24px_rgba(242,159,5,0.28),inset_0_-3px_0_rgba(0,0,0,0.16)]',
    style: { '--float-rot': '-14deg', '--float-dur': '9s', '--float-delay': '1.2s' } as React.CSSProperties,
    depth: 18,
  },
  {
    id: 'tok-4',
    symbol: '4',
    className:
      'top-[47%] right-[2.8%] hidden md:flex w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C4A5FF] to-[#7448E8] text-white text-2xl font-display font-extrabold shadow-[0_14px_28px_rgba(116,72,232,0.28),inset_0_-4px_0_rgba(0,0,0,0.18)]',
    style: { '--float-rot': '8deg', '--float-dur': '8.6s', '--float-delay': '0.6s' } as React.CSSProperties,
    depth: 26,
    reverse: true,
  },
  {
    id: 'tok-div',
    symbol: '÷',
    className:
      'top-[65%] left-[3.5%] hidden lg:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-[#72D5FF] to-[#0A84C1] text-white text-2xl font-display font-extrabold shadow-[0_12px_24px_rgba(10,132,193,0.26),inset_0_-3px_0_rgba(0,0,0,0.16)]',
    style: { '--float-rot': '11deg', '--float-dur': '7.8s', '--float-delay': '1.5s' } as React.CSSProperties,
    depth: 20,
  },
  {
    id: 'tok-eq',
    symbol: '=',
    className:
      'top-[79%] right-[4%] hidden lg:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-[#FFA2C0] to-[#E04F80] text-white text-2xl font-display font-extrabold shadow-[0_12px_24px_rgba(224,79,128,0.25),inset_0_-3px_0_rgba(0,0,0,0.16)]',
    style: { '--float-rot': '-8deg', '--float-dur': '7.2s', '--float-delay': '0.3s' } as React.CSSProperties,
    depth: 24,
    reverse: true,
  },
];

const STARS: Array<{ id: string; top: string; left: string; size: number; color: string; dur: string; delay: string }> = [
  { id: 's1', top: '8%', left: '24%', size: 14, color: '#F59E0B', dur: '4.2s', delay: '0s' },
  { id: 's2', top: '16%', left: '72%', size: 12, color: '#6366F1', dur: '5.1s', delay: '0.8s' },
  { id: 's3', top: '31%', left: '89%', size: 16, color: '#F97352', dur: '4.8s', delay: '1.2s' },
  { id: 's4', top: '42%', left: '11%', size: 12, color: '#10B981', dur: '5.6s', delay: '0.4s' },
  { id: 's5', top: '57%', left: '93%', size: 13, color: '#F59E0B', dur: '4.4s', delay: '1.5s' },
  { id: 's6', top: '72%', left: '14%', size: 15, color: '#3B82F6', dur: '5.3s', delay: '0.7s' },
  { id: 's7', top: '86%', left: '68%', size: 12, color: '#8B5CF6', dur: '4.9s', delay: '1.1s' },
  { id: 's8', top: '92%', left: '26%', size: 14, color: '#F59E0B', dur: '5.2s', delay: '0.2s' },
];

export const FloatingMathsBackdrop: React.FC = () => {
  const [parallax, setParallax] = useState({ x: 0, y: 0, scrollY: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let targetScroll = window.scrollY;

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setParallax({ x: targetX, y: targetY, scrollY: targetScroll });
      });
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
      schedule();
    };

    const handleScroll = () => {
      targetScroll = window.scrollY;
      schedule();
    };

    window.addEventListener('pointermove', handleMove, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none z-0"
    >
      {/* Layer 1: Subtle dot-grid atmospheric depth */}
      <div className="absolute inset-0 dot-depth-grid opacity-60" />

      {/* Layer 2: Soft drifting ambient sunlight washes */}
      <div
        className="absolute -top-28 -left-24 w-[420px] h-[420px] rounded-full bg-[#BFE0FF]/60 blur-3xl animate-drift-glow"
      />
      <div
        className="absolute top-[18%] -right-24 w-[440px] h-[440px] rounded-full bg-[#DFD2FF]/55 blur-3xl animate-drift-glow"
        style={{ animationDelay: '-5s' }}
      />
      <div
        className="absolute top-[52%] -left-20 w-[380px] h-[380px] rounded-full bg-[#C2F4E2]/55 blur-3xl animate-drift-glow"
        style={{ animationDelay: '-9s' }}
      />
      <div
        className="absolute bottom-[6%] right-[10%] w-[360px] h-[360px] rounded-full bg-[#FFE6BA]/60 blur-3xl animate-drift-glow"
        style={{ animationDelay: '-12s' }}
      />

      {/* Layer 3: Twinkling 4-point sparkles */}
      {STARS.map((star) => (
        <svg
          key={star.id}
          viewBox="0 0 24 24"
          width={star.size}
          height={star.size}
          className="absolute animate-twinkle"
          style={
            {
              top: star.top,
              left: star.left,
              '--twinkle-dur': star.dur,
              '--twinkle-delay': star.delay,
            } as React.CSSProperties
          }
        >
          <path
            d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
            fill={star.color}
          />
        </svg>
      ))}

      {/* Layer 4: Subtle parallax decorative geometric rings */}
      <div
        className="hidden md:block absolute top-[20%] right-[16%] w-24 h-24 rounded-full border-[6px] border-[#FFFFFF]/65"
        style={{
          transform: reducedMotion
            ? undefined
            : `translate3d(${parallax.x * -12}px, ${parallax.y * -10 + parallax.scrollY * -0.04}px, 0)`,
        }}
      />
      <div
        className="hidden md:block absolute top-[58%] right-[9%] w-16 h-16 rounded-2xl border-[5px] border-[#FFFFFF]/65 rotate-12"
        style={{
          transform: reducedMotion
            ? undefined
            : `translate3d(${parallax.x * 10}px, ${parallax.y * 8 + parallax.scrollY * -0.05}px, 0) rotate(18deg)`,
        }}
      />

      {/* Layer 5: Floating sculpted 3D mathematical blocks */}
      {FLOATING_TOKENS.map((tok) => {
        const tx = reducedMotion ? 0 : parallax.x * tok.depth * 0.55;
        const ty = reducedMotion ? 0 : parallax.y * tok.depth * 0.4 + parallax.scrollY * -0.03 * (tok.depth / 20);
        return (
          <div
            key={tok.id}
            className="absolute inset-0"
            style={{
              transform: `translate3d(${tx}px, ${ty}px, 0)`,
              transition: reducedMotion ? undefined : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <div
              className={`absolute flex items-center justify-center ${
                tok.reverse ? 'animate-float-reverse' : 'animate-float-slow'
              } ${tok.className}`}
              style={tok.style}
            >
              {tok.symbol}
            </div>
          </div>
        );
      })}
    </div>
  );
};
