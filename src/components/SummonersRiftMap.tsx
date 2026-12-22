import React, { useMemo, useState } from 'react';
import type { TeamProfile } from '../types/warroom';

interface SummonersRiftMapProps {
  team: TeamProfile;
}

export const SummonersRiftMap: React.FC<SummonersRiftMapProps> = ({ team }) => {
  const [sideFilter, setSideFilter] = useState<'all' | 'blue' | 'red'>('all');
  const [hoverBin, setHoverBin] = useState<{ gx: number; gy: number; count: number; zone: string } | null>(null);

  const gridSize = team.spatial.gridSize || 12;

  const { bins, maxVal, totalKills, topsidePct, botsidePct, midRiverPct } = useMemo(() => {
    const bArr = team.spatial.blueEarlyKills || new Array(144).fill(0);
    const rArr = team.spatial.redEarlyKills || new Array(144).fill(0);
    const merged = new Array(gridSize * gridSize).fill(0);

    let maxV = 1;
    let total = 0;
    let topSum = 0;
    let botSum = 0;
    let midSum = 0;

    for (let i = 0; i < merged.length; i++) {
      const v =
        sideFilter === 'blue' ? bArr[i] || 0 : sideFilter === 'red' ? rArr[i] || 0 : (bArr[i] || 0) + (rArr[i] || 0);
      merged[i] = v;
      if (v > maxV) maxV = v;
      total += v;

      const gx = i % gridSize;
      const gy = Math.floor(i / gridSize); // 0 = bottom (Blue base), 11 = top (Red base)
      const diag = gy - gx; // > +2 => Topside/Grub quadrant; < -2 => Botside/Dragon quadrant
      if (diag >= 2) topSum += v;
      else if (diag <= -2) botSum += v;
      else midSum += v;
    }

    return {
      bins: merged,
      maxVal: maxV,
      totalKills: total,
      topsidePct: total ? Math.round((topSum / total) * 100) : 0,
      botsidePct: total ? Math.round((botSum / total) * 100) : 0,
      midRiverPct: total ? Math.round((midSum / total) * 100) : 0,
    };
  }, [team, sideFilter, gridSize]);

  function getZoneName(gx: number, gy: number): string {
    if (gx <= 2 && gy <= 2) return 'Blue Base';
    if (gx >= 9 && gy >= 9) return 'Red Base';
    if (gx <= 3 && gy >= 7) return 'Top Lane';
    if (gx >= 7 && gy <= 3) return 'Bot Lane';
    if (gx >= 3 && gx <= 5 && gy >= 6 && gy <= 8) return 'Voidgrub / Baron Pit';
    if (gx >= 6 && gx <= 8 && gy >= 3 && gy <= 5) return 'Dragon Pit';
    if (Math.abs(gx - gy) <= 1) return 'Mid Lane / Center';
    return gy > gx ? 'Topside Jungle / River' : 'Botside Jungle / River';
  }

  return (
    <div className="tactical-card rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold tracking-wide text-slate-100 uppercase">
            Early-Game Skirmish Heatmap (&lt;14:00)
          </h3>
          <p className="text-xs text-slate-400">
            Real GRID <span className="font-mono-num text-sky-300">{totalKills}</span> early kills binned on Summoner&apos;s Rift
          </p>
        </div>
        <div className="flex rounded-lg border border-slate-700/80 bg-slate-950/80 p-0.5 text-xs">
          {(['all', 'blue', 'red'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSideFilter(s)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                sideFilter === s
                  ? s === 'blue'
                    ? 'bg-sky-500/25 text-sky-300'
                    : s === 'red'
                      ? 'bg-rose-500/25 text-rose-300'
                      : 'bg-slate-700/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {s === 'all' ? 'All' : s === 'blue' ? 'Blue' : 'Red'}
            </button>
          ))}
        </div>
      </div>

      {/* Tactical SVG Summoner's Rift */}
      <div className="relative mx-auto w-full max-w-[330px] aspect-square overflow-hidden rounded-xl border border-slate-700/80 bg-[#07111e]">
        <svg viewBox="0 0 240 240" className="h-full w-full">
          <defs>
            <radialGradient id="blueBaseGlow" cx="12%" cy="88%" r="35%">
              <stop offset="0%" stopColor="#00AEFF" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#00AEFF" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="redBaseGlow" cx="88%" cy="12%" r="35%">
              <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Base terrain & ambient glow */}
          <rect x="0" y="0" width="240" height="240" fill="#07111e" />
          <rect x="0" y="0" width="240" height="240" fill="url(#blueBaseGlow)" />
          <rect x="0" y="0" width="240" height="240" fill="url(#redBaseGlow)" />

          {/* Subtle tactical grid */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const p = (idx + 1) * 20;
            return (
              <g key={idx} opacity="0.09">
                <line x1={p} y1={0} x2={p} y2={240} stroke="#94a3b8" strokeWidth="0.6" />
                <line x1={0} y1={p} x2={240} y2={p} stroke="#94a3b8" strokeWidth="0.6" />
              </g>
            );
          })}

          {/* River diagonal (Top-Left to Bottom-Right) */}
          <path
            d="M 28 28 Q 75 88 120 120 Q 165 152 212 212"
            stroke="#0ea5e9"
            strokeOpacity="0.18"
            strokeWidth="22"
            fill="none"
            strokeLinecap="round"
          />

          {/* Three Lanes */}
          {/* Top Lane */}
          <path
            d="M 24 216 L 24 34 Q 24 22 36 22 L 216 22"
            stroke="#334155"
            strokeOpacity="0.55"
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />
          {/* Bot Lane */}
          <path
            d="M 24 218 L 204 218 Q 218 218 218 204 L 218 24"
            stroke="#334155"
            strokeOpacity="0.55"
            strokeWidth="12"
            fill="none"
            strokeLinecap="round"
          />
          {/* Mid Lane */}
          <line
            x1="28"
            y1="212"
            x2="212"
            y2="28"
            stroke="#334155"
            strokeOpacity="0.55"
            strokeWidth="11"
            strokeLinecap="round"
          />

          {/* Heatmap density cells (GRID y=0 is bottom-left Blue base -> SVG y = 240 - (gy+1)*cell) */}
          {bins.map((count, idx) => {
            if (count <= 0) return null;
            const gx = idx % gridSize;
            const gy = Math.floor(idx / gridSize);
            const cell = 240 / gridSize;
            const sx = gx * cell;
            const sy = 240 - (gy + 1) * cell;
            const intensity = Math.min(1, count / maxVal);
            const fill =
              sideFilter === 'red'
                ? `rgba(244, 63, 94, ${0.18 + intensity * 0.72})`
                : sideFilter === 'blue'
                  ? `rgba(0, 174, 255, ${0.18 + intensity * 0.72})`
                  : intensity > 0.65
                    ? `rgba(245, 158, 11, ${0.35 + intensity * 0.58})`
                    : `rgba(56, 189, 248, ${0.18 + intensity * 0.62})`;

            return (
              <g
                key={idx}
                className="cursor-pointer"
                onMouseEnter={() => setHoverBin({ gx, gy, count, zone: getZoneName(gx, gy) })}
                onMouseLeave={() => setHoverBin(null)}
              >
                <rect
                  x={sx + 1}
                  y={sy + 1}
                  width={cell - 2}
                  height={cell - 2}
                  rx="4"
                  fill={fill}
                  stroke={intensity > 0.6 ? 'rgba(255,255,255,0.35)' : 'none'}
                  strokeWidth="0.8"
                />
                {intensity >= 0.45 && (
                  <text
                    x={sx + cell / 2}
                    y={sy + cell / 2 + 3}
                    textAnchor="middle"
                    fontSize="7.5"
                    fontWeight="700"
                    fill="#ffffff"
                    style={{ fontFamily: 'JetBrains Mono, monospace' }}
                  >
                    {count}
                  </text>
                )}
              </g>
            );
          })}

          {/* Baron / Voidgrub Pit Marker (x~4950, y~10400 => sx~79, sy~68) */}
          <circle cx="80" cy="70" r="8" fill="#1e1b4b" stroke="#a855f7" strokeWidth="1.5" />
          <text x="80" y="72.5" textAnchor="middle" fontSize="6.5" fill="#e9d5ff" fontWeight="700">
            VG
          </text>

          {/* Dragon Pit Marker (x~9866, y~4414 => sx~158, sy~165) */}
          <circle cx="158" cy="166" r="8" fill="#451a03" stroke="#f59e0b" strokeWidth="1.5" />
          <text x="158" y="168.5" textAnchor="middle" fontSize="6.5" fill="#fef3c7" fontWeight="700">
            DR
          </text>

          {/* Nexus Labels */}
          <text x="14" y="232" fontSize="7" fill="#38bdf8" fontWeight="700" opacity="0.85">
            BLUE
          </text>
          <text x="206" y="14" fontSize="7" fill="#fb7185" fontWeight="700" opacity="0.85">
            RED
          </text>
        </svg>

        {hoverBin && (
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 rounded-lg border border-sky-500/40 bg-slate-950/90 px-2.5 py-1.5 text-[11px] text-slate-200 backdrop-blur">
            <span className="font-semibold text-sky-300">{hoverBin.zone}</span> ·{' '}
            <span className="font-mono-num font-bold text-amber-300">{hoverBin.count}</span> early kills (&lt;14m)
          </div>
        )}
      </div>

      {/* Quadrant Summary Pills */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1.5">
          <div className="text-[10px] uppercase tracking-wider text-purple-300">Topside / VG</div>
          <div className="font-mono-num text-sm font-bold text-white">{topsidePct}%</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1.5">
          <div className="text-[10px] uppercase tracking-wider text-sky-300">Mid / Center</div>
          <div className="font-mono-num text-sm font-bold text-white">{midRiverPct}%</div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1.5">
          <div className="text-[10px] uppercase tracking-wider text-amber-300">Botside / DR</div>
          <div className="font-mono-num text-sm font-bold text-white">{botsidePct}%</div>
        </div>
      </div>
    </div>
  );
};
