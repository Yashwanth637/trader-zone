import React, { useState, useMemo } from 'react';
import { TradingAccount, Trade, PropStage } from '../../types/trade';
import { calculatePropStageMetrics, PropStageMetrics, getActiveStagesForProgram, PROP_FIRM_PROGRAMS } from '../../lib/propFirmRules';
import { formatCurrency, sortTradesDescending } from '../../lib/calculations';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { AssetLogo, formatSymbolDisplay } from '../common/AssetLogo';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Lock,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Calendar,
  Layers,
  Sparkles,
  ArrowRight,
  Info,
  Clock,
  Zap,
  Target
} from 'lucide-react';

interface PropFirmAccountPortalProps {
  account: TradingAccount;
  trades: Trade[];
  onAdvanceStage: (accountId: string) => void;
  onBack: () => void;
  isActive: boolean;
  onSetActive: () => void;
}

export const PropFirmAccountPortal: React.FC<PropFirmAccountPortalProps> = ({
  account,
  trades,
  onAdvanceStage,
  onBack,
  isActive,
  onSetActive
}) => {
  const activeStage: PropStage = account.propFirmData?.currentStage || 'stage1';
  const firmName = account.propFirmData?.firmName || (account.broker as any) || 'Funded Room';
  const program = account.propFirmData?.program || '2-step';
  const visibleStages = useMemo(() => getActiveStagesForProgram(firmName, program), [firmName, program]);
  const [selectedStage, setSelectedStage] = useState<PropStage>(activeStage);
  const [manualCompleteModalOpen, setManualCompleteModalOpen] = useState(false);
  const [minLotWindow, setMinLotWindow] = useState('0.5');

  // Synchronize with active stage if changed
  React.useEffect(() => {
    setSelectedStage(activeStage);
  }, [activeStage]);

  // Calculate metrics for active and selected stage
  const activeStageMetrics: PropStageMetrics = useMemo(() => {
    return calculatePropStageMetrics(account, trades, activeStage);
  }, [account, trades, activeStage]);

  const selectedStageMetrics: PropStageMetrics = useMemo(() => {
    return calculatePropStageMetrics(account, trades, selectedStage);
  }, [account, trades, selectedStage]);

  const defaultStageForTrades: PropStage = program === 'instant' || program === 'instant-daily' ? 'funded' : 'stage1';

  // Determine locked state for each tab
  const getTabStatus = (stage: PropStage): 'LOCKED' | 'ACTIVE' | 'PASSED' => {
    if (stage === 'stage1') {
      return activeStage === 'stage1' ? 'ACTIVE' : 'PASSED';
    }
    if (stage === 'stage2') {
      if (activeStage === 'stage1') return 'LOCKED';
      return activeStage === 'stage2' ? 'ACTIVE' : 'PASSED';
    }
    // funded
    if (activeStage === 'stage1' || activeStage === 'stage2') return 'LOCKED';
    return 'ACTIVE';
  };

  const isSelectedStageLocked = getTabStatus(selectedStage) === 'LOCKED';

  // Trades filtered for selected stage
  const stageTrades = useMemo(() => {
    const raw = trades.filter(t => {
      if (t.accountId !== account.id) return false;
      const tStage = t.propStage || defaultStageForTrades;
      return tStage === selectedStage;
    });
    return sortTradesDescending(raw);
  }, [trades, account.id, selectedStage, defaultStageForTrades]);

  // SVG Circular Ring Helper (Exact Image 3 style)
  const renderCircleProgress = (
    percent: number,
    centerTextLine1: string,
    centerTextLine2?: string,
    color: string = '#10b981',
    centerTextColor?: string
  ) => {
    const radius = 26;
    const strokeWidth = 3.5;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

    return (
      <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
        <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-border dark:text-white/[0.08]"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span
            className={`text-[11px] font-black leading-tight font-mono ${
              centerTextColor || 'text-foreground'
            }`}
          >
            {centerTextLine1}
          </span>
          {centerTextLine2 && (
            <span className="text-[9px] font-semibold text-muted leading-tight">
              {centerTextLine2}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 select-none">
      {/* Top Navigation & Account Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted hover:text-foreground transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Broker Hub</span>
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
              <Award className="w-6 h-6 text-primary" />
              <span>{account.name}</span>
            </h1>
            {isActive ? (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-primary text-white font-bold flex items-center gap-1 shadow-sm">
                <CheckCircle2 className="w-3 h-3" /> ACTIVE ACCOUNT
              </span>
            ) : (
              <Button size="sm" variant="outline" onClick={onSetActive}>
                Set as Active
              </Button>
            )}
          </div>
          <div className="text-xs text-muted flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground">{firmName}</span>
            <span>•</span>
            <span>
              {firmName === 'Funded Firm'
                ? (PROP_FIRM_PROGRAMS.find(p => p.id === program)?.label || '2-Step Evaluation Program')
                : '2-Step Evaluation Program'}
            </span>
            <span>•</span>
            <span>Base Valuation: <strong className="text-foreground font-mono">{formatCurrency(account.initialBalance)}</strong></span>
            <span>•</span>
            <span>Currency: <strong className="text-foreground">{account.currency || 'USD'}</strong></span>
          </div>
        </div>

        {/* Current Active Stage Badge & Mark Complete Action (Requirement 5) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {activeStage !== 'funded' && (
            <Button
              size="sm"
              variant="outline"
              className="border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 font-bold"
              icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              onClick={() => setManualCompleteModalOpen(true)}
            >
              Mark {activeStage === 'stage1' ? 'Phase 1' : 'Phase 2'} as Completed
            </Button>
          )}

          <div className="p-2.5 sm:p-3 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] flex items-center gap-3 shadow-sm">
            <div className="w-8 h-8 rounded-xl ff-chip-green flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-muted">Current Active Phase</div>
              <div className="text-xs font-black text-foreground uppercase tracking-wide">
                {activeStage === 'stage1' ? 'Phase 1' : activeStage === 'stage2' ? 'Phase 2' : 'Funded Stage'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Stage Tab Navigation Bar */}
      <div className={`grid grid-cols-1 ${visibleStages.length === 1 ? 'sm:grid-cols-1' : visibleStages.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-3 p-1.5 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] shadow-sm`}>
        {/* Tab 1: Phase 1 */}
        {visibleStages.includes('stage1') && (
        <button
          type="button"
          onClick={() => setSelectedStage('stage1')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
            selectedStage === 'stage1'
              ? 'bg-surface border-primary/50 text-foreground shadow-sm'
              : 'border-transparent text-muted hover:text-foreground hover:bg-white/[0.03]'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider">Phase 1</span>
            {getTabStatus('stage1') === 'PASSED' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                PASSED
              </span>
            )}
            {getTabStatus('stage1') === 'ACTIVE' && (
              <span className="text-[10px] font-bold px-2 py-0.5 ff-chip-green">
                ACTIVE
              </span>
            )}
          </div>
          {getTabStatus('stage1') === 'PASSED' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <Target className="w-5 h-5 text-primary shrink-0" />
          )}
        </button>
        )}

        {/* Tab 2: Phase 2 */}
        {visibleStages.includes('stage2') && (
        <button
          type="button"
          onClick={() => setSelectedStage('stage2')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
            selectedStage === 'stage2'
              ? 'bg-surface border-primary/50 text-foreground shadow-sm'
              : 'border-transparent text-muted hover:text-foreground hover:bg-white/[0.03]'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider">Phase 2</span>
            {getTabStatus('stage2') === 'PASSED' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                PASSED
              </span>
            )}
            {getTabStatus('stage2') === 'ACTIVE' && (
              <span className="text-[10px] font-bold px-2 py-0.5 ff-chip-green">
                ACTIVE
              </span>
            )}
            {getTabStatus('stage2') === 'LOCKED' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted/15 text-muted border border-border">
                LOCKED
              </span>
            )}
          </div>
          {getTabStatus('stage2') === 'PASSED' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : getTabStatus('stage2') === 'ACTIVE' ? (
            <Target className="w-5 h-5 text-primary shrink-0" />
          ) : (
            <Lock className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>
        )}

        {/* Tab 3: Funded Stage */}
        <button
          type="button"
          onClick={() => setSelectedStage('funded')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
            selectedStage === 'funded'
              ? 'bg-surface border-emerald-500/50 text-foreground shadow-sm'
              : 'border-transparent text-muted hover:text-foreground hover:bg-white/[0.03]'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider">
              {program === 'instant' || program === 'instant-daily' ? 'Live Funded Account' : 'Funded Stage'}
            </span>
            {getTabStatus('funded') === 'ACTIVE' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                FUNDED
              </span>
            )}
            {getTabStatus('funded') === 'LOCKED' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-muted/15 text-muted border border-border">
                LOCKED
              </span>
            )}
          </div>
          {getTabStatus('funded') === 'ACTIVE' ? (
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <Lock className="w-4 h-4 text-muted shrink-0" />
          )}
        </button>
      </div>

      {/* =========================================================================
          VIEW A: LOCKED STAGE GATE SCREEN (Requirement 4)
         ========================================================================= */}
      {isSelectedStageLocked ? (
        <div className="p-8 sm:p-12 rounded-3xl bg-surface-card border border-border dark:border-white/[0.08] text-center space-y-6 shadow-md animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
            <Lock className="w-8 h-8" />
          </div>

          <div className="max-w-lg mx-auto space-y-2">
            <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              {activeStage === 'stage1' ? 'Stage 1 is not completed yet' : 'Stage 2 is not completed yet'}
            </h2>
            <p className="text-xs text-muted leading-relaxed">
              Until and unless your current evaluation phase ({activeStage === 'stage1' ? 'Stage 1' : 'Stage 2'}) is fully passed, the next stage remains locked. Review your remaining requirements below:
            </p>
          </div>

          {/* Incomplete Requirements Checklist Card */}
          <div className="max-w-xl mx-auto rounded-2xl bg-surface-card border border-border p-5 text-left space-y-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-muted pb-2 border-b border-border flex items-center justify-between">
              <span>{activeStage === 'stage1' ? 'Stage 1 Objectives Status' : 'Stage 2 Objectives Status'}</span>
              <span className="text-primary font-mono">{activeStageMetrics.rule.name}</span>
            </div>

            {/* Checklist item 1: Profit Target */}
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground flex items-center gap-1.5">
                  <span>Profit Target:</span>
                  <span className="font-mono text-primary">{activeStageMetrics.rule.profitTargetPercent}% ({formatCurrency(activeStageMetrics.targetAmount || 0)})</span>
                </div>
                <div className="text-[11px] text-muted">
                  Achieved: {formatCurrency(activeStageMetrics.realizedPnl)} ({activeStageMetrics.targetDonePercent.toFixed(1)}%) ·{' '}
                  <strong className={activeStageMetrics.isTargetAchieved ? 'text-emerald-400' : 'text-amber-400'}>
                    {activeStageMetrics.isTargetAchieved ? 'Target Reached' : `${formatCurrency(activeStageMetrics.targetRemaining)} to go`}
                  </strong>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                activeStageMetrics.isTargetAchieved
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-muted/15 text-muted border border-border'
              }`}>
                {activeStageMetrics.isTargetAchieved ? 'Complete' : 'In progress'}
              </span>
            </div>

            {/* Checklist item 2: Minimum Trading Days */}
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground flex items-center gap-1.5">
                  <span>Minimum Trading Days:</span>
                  <span className="font-mono">{activeStageMetrics.minTradingDays} Days</span>
                </div>
                <div className="text-[11px] text-muted">
                  Completed: {activeStageMetrics.qualifyingDaysCount} / {activeStageMetrics.minTradingDays} days (moves $\ge$ 0.25%) ·{' '}
                  <strong className={activeStageMetrics.isTradingDaysAchieved ? 'text-emerald-400' : 'text-amber-400'}>
                    {activeStageMetrics.isTradingDaysAchieved ? 'Satisfied' : `${activeStageMetrics.minTradingDays - activeStageMetrics.qualifyingDaysCount} day(s) remaining`}
                  </strong>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                activeStageMetrics.isTradingDaysAchieved
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'bg-muted/15 text-muted border border-border'
              }`}>
                {activeStageMetrics.isTradingDaysAchieved ? 'Complete' : 'In progress'}
              </span>
            </div>

            {/* Checklist item 3: Maximum Total Drawdown */}
            <div className="flex items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground flex items-center gap-1.5">
                  <span>Max Total Loss:</span>
                  <span className="font-mono">{activeStageMetrics.rule.maxTotalLossPercent}% ({formatCurrency(activeStageMetrics.maxTotalLossAmount)})</span>
                </div>
                <div className="text-[11px] text-muted">
                  Current Drawdown: {formatCurrency(activeStageMetrics.totalDrawdown)} · Buffer: {formatCurrency(activeStageMetrics.maxLossRemaining)}
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                activeStageMetrics.isMaxLossBreached
                  ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                  : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              }`}>
                {activeStageMetrics.isMaxLossBreached ? 'Breached' : 'On track'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => setSelectedStage(activeStage)}
              className="font-bold"
            >
              Return to Current {activeStage === 'stage1' ? 'Phase 1' : 'Phase 2'}
            </Button>
            <Button
              variant="primary"
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => setManualCompleteModalOpen(true)}
            >
              Mark {activeStage === 'stage1' ? 'Phase 1' : 'Phase 2'} as Completed
            </Button>
          </div>
        </div>
      ) : (
        /* =========================================================================
            VIEW B: UNLOCKED STAGE DASHBOARD & TRADE EXECUTION AUDIT (Requirement 2 & 4)
           ========================================================================= */
        <div className="space-y-6">
          {/* Advancement Banner: If Current Stage is 100% Passed */}
          {selectedStage === activeStage && selectedStageMetrics.isPassed && (
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-emerald-500/10 to-primary/15 border border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg animate-in fade-in duration-300">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-foreground">
                    🎉 Congratulations! You have passed {selectedStageMetrics.rule.name}!
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    All profit target and minimum trading day objectives have been satisfied with zero breaches.
                  </p>
                </div>
              </div>

              {activeStage !== 'funded' && (
                <Button
                  variant="primary"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-lg shadow-emerald-600/25 shrink-0"
                  icon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => onAdvanceStage(account.id)}
                >
                  Advance to {activeStage === 'stage1' ? 'Stage 2 (Phase 2)' : 'Funded Stage'}
                </Button>
              )}
            </div>
          )}

          {/* Past Stage Notice if inspecting historical stage */}
          {selectedStage !== activeStage && (
            <div className="p-3.5 rounded-xl bg-surface border border-border flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Viewing historical completed audit for <strong className="text-foreground">{selectedStageMetrics.rule.name}</strong>.
                </span>
              </div>
              <Button size="sm" variant="outline" onClick={() => setSelectedStage(activeStage)}>
                Switch to Current Stage ({activeStage.toUpperCase()})
              </Button>
            </div>
          )}

          {/* 5 Circular Objectives Tracker Cards (2 Rows: 3 in Row 1, 2 in Row 2) */}
          <div className="space-y-3.5">
            {/* Row 1: 3 Cards (Profit target, Trading days, Max loss) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Card 1: Profit Target */}
              <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                {renderCircleProgress(
                  selectedStage === 'funded'
                    ? 100
                    : selectedStageMetrics.realizedPnl < 0
                    ? Math.min(100, Math.round((Math.abs(selectedStageMetrics.realizedPnl) / (selectedStageMetrics.targetAmount || 1)) * 100))
                    : selectedStageMetrics.targetDonePercent,
                  selectedStage === 'funded'
                    ? selectedStageMetrics.realizedPnl >= 0 ? `+${formatCurrency(selectedStageMetrics.realizedPnl)}` : `-${formatCurrency(Math.abs(selectedStageMetrics.realizedPnl))}`
                    : selectedStageMetrics.realizedPnl < 0
                    ? `-${Math.round((Math.abs(selectedStageMetrics.realizedPnl) / (selectedStageMetrics.targetAmount || 1)) * 100)}%`
                    : `${Math.round(selectedStageMetrics.targetDonePercent)}%`,
                  selectedStage === 'funded' ? 'net pnl' : selectedStageMetrics.realizedPnl < 0 ? 'drawdown' : 'done',
                  selectedStage === 'funded'
                    ? selectedStageMetrics.realizedPnl >= 0 ? '#10b981' : '#f43f5e'
                    : selectedStageMetrics.realizedPnl < 0
                    ? '#f43f5e'
                    : '#10b981',
                  selectedStageMetrics.realizedPnl < 0
                    ? 'text-rose-400'
                    : (selectedStageMetrics.realizedPnl > 0 || selectedStage === 'funded')
                    ? 'text-emerald-400'
                    : 'text-foreground'
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-muted">Profit target</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedStage === 'funded' || selectedStageMetrics.isTargetAchieved
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : selectedStageMetrics.realizedPnl < 0
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : 'bg-muted/15 text-muted border border-border'
                      }`}
                    >
                      {selectedStage === 'funded' ? 'Active' : selectedStageMetrics.isTargetAchieved ? 'Complete' : selectedStageMetrics.realizedPnl < 0 ? 'Drawdown' : 'In progress'}
                    </span>
                  </div>
                  <div className="text-sm font-black text-foreground truncate font-mono">
                    {selectedStage === 'funded' ? (
                      selectedStageMetrics.realizedPnl >= 0 ? (
                        <span className="text-emerald-400">+{formatCurrency(selectedStageMetrics.realizedPnl)} net</span>
                      ) : (
                        <span className="text-rose-400">-{formatCurrency(Math.abs(selectedStageMetrics.realizedPnl))} net</span>
                      )
                    ) : selectedStageMetrics.targetRemaining <= 0 ? (
                      <span className="text-emerald-400">Goal Reached!</span>
                    ) : (
                      <span>{formatCurrency(selectedStageMetrics.targetRemaining)} to go</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted truncate">
                    {selectedStage === 'funded' ? (
                      'Profit split / payouts'
                    ) : (
                      <>
                        {selectedStageMetrics.realizedPnl >= 0 ? (
                          <span className="text-emerald-400 font-bold font-mono">+{formatCurrency(selectedStageMetrics.realizedPnl)}</span>
                        ) : (
                          <span className="text-rose-400 font-bold font-mono">-{formatCurrency(Math.abs(selectedStageMetrics.realizedPnl))}</span>
                        )}{' '}
                        of {formatCurrency(selectedStageMetrics.targetAmount || 0)} ({selectedStageMetrics.rule.profitTargetPercent}%)
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 2: Trading / Profitable Days */}
              <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                {renderCircleProgress(
                  selectedStageMetrics.minTradingDays > 0
                    ? (selectedStageMetrics.qualifyingDaysCount / selectedStageMetrics.minTradingDays) * 100
                    : 100,
                  selectedStageMetrics.minTradingDays > 0
                    ? `${selectedStageMetrics.qualifyingDaysCount}/${selectedStageMetrics.minTradingDays}`
                    : `${selectedStageMetrics.qualifyingDaysCount}`,
                  'days',
                  '#10b981',
                  selectedStageMetrics.isTradingDaysAchieved ? 'text-emerald-400' : 'text-foreground'
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-muted">
                      {selectedStageMetrics.rule.dayCountMode === 'profitable' ? 'Profitable days' : 'Trading days'}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedStageMetrics.isTradingDaysAchieved
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                          : 'bg-muted/15 text-muted border border-border'
                      }`}
                    >
                      {selectedStageMetrics.isTradingDaysAchieved ? 'Complete' : 'In progress'}
                    </span>
                  </div>
                  <div className="text-sm font-black text-foreground truncate font-mono">
                    {selectedStageMetrics.minTradingDays === 0 ? (
                      <span className="text-emerald-400">No Minimum</span>
                    ) : selectedStageMetrics.isTradingDaysAchieved ? (
                      <span className="text-emerald-400">Complete</span>
                    ) : (
                      <span>{selectedStageMetrics.minTradingDays - selectedStageMetrics.qualifyingDaysCount} Days Left</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted truncate">
                    {selectedStageMetrics.minTradingDays > 0
                      ? `Min ${selectedStageMetrics.minTradingDays}d (${selectedStageMetrics.rule.dayCountMode === 'profitable' ? '≥ +' : '≥ '}${selectedStageMetrics.rule.minDailyPnlPercentForDayCount}%)`
                      : 'Rapid payout criteria active'}
                  </div>
                </div>
              </div>

              {/* Card 3: Max Loss */}
              <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                {renderCircleProgress(
                  selectedStageMetrics.maxLossUsedPercent,
                  `${Math.round(selectedStageMetrics.maxLossUsedPercent)}%`,
                  selectedStageMetrics.rule.totalDrawdownMode === 'trailing' ? 'trailing' : 'used',
                  selectedStageMetrics.maxLossUsedPercent > 0 ? '#f43f5e' : '#10b981',
                  selectedStageMetrics.maxLossUsedPercent > 0 ? 'text-rose-400' : 'text-foreground'
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-muted">
                      Max loss ({selectedStageMetrics.rule.totalDrawdownMode === 'trailing' ? 'Trailing' : 'Fixed'})
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedStageMetrics.isMaxLossBreached
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : selectedStageMetrics.maxLossUsedPercent > 0
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {selectedStageMetrics.isMaxLossBreached
                        ? 'Breached'
                        : selectedStageMetrics.maxLossUsedPercent > 0
                        ? `-${formatCurrency(selectedStageMetrics.totalDrawdown)}`
                        : '0% Loss'}
                    </span>
                  </div>
                  <div className="text-sm font-black text-foreground truncate font-mono">
                    {formatCurrency(selectedStageMetrics.maxLossRemaining)} left
                  </div>
                  <div className="text-[11px] text-muted truncate">
                    Floor {formatCurrency(selectedStageMetrics.maxLossFloorEquity)} · Max {selectedStageMetrics.rule.maxTotalLossPercent}%
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2: 2 Cards (Daily loss, Sub-1-min trades) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Card 4: Daily Loss */}
              <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                {renderCircleProgress(
                  selectedStageMetrics.dailyLossUsedPercent,
                  `${Math.round(selectedStageMetrics.dailyLossUsedPercent)}%`,
                  'used',
                  selectedStageMetrics.dailyLossUsedPercent > 0 ? '#f43f5e' : '#10b981',
                  selectedStageMetrics.dailyLossUsedPercent > 0 ? 'text-rose-400' : 'text-foreground'
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-muted">Daily loss</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        selectedStageMetrics.isDailyLossBreached
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : selectedStageMetrics.dailyLossUsedPercent > 0
                          ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {selectedStageMetrics.isDailyLossBreached
                        ? 'Breached'
                        : selectedStageMetrics.dailyLossUsedPercent > 0
                        ? `-${formatCurrency(selectedStageMetrics.todayLoss)}`
                        : '0% Loss'}
                    </span>
                  </div>
                  <div className="text-sm font-black text-foreground truncate font-mono">
                    {formatCurrency(selectedStageMetrics.dailyLossRemaining)} left today
                  </div>
                  <div className="text-[11px] text-muted truncate">
                    of {formatCurrency(selectedStageMetrics.maxDailyLossAmount)} max
                    {selectedStageMetrics.todayLoss > 0 ? (
                      <>
                        {' · '}
                        <span className="text-rose-400 font-bold font-mono">
                          -{formatCurrency(selectedStageMetrics.todayLoss)} loss
                        </span>
                      </>
                    ) : (
                      <>
                        {' · '}
                        <span className="text-emerald-400 font-bold font-mono">
                          0 loss today
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 5: FundedFirm Consistency Cap OR Funded Room Sub-1-min Rule */}
              {selectedStageMetrics.firmName === 'Funded Firm' ? (
                <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                  {renderCircleProgress(
                    selectedStageMetrics.consistencyLimitPercent
                      ? (selectedStageMetrics.singleTradeConsistencyPercent / selectedStageMetrics.consistencyLimitPercent) * 100
                      : 0,
                    `${selectedStageMetrics.singleTradeConsistencyPercent}%`,
                    `cap ${selectedStageMetrics.consistencyLimitPercent ?? 80}%`,
                    selectedStageMetrics.isConsistencyCompliant ? '#10b981' : '#f43f5e',
                    selectedStageMetrics.isConsistencyCompliant ? 'text-emerald-400' : 'text-rose-400'
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-muted">Consistency Rule</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          selectedStageMetrics.isConsistencyCompliant
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {selectedStageMetrics.isConsistencyCompliant ? 'Compliant' : 'Over limit'}
                      </span>
                    </div>
                    <div className="text-sm font-black text-foreground truncate font-mono">
                      Max Trade {formatCurrency(selectedStageMetrics.largestSingleTradeProfit)}
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      {selectedStageMetrics.singleTradeConsistencyPercent}% share · max {selectedStageMetrics.consistencyLimitPercent ?? 80}%
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-surface-card border border-border dark:border-white/[0.08] hover:border-white/[0.18] transition-all flex items-center gap-3.5 shadow-sm">
                  {renderCircleProgress(
                    (selectedStageMetrics.sub1MinTradesPercent / 10) * 100,
                    `${selectedStageMetrics.sub1MinTradesPercent}%`,
                    'of 10%',
                    selectedStageMetrics.isSub1MinCompliant ? '#10b981' : '#f43f5e',
                    selectedStageMetrics.isSub1MinCompliant ? 'text-emerald-400' : 'text-rose-400'
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-muted">Sub-1-min trades</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          selectedStageMetrics.isSub1MinCompliant
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {selectedStageMetrics.isSub1MinCompliant ? 'Compliant' : 'Over limit'}
                      </span>
                    </div>
                    <div className="text-sm font-black text-foreground truncate font-mono">
                      {selectedStageMetrics.isSub1MinCompliant ? 'Within cap' : 'Over limit'}
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      {selectedStageMetrics.sub1MinTradesPercent}% of trades · max 10%
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Rule Violation / Guard Alerts */}
          {selectedStageMetrics.violations.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
              <div className="flex items-center gap-2 text-xs font-black text-rose-400 uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Rule Compliance Alerts ({selectedStageMetrics.violations.length})</span>
              </div>
              <ul className="space-y-1 text-xs text-rose-200/90">
                {selectedStageMetrics.violations.slice(0, 6).map((v, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${v.severity === 'breach' ? 'bg-rose-500/30 text-rose-200' : 'bg-amber-500/30 text-amber-200'}`}>
                      {v.rule}
                    </span>
                    <span>{v.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Rules & Limitations Table (Exact Image 2 & Image 4/5) */}
          <div className="premium-card p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h3 className="text-base font-bold text-foreground tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <span>Trading Objectives & Rule Specifications</span>
              </h3>
              <span className="text-xs font-mono font-bold text-muted">
                {account.broker} · {selectedStageMetrics.rule.name}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-muted uppercase tracking-wider font-semibold">
                    <th className="pb-2.5">Rule / Parameter</th>
                    <th className="pb-2.5">Objective Value</th>
                    <th className="pb-2.5">Live Account Standing</th>
                    <th className="pb-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Virtual Balance</td>
                    <td className="py-2.5 font-mono">{formatCurrency(account.initialBalance)}</td>
                    <td className="py-2.5 font-mono font-bold text-foreground">{formatCurrency(selectedStageMetrics.currentBalance)}</td>
                    <td className="py-2.5 text-right text-emerald-400 font-bold">Active</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Profit Target</td>
                    <td className="py-2.5 font-mono">
                      {selectedStageMetrics.rule.profitTargetPercent ? `${selectedStageMetrics.rule.profitTargetPercent}% (${formatCurrency(selectedStageMetrics.targetAmount || 0)})` : '— (No Target)'}
                    </td>
                    <td className="py-2.5 font-mono">
                      {formatCurrency(selectedStageMetrics.realizedPnl)} ({selectedStageMetrics.pnlPercent.toFixed(2)}%)
                    </td>
                    <td className="py-2.5 text-right font-bold">
                      <span className={selectedStageMetrics.isTargetAchieved ? 'text-emerald-400' : 'text-amber-400'}>
                        {selectedStageMetrics.isTargetAchieved ? 'Goal Passed' : `${formatCurrency(selectedStageMetrics.targetRemaining)} to go`}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Max Daily Loss</td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.rule.maxDailyLossPercent}% ({formatCurrency(selectedStageMetrics.maxDailyLossAmount)})</td>
                    <td className="py-2.5 font-mono">{formatCurrency(selectedStageMetrics.todayLoss)} today</td>
                    <td className="py-2.5 text-right font-bold">
                      <span className={selectedStageMetrics.isDailyLossBreached ? 'text-rose-400' : 'text-emerald-400'}>
                        {selectedStageMetrics.isDailyLossBreached ? 'Breached' : 'Compliant'}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Max Total Loss (Drawdown)</td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.rule.maxTotalLossPercent}% ({formatCurrency(selectedStageMetrics.maxTotalLossAmount)})</td>
                    <td className="py-2.5 font-mono">{formatCurrency(selectedStageMetrics.totalDrawdown)} used</td>
                    <td className="py-2.5 text-right font-bold">
                      <span className={selectedStageMetrics.isMaxLossBreached ? 'text-rose-400' : 'text-emerald-400'}>
                        {selectedStageMetrics.isMaxLossBreached ? 'Breached' : `${formatCurrency(selectedStageMetrics.maxLossRemaining)} buffer`}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">
                      {selectedStageMetrics.rule.dayCountMode === 'profitable' ? 'Min Profitable Days' : 'Min Trading Days'}
                    </td>
                    <td className="py-2.5 font-mono">
                      {selectedStageMetrics.rule.minTradingDays > 0
                        ? `${selectedStageMetrics.rule.minTradingDays} Days (${selectedStageMetrics.rule.dayCountMode === 'profitable' ? '≥ +' : '≥ '}${selectedStageMetrics.rule.minDailyPnlPercentForDayCount}% daily)`
                        : '0 Days (Rapid Payout)'}
                    </td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.qualifyingDaysCount} Days completed</td>
                    <td className="py-2.5 text-right font-bold">
                      <span className={selectedStageMetrics.isTradingDaysAchieved ? 'text-emerald-400' : 'text-amber-400'}>
                        {selectedStageMetrics.isTradingDaysAchieved ? 'Completed' : `${selectedStageMetrics.minTradingDays - selectedStageMetrics.qualifyingDaysCount} remaining`}
                      </span>
                    </td>
                  </tr>
                  {selectedStageMetrics.rule.consistencyRulePercent !== undefined && (
                    <tr>
                      <td className="py-2.5 font-bold text-foreground">Consistency Rule</td>
                      <td className="py-2.5 font-mono">≤ {selectedStageMetrics.rule.consistencyRulePercent}% single-trade share</td>
                      <td className="py-2.5 font-mono">{selectedStageMetrics.singleTradeConsistencyPercent}% max share</td>
                      <td className={`py-2.5 text-right font-bold ${selectedStageMetrics.isConsistencyCompliant ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {selectedStageMetrics.isConsistencyCompliant ? 'Compliant' : 'Over Limit'}
                      </td>
                    </tr>
                  )}
                  {selectedStageMetrics.rule.maxRiskPerTradePercent !== undefined && (
                    <tr>
                      <td className="py-2.5 font-bold text-foreground">Max Risk Per Trade</td>
                      <td className="py-2.5 font-mono">{selectedStageMetrics.rule.maxRiskPerTradePercent}% per trade</td>
                      <td className="py-2.5 font-mono">{selectedStageMetrics.riskViolationsCount} violation(s)</td>
                      <td className={`py-2.5 text-right font-bold ${selectedStageMetrics.isRiskCompliant ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {selectedStageMetrics.isRiskCompliant ? 'Compliant' : 'Warning'}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">News Trading</td>
                    <td className="py-2.5 font-mono">
                      {selectedStageMetrics.rule.newsTradingAllowed ? 'Allowed' : `Restricted (±${selectedStageMetrics.rule.newsWindowMinutes || 3}m window)`}
                    </td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.newsViolationsCount} violation(s)</td>
                    <td className={`py-2.5 text-right font-bold ${selectedStageMetrics.isNewsCompliant ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {selectedStageMetrics.isNewsCompliant ? (selectedStageMetrics.rule.newsTradingAllowed ? 'Permitted' : 'Compliant') : 'Breached'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Overnight / Weekend Hold</td>
                    <td className="py-2.5 font-mono">
                      {selectedStageMetrics.rule.overnightWeekendAllowed ? 'Allowed' : `Prohibited (Close before ${selectedStageMetrics.rule.dailyResetUtcHour || 22}:00 UTC)`}
                    </td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.overnightViolationsCount} violation(s)</td>
                    <td className={`py-2.5 text-right font-bold ${selectedStageMetrics.isOvernightCompliant ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {selectedStageMetrics.isOvernightCompliant ? (selectedStageMetrics.rule.overnightWeekendAllowed ? 'Permitted' : 'Compliant') : 'Breached'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Trading Period</td>
                    <td className="py-2.5 font-mono">{selectedStageMetrics.rule.tradingPeriod}</td>
                    <td className="py-2.5 font-mono">HWM Equity: {formatCurrency(selectedStageMetrics.highWaterMarkEquity)}</td>
                    <td className="py-2.5 text-right text-emerald-400 font-bold">Active</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-bold text-foreground">Max Leverage</td>
                    <td className="py-2.5 font-mono" colSpan={2}>{selectedStageMetrics.rule.leverage}</td>
                    <td className="py-2.5 text-right text-muted font-bold">Standard</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {selectedStageMetrics.firmName === 'Funded Firm' && (
              <div className="pt-4 space-y-2.5 border-t border-border">
                <div className="text-xs font-bold text-foreground tracking-tight">Good to know</div>

                <div className="ff-tile p-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">Hedging</div>
                    <div className="text-[11px] text-muted">Opening opposite positions on the same instrument.</div>
                  </div>
                  <span className="ff-chip px-3 py-1 text-[11px] shrink-0">Not allowed</span>
                </div>

                <div className="ff-tile p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-foreground">Consistent lot sizes</div>
                      <p className="text-[11px] text-muted leading-relaxed">
                        Any 3-minute window up to 5x your smallest, per symbol and direction.
                      </p>
                    </div>
                    <span className="ff-chip px-3 py-1 text-[11px] shrink-0">Up to 5x</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span>Try your own smallest window:</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.01"
                      value={minLotWindow}
                      onChange={e => setMinLotWindow(e.target.value)}
                      className="w-20 px-2 py-1 rounded-lg bg-black/5 dark:bg-black/60 border border-border text-foreground font-mono font-semibold focus:outline-none focus:border-primary"
                    />
                    <span>
                      any window can hold up to{' '}
                      <strong className="text-foreground font-mono">
                        {(Math.max(0.01, parseFloat(minLotWindow) || 0.01) * 5).toFixed(2)} lots
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="ff-tile p-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">Inactivity</div>
                    <div className="text-[11px] text-muted">Close at least 1 trade every 30 days.</div>
                  </div>
                  <span className="ff-chip px-3 py-1 text-[11px] shrink-0">30 days</span>
                </div>

                <div className="ff-tile p-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">Consistency rule</div>
                    <div className="text-[11px] text-muted">
                      No single trade above {selectedStageMetrics.consistencyLimitPercent ?? 80}% of your profit.
                    </div>
                  </div>
                  <span className="ff-chip px-3 py-1 text-[11px] shrink-0">
                    Under {selectedStageMetrics.consistencyLimitPercent ?? 80}%
                  </span>
                </div>

                <div className="ff-tile p-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">Leverage</div>
                    <div className="text-[11px] text-muted">{selectedStageMetrics.rule.leverage}</div>
                  </div>
                  <span className="ff-chip px-3 py-1 text-[11px] shrink-0">
                    {selectedStageMetrics.program === 'instant-daily'
                      ? '1:20'
                      : selectedStageMetrics.program === 'instant'
                      ? '1:30'
                      : '1:100'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Stage Trade Execution History (Requirement 4) */}
          <div className="premium-card p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div>
                <h3 className="text-base font-bold text-foreground tracking-tight">
                  {selectedStageMetrics.rule.name} · Trade Executions
                </h3>
                <p className="text-xs text-muted">
                  Past trades executed and recorded specifically during {selectedStageMetrics.rule.name}.
                </p>
              </div>
              <div className="text-xs text-muted font-mono">
                {stageTrades.length} Trade{stageTrades.length === 1 ? '' : 's'}
              </div>
            </div>

            {stageTrades.length === 0 ? (
              <div className="p-8 rounded-2xl bg-surface/50 border border-border text-center space-y-2">
                <Clock className="w-8 h-8 text-muted mx-auto" />
                <p className="text-xs font-semibold text-foreground">
                  No trades recorded under {selectedStageMetrics.rule.name} yet
                </p>
                <p className="text-[11px] text-muted max-w-md mx-auto">
                  When you log trades or import CSVs while this account is active, your trades will automatically bind to this evaluation phase.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted uppercase tracking-wider font-semibold">
                      <th className="pb-2.5">Date</th>
                      <th className="pb-2.5">Symbol</th>
                      <th className="pb-2.5">Side</th>
                      <th className="pb-2.5">Lots</th>
                      <th className="pb-2.5">Entry</th>
                      <th className="pb-2.5">Exit</th>
                      <th className="pb-2.5">Net P&L</th>
                      <th className="pb-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {stageTrades.map(t => {
                      const isWin = t.netPnl > 0;
                      return (
                        <tr key={t.id} className="hover:bg-black/5 dark:hover:bg-white/5 transition-colors">
                          <td className="py-2.5 text-muted font-mono">
                            {t.closeTime ? new Date(t.closeTime).toLocaleDateString() : 'Open'}
                          </td>
                          <td className="py-2.5 font-bold text-foreground">
                            <div className="flex items-center gap-2">
                              <AssetLogo symbol={t.symbol} size="xs" />
                              <span>{formatSymbolDisplay(t.symbol)}</span>
                            </div>
                          </td>
                          <td className="py-2.5">
                            <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              t.direction === 'BUY'
                                ? 'bg-blue-500/15 text-blue-400'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}>
                              {t.direction}
                            </span>
                          </td>
                          <td className="py-2.5 font-mono">{t.lotSize}</td>
                          <td className="py-2.5 font-mono">{t.entryPrice}</td>
                          <td className="py-2.5 font-mono">{t.exitPrice || '—'}</td>
                          <td className={`py-2.5 font-mono font-bold ${isWin ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isWin ? '+' : ''}{formatCurrency(t.netPnl)}
                          </td>
                          <td className="py-2.5 text-right">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isWin
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-rose-500/15 text-rose-400'
                            }`}>
                              {isWin ? 'WIN' : 'LOSS'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Stage Completion Confirmation Modal (Requirement 5) */}
      {manualCompleteModalOpen && (
        <Modal
          isOpen={manualCompleteModalOpen}
          onClose={() => setManualCompleteModalOpen(false)}
          title={`Mark ${activeStage === 'stage1' ? 'Phase 1' : 'Phase 2'} as Completed`}
        >
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                This option allows traders who passed their evaluation externally without logging trades to immediately unlock <strong>{activeStage === 'stage1' ? 'Phase 2' : 'Funded Stage'}</strong>.
              </p>
            </div>

            <p className="text-xs text-muted leading-relaxed">
              Are you sure you want to mark <strong>{activeStage === 'stage1' ? 'Phase 1' : 'Phase 2'}</strong> as completed? Your account will advance to the next evaluation stage.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button variant="outline" onClick={() => setManualCompleteModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                onClick={() => {
                  onAdvanceStage(account.id);
                  setManualCompleteModalOpen(false);
                }}
              >
                Confirm & Advance
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
