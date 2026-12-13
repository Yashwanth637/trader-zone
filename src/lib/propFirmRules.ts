import { Trade, TradingAccount, PropFirmName, PropAccountProgram, PropStage, PropFirmAccountData } from '../types/trade';
import { generateMonthlyCalendar, EconomicEvent } from './eventCalendarService';

export const PROP_FIRMS: PropFirmName[] = [
  'Funded Firm',
  'Funded Room',
  'Funding Pips'
];

export const PROP_FIRM_PROGRAMS: { id: PropAccountProgram; label: string; badge: string; summary: string }[] = [
  { id: '1-step', label: '1-Step Challenge', badge: '1 Phase', summary: '10% target · 3% Daily / 6% Fixed Max · 1% Risk' },
  { id: '2-step', label: '2-Step Challenge', badge: '2 Phases', summary: '8% / 5% targets · 5% Daily / 10% Fixed Max · 2% Risk' },
  { id: 'instant', label: 'Instant Funded', badge: 'No Eval', summary: '3% Daily / 5% Trailing DD · 5 Profitable Days (≥0.5%)' },
  { id: 'instant-daily', label: 'Instant Daily (3.0)', badge: 'Rapid Payout', summary: '3% Daily / 4% Trailing DD · No News ±3m · Close Before 22:00 UTC' }
];

export const LIVE_BROKERS = [
  'Delta Exchange India',
  'MetaTrader 5',
  'MetaTrader 4',
  'Exness',
  'Vantage',
  'XM Global',
  'Binance'
];

export interface AccountValuationTier {
  label: string;
  value: number;
}

export const PROP_FIRM_VALUATION_TIERS: AccountValuationTier[] = [
  { label: '$2.5k', value: 2500 },
  { label: '$5,000', value: 5000 },
  { label: '$10,000', value: 10000 },
  { label: '$25,000', value: 25000 },
  { label: '$50,000', value: 50000 },
  { label: '$100,000', value: 100000 }
];

export type DrawdownMode = 'static' | 'trailing';

export interface StageRuleDefinition {
  name: string;
  subtitle: string;
  profitTargetPercent: number | null; // null for funded / instant
  minTradingDays: number;
  dayCountMode: 'active' | 'profitable'; // active: |daily pnl| >= threshold; profitable: daily pnl >= +threshold
  minDailyPnlPercentForDayCount: number; // 0.25% (Funded Room) or 0.5% (Instant profitable day)
  maxDailyLossPercent: number;
  maxTotalLossPercent: number;
  dailyDrawdownMode: DrawdownMode;
  totalDrawdownMode: DrawdownMode;
  maxRiskPerTradePercent?: number;
  consistencyRulePercent?: number; // e.g., 80 for <80%, 20 or 30 for instant, 15 for Funded Room
  sub1MinTradesCapPercent?: number; // Optional (Funded Room)
  newsTradingAllowed: boolean;
  newsWindowMinutes?: number; // ±3 min
  overnightWeekendAllowed: boolean;
  dailyResetUtcHour?: number; // 22:00 UTC for Instant Daily
  lotClusterCheckMinutes?: number; // 3-minute same-symbol lot consistency
  leverage: string;
  tradingPeriod: string;
  profitSplitPercent?: number;
}

export const FUNDED_ROOM_RULES: Record<PropStage, StageRuleDefinition> = {
  stage1: {
    name: 'Stage 1 (Evaluation Phase 1)',
    subtitle: 'Achieve an 8% profit target with minimum 5 trading days without breaching drawdown.',
    profitTargetPercent: 8,
    minTradingDays: 5,
    dayCountMode: 'active',
    minDailyPnlPercentForDayCount: 0.25,
    maxDailyLossPercent: 5,
    maxTotalLossPercent: 10,
    dailyDrawdownMode: 'static',
    totalDrawdownMode: 'static',
    sub1MinTradesCapPercent: 10,
    newsTradingAllowed: true,
    overnightWeekendAllowed: true,
    leverage: 'Forex 1:100 · Commodities 1:30 · Crypto 1:2',
    tradingPeriod: 'Unlimited'
  },
  stage2: {
    name: 'Stage 2 (Evaluation Phase 2)',
    subtitle: 'Achieve a 5% profit target to prove consistency and receive your funded account.',
    profitTargetPercent: 5,
    minTradingDays: 5,
    dayCountMode: 'active',
    minDailyPnlPercentForDayCount: 0.25,
    maxDailyLossPercent: 5,
    maxTotalLossPercent: 10,
    dailyDrawdownMode: 'static',
    totalDrawdownMode: 'static',
    sub1MinTradesCapPercent: 10,
    newsTradingAllowed: true,
    overnightWeekendAllowed: true,
    leverage: 'Forex 1:100 · Commodities 1:30 · Crypto 1:2',
    tradingPeriod: 'Unlimited'
  },
  funded: {
    name: 'Funded Stage',
    subtitle: 'Trade live simulated capital with 3% daily loss limit, 6% total drawdown, and 15% consistency.',
    profitTargetPercent: null,
    minTradingDays: 7,
    dayCountMode: 'active',
    minDailyPnlPercentForDayCount: 0.25,
    maxDailyLossPercent: 3,
    maxTotalLossPercent: 6,
    dailyDrawdownMode: 'static',
    totalDrawdownMode: 'static',
    maxRiskPerTradePercent: 3,
    consistencyRulePercent: 15,
    sub1MinTradesCapPercent: 10,
    newsTradingAllowed: true,
    overnightWeekendAllowed: true,
    leverage: 'Forex 1:100 · Commodities 1:30 · Crypto 1:2',
    tradingPeriod: 'Unlimited'
  }
};

export function getFundedFirmStageRule(
  program: PropAccountProgram,
  stageKey: PropStage,
  flexRulesEnabled: boolean = false
): StageRuleDefinition {
  if (program === '1-step') {
    if (stageKey === 'funded') {
      return {
        name: 'Funded Stage (1-Step)',
        subtitle: 'FundedFirm 1-Step funded account with 3% daily loss, 6% fixed max loss, 1% max risk/trade, and <80% consistency.',
        profitTargetPercent: null,
        minTradingDays: 3,
        dayCountMode: 'active',
        minDailyPnlPercentForDayCount: 0.25,
        maxDailyLossPercent: 3,
        maxTotalLossPercent: 6,
        dailyDrawdownMode: 'static',
        totalDrawdownMode: 'static',
        maxRiskPerTradePercent: 1,
        consistencyRulePercent: 80,
        newsTradingAllowed: true,
        overnightWeekendAllowed: true,
        leverage: '1:100 FX/Metals/Indices · 1:50 Crypto',
        tradingPeriod: 'Unlimited',
        profitSplitPercent: 90
      };
    }
    return {
      name: 'Phase 1 (1-Step Challenge)',
      subtitle: 'Official FundedFirm 1-Step: 10% profit target, 3% daily / 6% fixed max loss, min 3 days, 1% risk cap.',
      profitTargetPercent: 10,
      minTradingDays: 3,
      dayCountMode: 'active',
      minDailyPnlPercentForDayCount: 0.25,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 6,
      dailyDrawdownMode: 'static',
      totalDrawdownMode: 'static',
      maxRiskPerTradePercent: 1,
      consistencyRulePercent: 80,
      newsTradingAllowed: true,
      overnightWeekendAllowed: true,
      leverage: '1:100 FX/Metals/Indices · 1:50 Crypto',
      tradingPeriod: 'Unlimited'
    };
  }

  if (program === '2-step') {
    if (stageKey === 'stage1') {
      return {
        name: 'Phase 1 (2-Step Challenge)',
        subtitle: 'Official FundedFirm 2-Step Phase 1: 8% target, 5% daily / 10% fixed max loss, 2% risk/trade, <80% consistency.',
        profitTargetPercent: 8,
        minTradingDays: 3,
        dayCountMode: 'active',
        minDailyPnlPercentForDayCount: 0.25,
        maxDailyLossPercent: 5,
        maxTotalLossPercent: 10,
        dailyDrawdownMode: 'static',
        totalDrawdownMode: 'static',
        maxRiskPerTradePercent: 2,
        consistencyRulePercent: 80,
        lotClusterCheckMinutes: 3,
        newsTradingAllowed: true,
        overnightWeekendAllowed: true,
        leverage: '1:100 FX/Metals/Indices · 1:50 Crypto',
        tradingPeriod: 'Unlimited'
      };
    }
    if (stageKey === 'stage2') {
      return {
        name: 'Phase 2 (2-Step Verification)',
        subtitle: 'Official FundedFirm 2-Step Phase 2: 5% target, 5% daily / 10% fixed max loss, 2% risk/trade, <80% consistency.',
        profitTargetPercent: 5,
        minTradingDays: 3,
        dayCountMode: 'active',
        minDailyPnlPercentForDayCount: 0.25,
        maxDailyLossPercent: 5,
        maxTotalLossPercent: 10,
        dailyDrawdownMode: 'static',
        totalDrawdownMode: 'static',
        maxRiskPerTradePercent: 2,
        consistencyRulePercent: 80,
        lotClusterCheckMinutes: 3,
        newsTradingAllowed: true,
        overnightWeekendAllowed: true,
        leverage: '1:100 FX/Metals/Indices · 1:50 Crypto',
        tradingPeriod: 'Unlimited'
      };
    }
    return {
      name: 'Funded Stage (2-Step)',
      subtitle: 'FundedFirm 2-Step live funded capital with 5% daily / 10% static drawdown and 2% risk per trade.',
      profitTargetPercent: null,
      minTradingDays: 3,
      dayCountMode: 'active',
      minDailyPnlPercentForDayCount: 0.25,
      maxDailyLossPercent: 5,
      maxTotalLossPercent: 10,
      dailyDrawdownMode: 'static',
      totalDrawdownMode: 'static',
      maxRiskPerTradePercent: 2,
      consistencyRulePercent: 80,
      lotClusterCheckMinutes: 3,
      newsTradingAllowed: true,
      overnightWeekendAllowed: true,
      leverage: '1:100 FX/Metals/Indices · 1:50 Crypto',
      tradingPeriod: 'Unlimited',
      profitSplitPercent: 90
    };
  }

  if (program === 'instant') {
    const consistencyCap = flexRulesEnabled ? 30 : 20;
    return {
      name: 'Instant Funded Account',
      subtitle: `Funded from Day 1: 3% trailing daily / 5% trailing max DD, 5 profitable days (≥0.5%), ${consistencyCap}% single-trade consistency.`,
      profitTargetPercent: null,
      minTradingDays: 5,
      dayCountMode: 'profitable',
      minDailyPnlPercentForDayCount: 0.5,
      maxDailyLossPercent: 3,
      maxTotalLossPercent: 5,
      dailyDrawdownMode: 'trailing',
      totalDrawdownMode: 'trailing',
      maxRiskPerTradePercent: 1,
      consistencyRulePercent: consistencyCap,
      lotClusterCheckMinutes: 3,
      newsTradingAllowed: true,
      overnightWeekendAllowed: true,
      leverage: '1:30 All Instruments',
      tradingPeriod: 'Unlimited',
      profitSplitPercent: 80
    };
  }

  // instant-daily (FundedFirm 3.0)
  return {
    name: 'Instant Daily Funded (3.0)',
    subtitle: 'Rapid payout funded: 3% trailing daily / 4% trailing max DD, 1% risk cap, NO news (±3m), NO overnight/weekend holds.',
    profitTargetPercent: null,
    minTradingDays: 0,
    dayCountMode: 'profitable',
    minDailyPnlPercentForDayCount: 0.5,
    maxDailyLossPercent: 3,
    maxTotalLossPercent: 4,
    dailyDrawdownMode: 'trailing',
    totalDrawdownMode: 'trailing',
    maxRiskPerTradePercent: 1,
    consistencyRulePercent: 30,
    newsTradingAllowed: false,
    newsWindowMinutes: 3,
    overnightWeekendAllowed: false,
    dailyResetUtcHour: 22,
    leverage: '1:20 All Instruments',
    tradingPeriod: 'Intraday (Close before 22:00 UTC)',
    profitSplitPercent: 70
  };
}

export function getRuleDefinition(account: TradingAccount, stageKey: PropStage): StageRuleDefinition {
  const firmName = account.propFirmData?.firmName || (account.broker as PropFirmName) || 'Funded Room';
  if (firmName === 'Funded Firm') {
    const program = account.propFirmData?.program || '2-step';
    return getFundedFirmStageRule(program, stageKey, Boolean(account.propFirmData?.flexRulesEnabled));
  }
  return FUNDED_ROOM_RULES[stageKey];
}

export function getActiveStagesForProgram(firmName: PropFirmName, program?: PropAccountProgram): PropStage[] {
  if (firmName !== 'Funded Firm' || !program || program === '2-step') {
    return ['stage1', 'stage2', 'funded'];
  }
  if (program === '1-step') {
    return ['stage1', 'funded'];
  }
  return ['funded'];
}

/**
 * Initialize default prop firm data for a newly created account
 */
export function initializePropFirmData(
  firmName: PropFirmName,
  initialBalance: number,
  program: PropAccountProgram = '2-step',
  flexRulesEnabled: boolean = false
): PropFirmAccountData {
  const isInstant = firmName === 'Funded Firm' && (program === 'instant' || program === 'instant-daily');
  const isOneStep = firmName === 'Funded Firm' && program === '1-step';
  const nowStr = new Date().toISOString();

  if (isInstant) {
    return {
      firmName,
      program,
      flexRulesEnabled,
      highWaterMarkEquity: initialBalance,
      currentStage: 'funded',
      accountTier: initialBalance,
      stages: {
        stage1: { status: 'PASSED', startingBalance: initialBalance, completedAt: nowStr },
        stage2: { status: 'PASSED', startingBalance: initialBalance, completedAt: nowStr },
        funded: { status: 'IN_PROGRESS', startedAt: nowStr, startingBalance: initialBalance }
      }
    };
  }

  return {
    firmName,
    program,
    flexRulesEnabled,
    highWaterMarkEquity: initialBalance,
    currentStage: 'stage1',
    accountTier: initialBalance,
    stages: {
      stage1: {
        status: 'IN_PROGRESS',
        startedAt: nowStr,
        startingBalance: initialBalance
      },
      stage2: {
        status: isOneStep ? 'PASSED' : 'LOCKED',
        startingBalance: initialBalance
      },
      funded: {
        status: 'LOCKED',
        startingBalance: initialBalance
      }
    }
  };
}

export interface RuleViolationDetail {
  rule: string;
  severity: 'breach' | 'warning';
  message: string;
  tradeId?: string;
}

export interface PropStageMetrics {
  stageKey: PropStage;
  firmName: PropFirmName;
  program: PropAccountProgram;
  rule: StageRuleDefinition;
  startingBalance: number;
  currentBalance: number;
  currentEquity: number;
  highWaterMarkEquity: number;
  realizedPnl: number;
  pnlPercent: number;

  // Profit Target
  targetAmount: number | null;
  targetDonePercent: number;
  targetRemaining: number;
  isTargetAchieved: boolean;

  // Trading Days / Profitable Days
  qualifyingDaysCount: number;
  minTradingDays: number;
  isTradingDaysAchieved: boolean;
  qualifyingDates: string[];

  // Daily Loss
  maxDailyLossAmount: number;
  todayLoss: number;
  dailyLossRemaining: number;
  dailyLossUsedPercent: number;
  isDailyLossBreached: boolean;
  dailyLossFloorEquity: number;

  // Total Drawdown
  maxTotalLossAmount: number;
  totalDrawdown: number;
  maxLossRemaining: number;
  maxLossUsedPercent: number;
  isMaxLossBreached: boolean;
  maxLossFloorEquity: number;

  // Sub 1-min Execution rule (Funded Room)
  sub1MinTradesCount: number;
  sub1MinTradesPercent: number;
  isSub1MinCompliant: boolean;

  // Consistency Rule (FundedFirm & Funded Room Funded)
  largestSingleTradeProfit: number;
  singleTradeConsistencyPercent: number;
  consistencyLimitPercent: number | null;
  isConsistencyCompliant: boolean;

  // Max Risk Per Trade & Cluster Compliance
  riskViolationsCount: number;
  isRiskCompliant: boolean;

  // Instant Daily News (±3m) & Overnight / Weekend Guards
  newsViolationsCount: number;
  isNewsCompliant: boolean;
  overnightViolationsCount: number;
  isOvernightCompliant: boolean;

  violations: RuleViolationDetail[];

  // Stage Completion
  isPassed: boolean;
  isFailed: boolean;
  stageTradesCount: number;
}

const monthCalendarCache = new Map<string, EconomicEvent[]>();

function getHighImpactEventsForDate(dateIso: string): { timestampMs: number; title: string; country: string }[] {
  const parts = dateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return [];
  const [y, m] = parts;
  const cacheKey = `${y}-${m}`;
  let events = monthCalendarCache.get(cacheKey);
  if (!events) {
    events = generateMonthlyCalendar(y, m - 1);
    monthCalendarCache.set(cacheKey, events);
  }
  const results: { timestampMs: number; title: string; country: string }[] = [];
  for (const ev of events) {
    if (ev.date !== dateIso || ev.impact !== 'High' || !ev.time || ev.time === 'All Day') continue;
    const match = ev.time.trim().match(/^(\d{1,2}):(\d{2})(am|pm)$/i);
    if (!match) continue;
    let hour = Number(match[1]);
    const minute = Number(match[2]);
    const meridiem = match[3].toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    // generateMonthlyCalendar stores event times in IST (+05:30)
    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    const ts = Date.parse(`${ev.date}T${hh}:${mm}:00+05:30`);
    if (!isNaN(ts)) {
      results.push({ timestampMs: ts, title: ev.title, country: ev.country });
    }
  }
  return results;
}

/**
 * Check if a trade overlaps a high-impact news ±windowMinutes window or crosses overnight 22:00 UTC / weekend
 */
export function evaluateTradeNewsAndHoldCompliance(
  openTimeIso: string,
  closeTimeIso: string | undefined,
  symbol: string,
  rule: StageRuleDefinition
): { newsViolation?: string; overnightViolation?: string } {
  const result: { newsViolation?: string; overnightViolation?: string } = {};
  const openMs = Date.parse(openTimeIso);
  if (isNaN(openMs)) return result;
  const closeMs = closeTimeIso ? Date.parse(closeTimeIso) : openMs;

  if (!rule.newsTradingAllowed) {
    const windowMs = (rule.newsWindowMinutes ?? 3) * 60 * 1000;
    const dateKey = new Date(openMs).toISOString().split('T')[0];
    const events = getHighImpactEventsForDate(dateKey);
    const upperSym = symbol.toUpperCase();
    for (const ev of events) {
      const affectsSymbol =
        ev.country === 'USD' ||
        upperSym.includes(ev.country) ||
        upperSym.includes('XAU') ||
        upperSym.includes('US30') ||
        upperSym.includes('NAS');
      if (!affectsSymbol) continue;
      const openNearNews = Math.abs(openMs - ev.timestampMs) <= windowMs;
      const closeNearNews = !isNaN(closeMs) && Math.abs(closeMs - ev.timestampMs) <= windowMs;
      const spansNews = !isNaN(closeMs) && openMs <= ev.timestampMs + windowMs && closeMs >= ev.timestampMs - windowMs;
      if (openNearNews || closeNearNews || spansNews) {
        result.newsViolation = `Executed during ±${rule.newsWindowMinutes ?? 3}m ${ev.country} ${ev.title} news window`;
        break;
      }
    }
  }

  if (!rule.overnightWeekendAllowed && !isNaN(closeMs)) {
    const resetHour = rule.dailyResetUtcHour ?? 22;
    const openDate = new Date(openMs);
    const closeDate = new Date(closeMs);
    const openUtcDay = openDate.toISOString().split('T')[0];
    const closeUtcDay = closeDate.toISOString().split('T')[0];

    const resetCutoffMs = Date.parse(`${openUtcDay}T${String(resetHour).padStart(2, '0')}:00:00Z`);
    const openAfterReset = openDate.getUTCHours() >= resetHour;
    const heldAcrossReset = !openAfterReset && closeMs > resetCutoffMs;
    const differentUtcDays = openUtcDay !== closeUtcDay && (heldAcrossReset || closeMs - openMs > 2 * 3600 * 1000);
    const touchesWeekend = [0, 6].includes(openDate.getUTCDay()) || [0, 6].includes(closeDate.getUTCDay());

    if (heldAcrossReset || differentUtcDays || touchesWeekend) {
      result.overnightViolation = touchesWeekend
        ? 'Weekend position holding is prohibited on Instant Daily'
        : `Overnight holding past ${resetHour}:00 UTC daily reset is prohibited on Instant Daily`;
    }
  }

  return result;
}

/**
 * Calculate live metrics and objectives tracking for a given stage
 */
export function calculatePropStageMetrics(
  account: TradingAccount,
  allAccountTrades: Trade[],
  stageKey: PropStage,
  liveAccountEquity?: number
): PropStageMetrics {
  const firmName = account.propFirmData?.firmName || (account.broker as PropFirmName) || 'Funded Room';
  const program: PropAccountProgram = account.propFirmData?.program || '2-step';
  const rule = getRuleDefinition(account, stageKey);
  const startingBalance = account.propFirmData?.stages?.[stageKey]?.startingBalance || account.initialBalance || 5000;

  // Filter closed trades for this stage
  const stageTrades = allAccountTrades
    .filter(t => {
      if (t.accountId !== account.id) return false;
      const defaultStage: PropStage = program === 'instant' || program === 'instant-daily' ? 'funded' : 'stage1';
      const tStage = t.propStage || defaultStage;
      return tStage === stageKey;
    })
    .sort((a, b) => new Date(a.closeTime || a.openTime).getTime() - new Date(b.closeTime || b.openTime).getTime());

  // Walk equity curve sequentially to compute accurate realized balance + trailing high water mark
  let runningBalance = startingBalance;
  let highWaterMarkEquity = Math.max(startingBalance, account.propFirmData?.highWaterMarkEquity || startingBalance);
  let maxTrailingTotalDrawdown = 0;

  const dailyPnLMap = new Map<string, number>();
  const dailyHighWaterMarkMap = new Map<string, number>();
  const dailyStartBalanceMap = new Map<string, number>();

  for (const t of stageTrades) {
    const net = t.netPnl || 0;
    const closeIso = t.closeTime || t.openTime;
    const dateStr = closeIso ? closeIso.split('T')[0] : new Date().toISOString().split('T')[0];

    if (!dailyStartBalanceMap.has(dateStr)) {
      dailyStartBalanceMap.set(dateStr, runningBalance);
      dailyHighWaterMarkMap.set(dateStr, runningBalance);
    }

    runningBalance += net;
    if (runningBalance > highWaterMarkEquity) {
      highWaterMarkEquity = runningBalance;
    }

    const dayPeak = Math.max(dailyHighWaterMarkMap.get(dateStr) || runningBalance, runningBalance);
    dailyHighWaterMarkMap.set(dateStr, dayPeak);

    const prevDayPnl = dailyPnLMap.get(dateStr) || 0;
    dailyPnLMap.set(dateStr, prevDayPnl + net);

    const trailingDd = Math.max(0, highWaterMarkEquity - runningBalance);
    if (trailingDd > maxTrailingTotalDrawdown) {
      maxTrailingTotalDrawdown = trailingDd;
    }
  }

  const realizedPnl = runningBalance - startingBalance;
  const currentBalance = runningBalance;
  const currentEquity = liveAccountEquity !== undefined ? liveAccountEquity : currentBalance;
  if (currentEquity > highWaterMarkEquity) {
    highWaterMarkEquity = currentEquity;
  }
  const pnlPercent = startingBalance > 0 ? (realizedPnl / startingBalance) * 100 : 0;

  // 1. Profit Target
  const targetAmount = rule.profitTargetPercent !== null
    ? (startingBalance * rule.profitTargetPercent) / 100
    : null;

  let targetDonePercent = 0;
  let targetRemaining = 0;
  let isTargetAchieved = true;

  if (targetAmount !== null) {
    targetDonePercent = Math.max(0, Math.min(100, (realizedPnl / targetAmount) * 100));
    targetRemaining = Math.max(0, targetAmount - realizedPnl);
    isTargetAchieved = realizedPnl >= targetAmount;
  }

  // 2. Minimum Trading / Profitable Days
  const qualifyingDates: string[] = [];
  dailyPnLMap.forEach((dayPnl, dateStr) => {
    const dayPercent = (dayPnl / startingBalance) * 100;
    const qualifies = rule.dayCountMode === 'profitable'
      ? dayPercent >= rule.minDailyPnlPercentForDayCount
      : Math.abs(dayPercent) >= rule.minDailyPnlPercentForDayCount;
    if (qualifies) {
      qualifyingDates.push(dateStr);
    }
  });

  const qualifyingDaysCount = qualifyingDates.length;
  const isTradingDaysAchieved = rule.minTradingDays <= 0 || qualifyingDaysCount >= rule.minTradingDays;

  // 3. Daily Loss Calculation (Static from Start-of-Day vs Trailing from Intraday High Equity)
  const todayDateStr = new Date().toISOString().split('T')[0];
  const todayStartBal = dailyStartBalanceMap.get(todayDateStr) ?? currentBalance;
  const todayPeak = Math.max(
    dailyHighWaterMarkMap.get(todayDateStr) ?? todayStartBal,
    liveAccountEquity !== undefined ? liveAccountEquity : currentBalance
  );
  const dailyReference = rule.dailyDrawdownMode === 'trailing' ? todayPeak : todayStartBal;
  const maxDailyLossAmount = (startingBalance * rule.maxDailyLossPercent) / 100;
  const dailyLossFloorEquity = dailyReference - maxDailyLossAmount;
  const todayDrawdown = Math.max(0, dailyReference - currentEquity);
  const dailyLossRemaining = Math.max(0, currentEquity - dailyLossFloorEquity);
  const dailyLossUsedPercent = maxDailyLossAmount > 0
    ? Math.min(100, (todayDrawdown / maxDailyLossAmount) * 100)
    : 0;
  const isDailyLossBreached = currentEquity < dailyLossFloorEquity;

  // 4. Maximum Total Loss (Static from initialBalance OR Trailing from Highest Equity)
  const totalReference = rule.totalDrawdownMode === 'trailing' ? highWaterMarkEquity : startingBalance;
  const maxTotalLossAmount = (startingBalance * rule.maxTotalLossPercent) / 100;
  const maxLossFloorEquity = totalReference - maxTotalLossAmount;
  const totalDrawdown = rule.totalDrawdownMode === 'trailing'
    ? Math.max(maxTrailingTotalDrawdown, Math.max(0, highWaterMarkEquity - currentEquity))
    : Math.max(0, startingBalance - currentEquity);
  const maxLossRemaining = Math.max(0, maxTotalLossAmount - Math.max(0, totalReference - currentEquity));
  const maxLossUsedPercent = maxTotalLossAmount > 0
    ? Math.min(100, (Math.max(0, totalReference - currentEquity) / maxTotalLossAmount) * 100)
    : 0;
  const isMaxLossBreached = currentEquity < maxLossFloorEquity || maxTrailingTotalDrawdown > maxTotalLossAmount;

  // 5. Sub-1-Minute Trades Rule (Funded Room)
  const sub1MinTradesCount = stageTrades.filter(t => {
    if (t.durationMinutes !== undefined) return t.durationMinutes < 1;
    if (t.openTime && t.closeTime) {
      const diffMs = new Date(t.closeTime).getTime() - new Date(t.openTime).getTime();
      return diffMs > 0 && diffMs < 60000;
    }
    return false;
  }).length;
  const sub1MinTradesPercent = stageTrades.length > 0
    ? parseFloat(((sub1MinTradesCount / stageTrades.length) * 100).toFixed(1))
    : 0;
  const isSub1MinCompliant = rule.sub1MinTradesCapPercent === undefined || sub1MinTradesPercent <= rule.sub1MinTradesCapPercent;

  // 6. Single-Trade Consistency Rule
  const winningProfits = stageTrades.filter(t => (t.netPnl || 0) > 0).map(t => t.netPnl || 0);
  const largestSingleTradeProfit = winningProfits.length > 0 ? Math.max(...winningProfits) : 0;
  const consistencyDenominator = realizedPnl > 0 ? realizedPnl : winningProfits.reduce((a, b) => a + b, 0);
  const singleTradeConsistencyPercent = consistencyDenominator > 0
    ? parseFloat(((largestSingleTradeProfit / consistencyDenominator) * 100).toFixed(1))
    : 0;
  const consistencyLimitPercent = rule.consistencyRulePercent ?? null;
  const isConsistencyCompliant =
    consistencyLimitPercent === null ||
    realizedPnl <= 0 ||
    stageTrades.length < 2 ||
    singleTradeConsistencyPercent <= consistencyLimitPercent;

  // 7. Max Risk Per Trade & Instant Daily News / Overnight Violation Scanner
  const violations: RuleViolationDetail[] = [];
  let riskViolationsCount = 0;
  let newsViolationsCount = 0;
  let overnightViolationsCount = 0;

  for (const t of stageTrades) {
    // Risk per trade check based on realized loss or planned risk relative to starting equity
    if (rule.maxRiskPerTradePercent !== undefined) {
      const maxRiskAmt = (startingBalance * rule.maxRiskPerTradePercent) / 100;
      const actualLoss = t.netPnl < 0 ? Math.abs(t.netPnl) : 0;
      let plannedSlRisk = 0;
      if (t.stopLoss && t.exitPrice && t.exitPrice !== t.entryPrice && t.netPnl !== 0) {
        const dollarPerPriceUnit = Math.abs(t.netPnl / (t.exitPrice - t.entryPrice));
        plannedSlRisk = Math.abs(t.entryPrice - t.stopLoss) * dollarPerPriceUnit;
      }
      const riskAmount = Math.max(actualLoss, plannedSlRisk);
      if (riskAmount > maxRiskAmt * 1.02) {
        riskViolationsCount++;
        violations.push({
          rule: `Max Risk (${rule.maxRiskPerTradePercent}%)`,
          severity: 'warning',
          tradeId: t.id,
          message: `${t.symbol} risked $${riskAmount.toFixed(2)} (exceeds ${rule.maxRiskPerTradePercent}% limit of $${maxRiskAmt.toFixed(2)})`
        });
      }
    }

    // Instant Daily news & hold rules
    if (!rule.newsTradingAllowed || !rule.overnightWeekendAllowed) {
      const check = evaluateTradeNewsAndHoldCompliance(t.openTime, t.closeTime, t.symbol, rule);
      if (check.newsViolation) {
        newsViolationsCount++;
        violations.push({
          rule: 'News Restriction (±3m)',
          severity: 'breach',
          tradeId: t.id,
          message: `${t.symbol}: ${check.newsViolation}`
        });
      }
      if (check.overnightViolation) {
        overnightViolationsCount++;
        violations.push({
          rule: 'Overnight / Weekend Hold',
          severity: 'breach',
          tradeId: t.id,
          message: `${t.symbol}: ${check.overnightViolation}`
        });
      }
    }
  }

  const isRiskCompliant = riskViolationsCount === 0;
  const isNewsCompliant = newsViolationsCount === 0;
  const isOvernightCompliant = overnightViolationsCount === 0;

  if (isDailyLossBreached) {
    violations.unshift({
      rule: 'Daily Loss Limit',
      severity: 'breach',
      message: `${rule.dailyDrawdownMode === 'trailing' ? 'Trailing ' : ''}Daily loss limit (${rule.maxDailyLossPercent}%) breached.`
    });
  }
  if (isMaxLossBreached) {
    violations.unshift({
      rule: 'Max Overall Loss',
      severity: 'breach',
      message: `${rule.totalDrawdownMode === 'trailing' ? 'Trailing ' : 'Static '}max overall loss (${rule.maxTotalLossPercent}%) breached.`
    });
  }
  if (!isConsistencyCompliant && consistencyLimitPercent !== null) {
    violations.push({
      rule: `Consistency (${consistencyLimitPercent}%)`,
      severity: 'warning',
      message: `Single largest win accounts for ${singleTradeConsistencyPercent}% of profit (limit: ${consistencyLimitPercent}%).`
    });
  }

  // Overall Stage Status
  const isFailed = isDailyLossBreached || isMaxLossBreached || !isNewsCompliant || !isOvernightCompliant;
  const isPassed =
    !isFailed &&
    isTargetAchieved &&
    isTradingDaysAchieved &&
    isSub1MinCompliant &&
    isConsistencyCompliant;

  return {
    stageKey,
    firmName,
    program,
    rule,
    startingBalance,
    currentBalance,
    currentEquity,
    highWaterMarkEquity,
    realizedPnl,
    pnlPercent,
    targetAmount,
    targetDonePercent,
    targetRemaining,
    isTargetAchieved,
    qualifyingDaysCount,
    minTradingDays: rule.minTradingDays,
    isTradingDaysAchieved,
    qualifyingDates,
    maxDailyLossAmount,
    todayLoss: todayDrawdown,
    dailyLossRemaining,
    dailyLossUsedPercent,
    isDailyLossBreached,
    dailyLossFloorEquity,
    maxTotalLossAmount,
    totalDrawdown,
    maxLossRemaining,
    maxLossUsedPercent,
    isMaxLossBreached,
    maxLossFloorEquity,
    sub1MinTradesCount,
    sub1MinTradesPercent,
    isSub1MinCompliant,
    largestSingleTradeProfit,
    singleTradeConsistencyPercent,
    consistencyLimitPercent,
    isConsistencyCompliant,
    riskViolationsCount,
    isRiskCompliant,
    newsViolationsCount,
    isNewsCompliant,
    overnightViolationsCount,
    isOvernightCompliant,
    violations,
    isPassed,
    isFailed,
    stageTradesCount: stageTrades.length
  };
}
