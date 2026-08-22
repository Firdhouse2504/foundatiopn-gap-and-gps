import React, { useEffect, useState } from 'react';

interface CreditRewardToastProps {
  points: number;
  message?: string;
  onDismiss?: () => void;
}

export const CreditRewardToast: React.FC<CreditRewardToastProps> = ({
  points,
  message = 'Correct Answer!',
  onDismiss,
}) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setVisible(false);
      if (onDismiss) onDismiss();
    }, 2400);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  if (!visible) return null;

  return (
    <div
      id="credit-reward-toast"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none"
    >
      <div className="flex items-center gap-3 bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-400 text-slate-950 px-5 py-3 rounded-2xl shadow-xl shadow-amber-500/25 border-2 border-yellow-200">
        <div className="w-9 h-9 rounded-xl bg-white/90 flex items-center justify-center text-xl shadow-xs animate-bounce">
          🪙
        </div>
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-black text-lg sm:text-xl tracking-tight text-slate-950">
              +{points} Credit Points!
            </span>
            <span className="text-xs bg-black/15 text-slate-900 font-extrabold px-2 py-0.5 rounded-full">
              REWARD
            </span>
          </div>
          <p className="text-xs font-bold text-slate-900/80 -mt-0.5">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
};
