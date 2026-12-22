import React, { useState } from 'react';
import { getChampionIconUrl } from '../utils/ddragon';

interface ChampionAvatarProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  lockedGame?: number;
  banned?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-xs',
  lg: 'w-14 h-14 text-sm',
};

export const ChampionAvatar: React.FC<ChampionAvatarProps> = ({
  name,
  size = 'md',
  lockedGame,
  banned,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const url = getChampionIconUrl(name);
  const initials = name
    .split(/[\s']+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-900 select-none ${SIZE_MAP[size]} ${className}`}
    >
      {!failed && url ? (
        <img
          src={url}
          alt={name}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition ${
            lockedGame || banned ? 'grayscale opacity-35 scale-105' : ''
          }`}
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center font-display font-bold bg-gradient-to-br from-slate-800 to-slate-950 text-sky-300 ${
            lockedGame || banned ? 'opacity-35' : ''
          }`}
        >
          {initials}
        </div>
      )}

      {lockedGame !== undefined && (
        <div className="absolute inset-0 flex items-center justify-center bg-amber-950/55">
          <span className="rounded bg-amber-500/90 px-1 py-0.5 font-mono-num text-[9px] font-bold leading-none text-slate-950 shadow">
            G{lockedGame}
          </span>
        </div>
      )}

      {banned && lockedGame === undefined && (
        <div className="absolute inset-0 flex items-center justify-center bg-rose-950/55">
          <div className="h-[2px] w-[130%] -rotate-45 bg-rose-500/90" />
        </div>
      )}
    </div>
  );
};
