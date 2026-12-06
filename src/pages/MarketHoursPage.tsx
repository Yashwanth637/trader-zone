import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Globe, Zap, Flame, Calendar } from 'lucide-react';
import { getWorldMapDots, WORLD_MAP_WIDTH, WORLD_MAP_HEIGHT } from '../lib/worldMapDots';
import { useTheme } from '../context/ThemeContext';

type CountryCode = 'GB' | 'US' | 'JP' | 'AU';

interface MarketSession {
  id: string;
  name: string;
  city: string;
  countryLabel: string;
  countryCode: CountryCode;
  openUtc: number; // Hour in UTC [0..23]
  closeUtc: number; // Hour in UTC [0..23]
  timezone: string;
  rowTopPct: number;
  accentBorder: string;
  activePillDark: string;
  activePillLight: string;
}

const MARKET_SESSIONS: MarketSession[] = [
  {
    id: 'london',
    name: 'London Session',
    city: 'London',
    countryLabel: 'London, UK',
    countryCode: 'GB',
    openUtc: 8,
    closeUtc: 16,
    timezone: 'GMT / BST',
    rowTopPct: 24,
    accentBorder: 'border-primary/40',
    activePillDark: 'bg-purple-500/25 border-purple-400/50 text-white shadow-[0_0_20px_rgba(139,92,246,0.22)]',
    activePillLight: 'bg-purple-500/15 border-purple-500/40 text-purple-950 shadow-sm'
  },
  {
    id: 'newyork',
    name: 'New York Session',
    city: 'New York',
    countryLabel: 'New York, USA',
    countryCode: 'US',
    openUtc: 13,
    closeUtc: 22,
    timezone: 'EST / EDT',
    rowTopPct: 39,
    accentBorder: 'border-emerald-500/40',
    activePillDark: 'bg-emerald-500/22 border-emerald-400/50 text-white shadow-[0_0_20px_rgba(16,185,129,0.2)]',
    activePillLight: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-950 shadow-sm'
  },
  {
    id: 'tokyo',
    name: 'Tokyo Session',
    city: 'Tokyo',
    countryLabel: 'Tokyo, Japan',
    countryCode: 'JP',
    openUtc: 0,
    closeUtc: 9,
    timezone: 'JST (UTC+9)',
    rowTopPct: 57,
    accentBorder: 'border-amber-500/40',
    activePillDark: 'bg-amber-500/22 border-amber-400/45 text-white shadow-[0_0_20px_rgba(245,158,11,0.18)]',
    activePillLight: 'bg-amber-500/15 border-amber-500/40 text-amber-950 shadow-sm'
  },
  {
    id: 'sydney',
    name: 'Sydney Session',
    city: 'Sydney',
    countryLabel: 'Sydney, Australia',
    countryCode: 'AU',
    openUtc: 22,
    closeUtc: 7,
    timezone: 'AEST / AEDT',
    rowTopPct: 77,
    accentBorder: 'border-cyan-500/40',
    activePillDark: 'bg-cyan-500/22 border-cyan-400/45 text-white shadow-[0_0_20px_rgba(6,182,212,0.18)]',
    activePillLight: 'bg-cyan-500/15 border-cyan-500/40 text-cyan-950 shadow-sm'
  }
];

const MAP_ANCHOR_UTC = 23.0;

function utcHourToPercent(utcHour: number): number {
  const normalized = (((MAP_ANCHOR_UTC - utcHour) % 24) + 24) % 24;
  return (normalized / 24) * 100;
}

interface SessionSegment {
  leftPct: number;
  widthPct: number;
  isPrimaryLabel: boolean;
  roundLeft: boolean;
  roundRight: boolean;
}

function getSessionSegments(openUtc: number, closeUtc: number): SessionSegment[] {
  const rightEdge = utcHourToPercent(openUtc);
  const leftEdge = utcHourToPercent(closeUtc);

  if (leftEdge < rightEdge) {
    return [
      {
        leftPct: leftEdge,
        widthPct: rightEdge - leftEdge,
        isPrimaryLabel: true,
        roundLeft: true,
        roundRight: true
      }
    ];
  }

  // Session crosses horizontal boundary (e.g. Sydney 22:00 - 07:00 UTC)
  const rightSegmentWidth = 100 - leftEdge;
  const leftSegmentWidth = rightEdge;
  return [
    {
      leftPct: leftEdge,
      widthPct: rightSegmentWidth,
      isPrimaryLabel: rightSegmentWidth >= leftSegmentWidth,
      roundLeft: true,
      roundRight: false
    },
    {
      leftPct: 0,
      widthPct: leftSegmentWidth,
      isPrimaryLabel: leftSegmentWidth > rightSegmentWidth,
      roundLeft: false,
      roundRight: true
    }
  ];
}

function isForexWeekendClosed(date: Date): boolean {
  const day = date.getUTCDay(); // 0 = Sun, 5 = Fri, 6 = Sat
  const hour = date.getUTCHours();
  if (day === 6) return true;
  if (day === 5 && hour >= 22) return true;
  if (day === 0 && hour < 22) return true;
  return false;
}

function formatUtcRangeInLocal(openUtc: number, closeUtc: number): string {
  const fmt = (utcH: number) => {
    const d = new Date();
    d.setUTCHours(utcH, 0, 0, 0);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };
  return `${fmt(openUtc)} - ${fmt(closeUtc)}`;
}

const FlagIcon: React.FC<{ code: CountryCode }> = ({ code }) => {
  switch (code) {
    case 'GB':
      return (
        <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[3px] shrink-0 shadow-sm overflow-hidden">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case 'US':
      return (
        <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[3px] shrink-0 shadow-sm overflow-hidden">
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect y="0" width="24" height="2.3" fill="#B22234" />
          <rect y="4.6" width="24" height="2.3" fill="#B22234" />
          <rect y="9.2" width="24" height="2.3" fill="#B22234" />
          <rect y="13.7" width="24" height="2.3" fill="#B22234" />
          <rect width="10.5" height="9.2" fill="#3C3B6E" />
          <circle cx="2.5" cy="2.3" r="0.7" fill="#FFFFFF" />
          <circle cx="5.2" cy="2.3" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="2.3" r="0.7" fill="#FFFFFF" />
          <circle cx="3.8" cy="4.6" r="0.7" fill="#FFFFFF" />
          <circle cx="6.6" cy="4.6" r="0.7" fill="#FFFFFF" />
          <circle cx="2.5" cy="6.9" r="0.7" fill="#FFFFFF" />
          <circle cx="5.2" cy="6.9" r="0.7" fill="#FFFFFF" />
          <circle cx="8" cy="6.9" r="0.7" fill="#FFFFFF" />
        </svg>
      );
    case 'JP':
      return (
        <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[3px] shrink-0 shadow-sm overflow-hidden">
          <rect width="24" height="16" fill="#FFFFFF" />
          <circle cx="12" cy="8" r="4.5" fill="#BC002D" />
        </svg>
      );
    case 'AU':
      return (
        <svg viewBox="0 0 24 16" className="w-5 h-3.5 rounded-[3px] shrink-0 shadow-sm overflow-hidden">
          <rect width="24" height="16" fill="#00008B" />
          <rect width="11" height="8" fill="#012169" />
          <path d="M0 0L11 8M11 0L0 8" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M5.5 0V8M0 4H11" stroke="#FFFFFF" strokeWidth="2.4" />
          <path d="M5.5 0V8M0 4H11" stroke="#C8102E" strokeWidth="1.2" />
          <circle cx="5.5" cy="12" r="1.2" fill="#FFFFFF" />
          <circle cx="17.5" cy="4.5" r="0.9" fill="#FFFFFF" />
          <circle cx="20.5" cy="7.5" r="0.9" fill="#FFFFFF" />
          <circle cx="18" cy="11.5" r="1" fill="#FFFFFF" />
          <circle cx="15" cy="8" r="0.8" fill="#FFFFFF" />
        </svg>
      );
  }
};

export const MarketHoursPage: React.FC = () => {
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [now, setNow] = useState(() => new Date());
  const [timeDisplayMode, setTimeDisplayMode] = useState<'local' | 'utc'>('local');
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const mapDots = useMemo(() => getWorldMapDots(), []);

  const weekendClosed = isForexWeekendClosed(now);
  const currentUtcHour = now.getUTCHours();
  const currentUtcDecimal =
    currentUtcHour + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const timeNeedlePct = utcHourToPercent(currentUtcDecimal);

  const isSessionOpen = (s: MarketSession): boolean => {
    if (weekendClosed) return false;
    if (s.openUtc < s.closeUtc) {
      return currentUtcHour >= s.openUtc && currentUtcHour < s.closeUtc;
    }
    return currentUtcHour >= s.openUtc || currentUtcHour < s.closeUtc;
  };

  const openSessions = MARKET_SESSIONS.filter(isSessionOpen);
  const isLondonNyOverlap =
    !weekendClosed && currentUtcHour >= 13 && currentUtcHour < 16;

  const formattedClock =
    timeDisplayMode === 'local'
      ? now.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        })
      : now.toUTCString().slice(17, 25);

  const badgeClampedPct = Math.max(7, Math.min(93, timeNeedlePct));

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Header & Route Pills */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-primary" />
            <span>Global Market Hours & Sessions</span>
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Live institutional market session tracking, liquidity overlap windows, and session clocks.
          </p>
        </div>

        {/* Top-Right Toggle Navigation: Hot Topics vs Event Calendar vs Market Hours */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => navigate('/hot-topics')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border bg-surface-card hover:bg-surface-hover text-orange-600 dark:text-orange-400 transition-all shadow-sm cursor-pointer"
          >
            <Flame className="w-4 h-4 text-orange-500 dark:text-orange-400" />
            <span>Hot Topics</span>
          </button>

          <button
            onClick={() => navigate('/calendar')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-border bg-surface-card hover:bg-surface-hover text-red-600 dark:text-red-400 transition-all shadow-sm cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-red-500" />
            <span>Event Calendar</span>
          </button>

          <button className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-purple-500/40 bg-purple-500/15 text-purple-600 dark:text-purple-400 shadow-sm shadow-purple-500/20">
            <Clock className="w-4 h-4" />
            <span>Market Hours</span>
          </button>
        </div>
      </div>

      {/* Main Market Sessions Dotted World Map Timeline Card (Reference Design) */}
      <div
        className={`rounded-2xl border p-5 sm:p-7 overflow-hidden transition-colors ${
          isDark
            ? 'bg-[#0D0D10] border-white/[0.08]'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        {/* Top Row: Title + Weekend/Active Status Pill + Local/UTC Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Market Sessions
            </h2>

            {/* Status Pill matching reference image */}
            <div className="mt-3 inline-flex items-center gap-2.5 px-4 py-2 rounded-full border text-sm font-medium transition-colors bg-black/[0.04] dark:bg-white/[0.07] border-black/[0.07] dark:border-white/[0.08] text-foreground">
              {weekendClosed ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-zinc-400 dark:bg-zinc-400 shrink-0" />
                  <span className="text-slate-700 dark:text-zinc-200">
                    Closed for the weekend
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="text-slate-800 dark:text-zinc-100">
                    {isLondonNyOverlap
                      ? 'London & New York Overlap Active'
                      : openSessions.length > 0
                      ? `Open: ${openSessions.map((s) => s.city).join(', ')}`
                      : 'Markets Open'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Local / UTC Switch */}
          <div className="flex items-center gap-2 self-start">
            <div
              className={`inline-flex items-center p-1 rounded-full border text-xs font-semibold ${
                isDark
                  ? 'bg-white/[0.04] border-white/10'
                  : 'bg-slate-100 border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => setTimeDisplayMode('local')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  timeDisplayMode === 'local'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                Local Time
              </button>
              <button
                type="button"
                onClick={() => setTimeDisplayMode('utc')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  timeDisplayMode === 'utc'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                UTC
              </button>
            </div>
          </div>
        </div>

        {/* World Map & Timeline Canvas */}
        <div className="relative pt-10 pb-2 select-none">
          {/* Floating Red Current-Time Pill */}
          <div
            className="absolute top-0 z-30 -translate-x-1/2 pointer-events-none transition-[left] duration-500 ease-linear"
            style={{ left: `${badgeClampedPct}%` }}
          >
            <div
              className="px-3.5 py-1.5 rounded-lg bg-[#F23645] font-mono text-sm sm:text-base font-semibold tracking-wide shadow-lg shadow-red-500/30 whitespace-nowrap"
              style={{ color: '#ffffff' }}
            >
              {formattedClock}
            </div>
          </div>

          {/* Map Viewport */}
          <div className="relative w-full aspect-[5/2] min-h-[250px] sm:min-h-[310px] overflow-hidden rounded-xl">
            {/* Procedural Dotted World Map SVG */}
            <svg
              viewBox={`0 0 ${WORLD_MAP_WIDTH} ${WORLD_MAP_HEIGHT}`}
              preserveAspectRatio="none"
              className="w-full h-full block"
              aria-hidden="true"
            >
              {mapDots.map((dot, idx) => (
                <circle
                  key={idx}
                  cx={dot.x}
                  cy={dot.y}
                  r={1.35}
                  fill={isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(15, 23, 42, 0.22)'}
                />
              ))}
            </svg>

            {/* 4 Session Overlay Bars */}
            {MARKET_SESSIONS.map((session) => {
              const open = isSessionOpen(session);
              const segments = getSessionSegments(session.openUtc, session.closeUtc);
              const isHovered = hoveredSessionId === session.id;

              return (
                <React.Fragment key={session.id}>
                  {segments.map((seg, segIdx) => {
                    const radiusClass =
                      seg.roundLeft && seg.roundRight
                        ? 'rounded-full'
                        : seg.roundLeft
                        ? 'rounded-l-full rounded-r-none'
                        : 'rounded-r-full rounded-l-none';

                    const barClasses = open
                      ? isDark
                        ? session.activePillDark
                        : session.activePillLight
                      : isDark
                      ? 'bg-white/[0.12] border-white/[0.08] text-zinc-200/90 hover:bg-white/[0.18]'
                      : 'bg-slate-900/[0.08] border-slate-900/[0.08] text-slate-800 hover:bg-slate-900/[0.13]';

                    return (
                      <div
                        key={`${session.id}-${segIdx}`}
                        onMouseEnter={() => setHoveredSessionId(session.id)}
                        onMouseLeave={() => setHoveredSessionId(null)}
                        style={{
                          top: `${session.rowTopPct}%`,
                          left: `${seg.leftPct}%`,
                          width: `${seg.widthPct}%`
                        }}
                        className={`absolute h-9 sm:h-10 -translate-y-1/2 border backdrop-blur-[3px] flex items-center justify-center transition-all duration-200 z-10 cursor-pointer ${radiusClass} ${barClasses} ${
                          isHovered ? 'ring-1 ring-primary/50 z-25' : ''
                        }`}
                      >
                        {seg.isPrimaryLabel && (
                          <div className="flex items-center gap-2 px-3 truncate">
                            <FlagIcon code={session.countryCode} />
                            <span className="text-xs sm:text-sm font-medium tracking-tight truncate">
                              {session.city}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Hover Detail Tooltip */}
                  {isHovered && (
                    <div
                      style={{
                        top: `${Math.max(8, session.rowTopPct - 18)}%`,
                        left: `${Math.min(
                          72,
                          Math.max(12, segments[0].leftPct + segments[0].widthPct / 2 - 12)
                        )}%`
                      }}
                      className={`absolute z-40 px-3 py-2 rounded-xl border text-xs shadow-xl pointer-events-none backdrop-blur-md whitespace-nowrap ${
                        isDark
                          ? 'bg-[#16161C]/95 border-white/15 text-white'
                          : 'bg-white/95 border-slate-200 text-slate-900'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-2">
                        <FlagIcon code={session.countryCode} />
                        <span>{session.name}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                            open
                              ? 'bg-emerald-500/20 text-emerald-500'
                              : 'bg-zinc-500/20 text-zinc-400'
                          }`}
                        >
                          {open ? 'OPEN' : weekendClosed ? 'WEEKEND' : 'CLOSED'}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted mt-1 font-mono">
                        Local: {formatUtcRangeInLocal(session.openUtc, session.closeUtc)} · UTC:{' '}
                        {String(session.openUtc).padStart(2, '0')}:00 -{' '}
                        {String(session.closeUtc).padStart(2, '0')}:00
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            })}

            {/* Live Red Vertical Time Needle */}
            <div
              className="absolute top-0 bottom-0 w-[2.5px] bg-[#F23645] shadow-[0_0_12px_rgba(242,54,69,0.65)] z-20 pointer-events-none transition-[left] duration-500 ease-linear"
              style={{ left: `${timeNeedlePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Overlap & Universal Time Strip */}
      <div className="p-5 rounded-2xl bg-surface-card border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-6 flex-wrap">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
              Current Universal Time
            </span>
            <div className="text-2xl font-black text-foreground font-mono mt-0.5">
              {now.toUTCString().slice(17, 25)}{' '}
              <span className="text-xs font-normal text-muted">UTC</span>
            </div>
          </div>
          <div className="h-9 w-px bg-border hidden sm:block" />
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
              Local Device Time
            </span>
            <div className="text-lg font-bold text-foreground font-mono mt-0.5">
              {now.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
              })}
            </div>
          </div>
        </div>

        {isLondonNyOverlap ? (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center gap-3 text-xs text-emerald-700 dark:text-emerald-300">
            <Zap className="w-5 h-5 text-emerald-500 shrink-0 animate-pulse" />
            <div>
              <strong className="block text-foreground">
                London & New York Overlap Active!
              </strong>
              <span>Highest liquidity and volatility window of the trading day.</span>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-surface border border-border flex items-center gap-3 text-xs text-muted">
            <Globe className="w-5 h-5 text-primary shrink-0" />
            <div>
              <strong className="block text-foreground">
                {weekendClosed ? 'Weekend Market Pause' : 'Standard Session Mode'}
              </strong>
              <span>
                London/NY overlap occurs daily between 13:00 - 16:00 UTC (
                {formatUtcRangeInLocal(13, 16)} Local).
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Session Detail Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {MARKET_SESSIONS.map((s) => {
          const open = isSessionOpen(s);
          return (
            <div
              key={s.id}
              className={`premium-card p-5 space-y-3.5 border ${
                open ? s.accentBorder : 'border-border/70 opacity-85'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <FlagIcon code={s.countryCode} />
                  <div>
                    <h3 className="text-base font-bold text-foreground">{s.name}</h3>
                    <div className="text-xs text-muted">{s.countryLabel}</div>
                  </div>
                </div>

                <span
                  className={`text-[11px] font-bold px-3 py-1 rounded-full border ${
                    open
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-muted border-border'
                  }`}
                >
                  {open ? 'SESSION OPEN' : weekendClosed ? 'WEEKEND' : 'CLOSED'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-3 border-t border-border">
                <div>
                  <span className="text-muted block">Local Hours:</span>
                  <strong className="text-foreground font-mono">
                    {formatUtcRangeInLocal(s.openUtc, s.closeUtc)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted block">UTC Hours:</span>
                  <strong className="text-foreground font-mono">
                    {String(s.openUtc).padStart(2, '0')}:00 -{' '}
                    {String(s.closeUtc).padStart(2, '0')}:00
                  </strong>
                </div>
                <div>
                  <span className="text-muted block">Timezone:</span>
                  <strong className="text-foreground font-mono">{s.timezone}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
