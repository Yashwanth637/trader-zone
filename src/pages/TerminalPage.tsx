import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { createChart, CandlestickSeries, ColorType, IChartApi, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import { useTheme } from '../context/ThemeContext';
import { useTrading } from '../context/TradingContext';
import { formatCurrency } from '../lib/calculations';
import {
  calculatePropStageMetrics,
  evaluateTradeNewsAndHoldCompliance
} from '../lib/propFirmRules';
import {
  Mt5ConnectionConfig,
  Mt5AccountTelemetry,
  Mt5TickQuote,
  Mt5OpenPosition,
  Mt5PendingOrder,
  Mt5ClosedDealRecord,
  Mt5CandleBar,
  Mt5TransportMode,
  MT5_SERVER_PRESETS,
  loadSavedMt5Config,
  saveMt5Config,
  connectMt5Session,
  fetchMt5Snapshot,
  fetchMt5Candles,
  placeMt5Order,
  modifyMt5Position,
  closeMt5Position,
  cancelMt5Order,
  mapMt5ClosedDealToTrade
} from '../lib/mt5TerminalService';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  PlugZap,
  ShieldAlert,
  ShieldCheck,
  CandlestickChart,
  X,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Search,
  Copy,
  Check,
  Terminal as TerminalIcon,
  Server
} from 'lucide-react';

const DEFAULT_WATCHLIST = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'BTCUSD', 'US30', 'NAS100', 'ETHUSD'];
const MT5_TIMEFRAMES = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'] as const;

interface ExecutionLogEntry {
  id: string;
  time: string;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

// Public market candle fallback when user has not connected MT5 yet (for previewing terminal chart)
async function fetchPreviewCandles(symbol: string, timeframe: string): Promise<Mt5CandleBar[]> {
  const tfMap: Record<string, string> = { M1: '1m', M5: '5m', M15: '15m', H1: '1h', H4: '4h', D1: '1d' };
  const binancePairMap: Record<string, string> = {
    XAUUSD: 'PAXGUSDT',
    BTCUSD: 'BTCUSDT',
    ETHUSD: 'ETHUSDT',
    EURUSD: 'EURUSDT'
  };
  const binanceSym = binancePairMap[symbol.toUpperCase()];
  if (binanceSym) {
    try {
      const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${binanceSym}&interval=${tfMap[timeframe] || '15m'}&limit=180`);
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        return rows.map((r: any) => ({
          time: Math.floor(Number(r[0]) / 1000),
          open: Number(r[1]),
          high: Number(r[2]),
          low: Number(r[3]),
          close: Number(r[4]),
          volume: Number(r[5])
        }));
      }
    } catch {
      // Fall through to deterministic base candles
    }
  }

  // Deterministic preview candles for FX / Indices when offline or non-Binance symbol
  const basePriceMap: Record<string, number> = {
    EURUSD: 1.0845,
    GBPUSD: 1.267,
    USDJPY: 152.4,
    XAUUSD: 2685.0,
    US30: 43820,
    NAS100: 21150,
    BTCUSD: 96500,
    ETHUSD: 3420
  };
  const stepSec = timeframe === 'M1' ? 60 : timeframe === 'M5' ? 300 : timeframe === 'M15' ? 900 : timeframe === 'H1' ? 3600 : timeframe === 'H4' ? 14400 : 86400;
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedNow = nowSec - (nowSec % stepSec);
  const base = basePriceMap[symbol.toUpperCase()] || 1.1;
  const pipScale = base > 1000 ? base * 0.0018 : base > 100 ? 0.25 : 0.0012;
  let prevClose = base;
  const bars: Mt5CandleBar[] = [];
  for (let i = 150; i >= 0; i--) {
    const t = alignedNow - i * stepSec;
    const wave = Math.sin(i * 0.43) * 0.6 + Math.cos(i * 0.19) * 0.4;
    const open = prevClose;
    const close = Number((open + wave * pipScale).toFixed(base > 100 ? 2 : 5));
    const high = Number((Math.max(open, close) + pipScale * 0.65).toFixed(base > 100 ? 2 : 5));
    const low = Number((Math.min(open, close) - pipScale * 0.65).toFixed(base > 100 ? 2 : 5));
    bars.push({ time: t, open, high, low, close });
    prevClose = close;
  }
  return bars;
}

export const TerminalPage: React.FC = () => {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { accounts, activeAccountId, setActiveAccountId, trades, importTrades, updateAccount } = useTrading();

  const saved = useMemo(() => loadSavedMt5Config(), []);

  // Connection Configuration
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [mode, setMode] = useState<Mt5TransportMode>(saved?.mode || 'local-bridge');
  const [bridgeUrl, setBridgeUrl] = useState(saved?.bridgeUrl || 'http://127.0.0.1:8765');
  const [proxyUrl, setProxyUrl] = useState(saved?.proxyUrl || '');
  const [metaApiToken, setMetaApiToken] = useState(saved?.metaApiToken || '');
  const [metaApiAccountId, setMetaApiAccountId] = useState(saved?.metaApiAccountId || '');
  const [broker, setBroker] = useState(saved?.broker || 'Funded Firm');
  const [server, setServer] = useState(saved?.server || 'FundedFirm-Server');
  const [login, setLogin] = useState(saved?.login || '');
  const [password, setPassword] = useState(saved?.password || '');
  const [linkedAccountId, setLinkedAccountId] = useState(
    saved?.linkedAccountId || (activeAccountId !== 'all' ? activeAccountId : accounts[0]?.id || '')
  );

  // Live MT5 Session State
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<Mt5AccountTelemetry | null>(null);
  const [quotes, setQuotes] = useState<Mt5TickQuote[]>([]);
  const [positions, setPositions] = useState<Mt5OpenPosition[]>([]);
  const [orders, setOrders] = useState<Mt5PendingOrder[]>([]);
  const [closedDeals, setClosedDeals] = useState<Mt5ClosedDealRecord[]>([]);
  const [availableSymbols, setAvailableSymbols] = useState<string[]>(DEFAULT_WATCHLIST);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [syncedCountSession, setSyncedCountSession] = useState(0);

  // Workspace UI state
  const [selectedSymbol, setSelectedSymbol] = useState('XAUUSD');
  const [timeframe, setTimeframe] = useState<(typeof MT5_TIMEFRAMES)[number]>('M15');
  const [symbolFilter, setSymbolFilter] = useState('');
  const [bottomTab, setBottomTab] = useState<'positions' | 'orders' | 'history' | 'logs' | 'webterminal'>('positions');
  const [copiedBridgeCmd, setCopiedBridgeCmd] = useState(false);
  const [logs, setLogs] = useState<ExecutionLogEntry[]>([
    {
      id: 'init-1',
      time: new Date().toLocaleTimeString(),
      level: 'info',
      message: 'MT5 Web Terminal ready. Click "Connect MT5 Account" to authenticate and stream live orders into your journal.'
    }
  ]);

  // Order Ticket state
  const [orderTab, setOrderTab] = useState<'market' | 'pending'>('market');
  const [pendingType, setPendingType] = useState<'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP'>('BUY_LIMIT');
  const [volume, setVolume] = useState('0.10');
  const [entryPriceInput, setEntryPriceInput] = useState('');
  const [slInput, setSlInput] = useState('');
  const [tpInput, setTpInput] = useState('');
  const [riskPercentPreset, setRiskPercentPreset] = useState('1.0');
  const [orderComment, setOrderComment] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Position SL/TP Edit Modal
  const [editingPos, setEditingPos] = useState<Mt5OpenPosition | null>(null);
  const [editSl, setEditSl] = useState('');
  const [editTp, setEditTp] = useState('');

  // Chart Refs
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartApiRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const priceLinesRef = useRef<any[]>([]);
  const [chartCandles, setChartCandles] = useState<Mt5CandleBar[]>([]);

  const linkedAccount = useMemo(
    () => accounts.find(a => a.id === linkedAccountId) || accounts[0],
    [accounts, linkedAccountId]
  );

  // Live Prop Firm Rule Guard for linked account
  const propMetrics = useMemo(() => {
    if (!linkedAccount || (linkedAccount.type !== 'Prop Firm' && !linkedAccount.propFirmData)) return null;
    const stage = linkedAccount.propFirmData?.currentStage || 'stage1';
    return calculatePropStageMetrics(linkedAccount, trades, stage, telemetry?.equity);
  }, [linkedAccount, trades, telemetry?.equity]);

  const appendLog = useCallback((level: ExecutionLogEntry['level'], message: string) => {
    setLogs(prev => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: new Date().toLocaleTimeString(), level, message },
      ...prev.slice(0, 49)
    ]);
  }, []);

  const currentConfig = useMemo<Mt5ConnectionConfig>(() => ({
    mode,
    bridgeUrl,
    proxyUrl,
    metaApiToken,
    metaApiAccountId,
    broker,
    server,
    login,
    password,
    linkedAccountId
  }), [mode, bridgeUrl, proxyUrl, metaApiToken, metaApiAccountId, broker, server, login, password, linkedAccountId]);

  const syncDealsIntoJournal = useCallback((deals: Mt5ClosedDealRecord[], mt5LoginStr: string) => {
    if (!linkedAccount || deals.length === 0) return;
    const mapped = deals.map(d => mapMt5ClosedDealToTrade(d, linkedAccount, mt5LoginStr));
    const existingTickets = new Set(trades.filter(t => t.accountId === linkedAccount.id && t.ticket).map(t => String(t.ticket)));
    const freshTrades = mapped.filter(m => !existingTickets.has(String(m.ticket)));
    if (freshTrades.length > 0) {
      importTrades(freshTrades, accounts);
      setSyncedCountSession(prev => prev + freshTrades.length);
      appendLog(
        'success',
        `Auto-journaled ${freshTrades.length} closed MT5 trade${freshTrades.length > 1 ? 's' : ''} into ${linkedAccount.name}.`
      );
    }
  }, [linkedAccount, trades, accounts, importTrades, appendLog]);

  const refreshSnapshot = useCallback(async (cfg: Mt5ConnectionConfig) => {
    const snap = await fetchMt5Snapshot(cfg, DEFAULT_WATCHLIST);
    setTelemetry(snap.account);
    setQuotes(snap.quotes);
    setPositions(snap.positions);
    setOrders(snap.orders);
    setClosedDeals(snap.closedDeals);
    if (snap.symbols && snap.symbols.length > 0) {
      setAvailableSymbols(Array.from(new Set([...DEFAULT_WATCHLIST, ...snap.symbols])));
    }
    if (snap.metaApiAccountId && snap.metaApiAccountId !== cfg.metaApiAccountId) {
      setMetaApiAccountId(snap.metaApiAccountId);
    }
    setLastSyncTime(new Date().toLocaleTimeString());

    // Update linked account live balance & MT5 identity
    if (linkedAccount) {
      updateAccount(linkedAccount.id, {
        currentBalance: snap.account.balance,
        mt5Login: snap.account.login,
        mt5Server: snap.account.server,
        lastSynced: new Date().toISOString()
      });
    }

    syncDealsIntoJournal(snap.closedDeals, snap.account.login || cfg.login);
  }, [linkedAccount, updateAccount, syncDealsIntoJournal]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setConnectError(null);
    setIsConnecting(true);
    try {
      const { account, metaApiAccountId: resolvedId } = await connectMt5Session(currentConfig);
      const nextConfig: Mt5ConnectionConfig = {
        ...currentConfig,
        metaApiAccountId: resolvedId || currentConfig.metaApiAccountId
      };
      if (resolvedId) setMetaApiAccountId(resolvedId);
      saveMt5Config(nextConfig);
      setTelemetry(account);
      setIsConnected(true);
      setConnectModalOpen(false);
      if (linkedAccountId) setActiveAccountId(linkedAccountId);
      appendLog('success', `Connected to MT5 #${account.login} (${account.server}) · Balance: ${formatCurrency(account.balance)}`);
      await refreshSnapshot(nextConfig);
    } catch (err: any) {
      const msg = err?.message || 'Unable to connect to MT5 terminal.';
      setConnectError(msg);
      appendLog('error', `MT5 Login failed: ${msg}`);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setTelemetry(null);
    setPositions([]);
    setOrders([]);
    appendLog('warn', 'Disconnected from MT5 live session.');
  };

  // Live polling loop when connected (every 2.5s)
  useEffect(() => {
    if (!isConnected) return;
    let active = true;
    const tick = async () => {
      try {
        if (!active) return;
        await refreshSnapshot(currentConfig);
      } catch (err: any) {
        if (active) {
          appendLog('warn', `Sync retry: ${err?.message || 'Temporary connection hiccup'}`);
        }
      }
    };
    const timer = window.setInterval(tick, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isConnected, currentConfig, refreshSnapshot, appendLog]);

  // Load chart candles (from MT5 when connected, otherwise preview feed)
  useEffect(() => {
    let cancelled = false;
    const loadCandles = async () => {
      try {
        const bars = isConnected
          ? await fetchMt5Candles(currentConfig, selectedSymbol, timeframe, 200)
          : await fetchPreviewCandles(selectedSymbol, timeframe);
        if (!cancelled && bars.length > 0) {
          setChartCandles(bars);
        } else if (!cancelled && !isConnected) {
          setChartCandles(await fetchPreviewCandles(selectedSymbol, timeframe));
        }
      } catch {
        if (!cancelled) {
          setChartCandles(await fetchPreviewCandles(selectedSymbol, timeframe));
        }
      }
    };
    loadCandles();
    const timer = window.setInterval(loadCandles, isConnected ? 4000 : 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isConnected, currentConfig, selectedSymbol, timeframe]);

  // Initialize lightweight-charts canvas
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return;

    const isDark = theme === 'dark';
    const chart = createChart(container, {
      layout: {
        background: { type: ColorType.Solid, color: isDark ? '#0D0E12' : '#FFFFFF' },
        textColor: isDark ? '#9CA3AF' : '#475467'
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)' },
        horzLines: { color: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.06)' }
      },
      rightPriceScale: {
        borderColor: isDark ? '#1E2028' : '#E4E7EC',
        autoScale: true
      },
      timeScale: {
        borderColor: isDark ? '#1E2028' : '#E4E7EC',
        timeVisible: true,
        secondsVisible: false
      },
      width: Math.max(container.clientWidth, 300),
      height: Math.max(container.clientHeight, 260)
    });

    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#f43f5e',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#f43f5e'
    });

    chartApiRef.current = chart;
    candleSeriesRef.current = series;

    const ro = new ResizeObserver(() => {
      if (chartContainerRef.current && chartApiRef.current) {
        chartApiRef.current.applyOptions({
          width: Math.max(chartContainerRef.current.clientWidth, 240),
          height: Math.max(chartContainerRef.current.clientHeight, 220)
        });
      }
    });
    ro.observe(container);

    requestAnimationFrame(() => {
      if (chartContainerRef.current && chartApiRef.current) {
        chartApiRef.current.applyOptions({
          width: Math.max(chartContainerRef.current.clientWidth, 240),
          height: Math.max(chartContainerRef.current.clientHeight, 220)
        });
      }
    });

    return () => {
      ro.disconnect();
      chart.remove();
      chartApiRef.current = null;
      candleSeriesRef.current = null;
    };
  }, [theme]);

  const lastFittedKeyRef = useRef<string>('');

  // Push candle updates & open position lines onto chart (including after theme recreate)
  useEffect(() => {
    const series = candleSeriesRef.current;
    const chart = chartApiRef.current;
    if (!series || !chart || chartCandles.length === 0) return;

    const sorted = chartCandles
      .filter(b => Number.isFinite(b.time) && b.time > 0 && Number.isFinite(b.open) && Number.isFinite(b.high) && Number.isFinite(b.low) && Number.isFinite(b.close))
      .sort((a, b) => a.time - b.time);

    // Deduplicate identical timestamps so lightweight-charts never throws assertion errors
    const formatted: { time: UTCTimestamp; open: number; high: number; low: number; close: number }[] = [];
    for (const b of sorted) {
      const t = Math.floor(b.time) as UTCTimestamp;
      if (formatted.length > 0 && t === formatted[formatted.length - 1].time) {
        formatted[formatted.length - 1] = { time: t, open: b.open, high: b.high, low: b.low, close: b.close };
      } else {
        formatted.push({ time: t, open: b.open, high: b.high, low: b.low, close: b.close });
      }
    }
    if (formatted.length === 0) return;
    series.setData(formatted);

    // Auto-fit when symbol, timeframe, or theme changes so candles are always framed on screen
    const fitKey = `${selectedSymbol}-${timeframe}-${theme}`;
    if (lastFittedKeyRef.current !== fitKey) {
      lastFittedKeyRef.current = fitKey;
      try {
        chart.timeScale().fitContent();
      } catch {
        // Ignore transient scale errors
      }
    }

    // Clear previous price lines
    for (const pl of priceLinesRef.current) {
      try {
        series.removePriceLine(pl);
      } catch {
        // Ignore stale price line
      }
    }
    priceLinesRef.current = [];

    // Draw open MT5 positions + SL/TP for active symbol
    const symPositions = positions.filter(p => p.symbol === selectedSymbol.toUpperCase());
    for (const pos of symPositions) {
      const entryLine = series.createPriceLine({
        price: pos.openPrice,
        color: pos.type === 'BUY' ? '#10b981' : '#f43f5e',
        lineWidth: 2,
        lineStyle: 0,
        axisLabelVisible: true,
        title: `${pos.type} ${pos.volume}L (${pos.profit >= 0 ? '+' : ''}$${pos.profit.toFixed(2)})`
      });
      priceLinesRef.current.push(entryLine);
      if (pos.sl) {
        priceLinesRef.current.push(
          series.createPriceLine({
            price: pos.sl,
            color: '#ef4444',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: `SL #${pos.ticket}`
          })
        );
      }
      if (pos.tp) {
        priceLinesRef.current.push(
          series.createPriceLine({
            price: pos.tp,
            color: '#22c55e',
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: `TP #${pos.ticket}`
          })
        );
      }
    }
  }, [chartCandles, positions, selectedSymbol, timeframe, theme]);

  const activeQuote = useMemo(() => {
    const q = quotes.find(x => x.symbol === selectedSymbol.toUpperCase());
    if (q) return q;
    const lastBar = chartCandles[chartCandles.length - 1];
    const bid = lastBar ? lastBar.close : 0;
    const digits = selectedSymbol.includes('JPY') ? 3 : selectedSymbol.includes('XAU') || bid > 100 ? 2 : 5;
    const spread = digits === 2 ? 0.25 : digits === 3 ? 0.015 : 0.00012;
    return {
      symbol: selectedSymbol,
      bid,
      ask: Number((bid + spread).toFixed(digits)),
      spreadPoints: 15,
      digits,
      time: new Date().toISOString()
    };
  }, [quotes, selectedSymbol, chartCandles]);

  // Pre-trade FundedFirm rule validation
  const preTradeGuard = useMemo(() => {
    const warnings: string[] = [];
    const blocks: string[] = [];
    if (!propMetrics) return { warnings, blocks };

    const maxRiskPct = propMetrics.rule.maxRiskPerTradePercent;
    const targetRisk = parseFloat(riskPercentPreset) || 0;
    if (maxRiskPct !== undefined && targetRisk > maxRiskPct) {
      warnings.push(`Selected risk (${targetRisk}%) exceeds ${propMetrics.firmName} max risk/trade (${maxRiskPct}%).`);
    }
    if (!propMetrics.rule.newsTradingAllowed) {
      const check = evaluateTradeNewsAndHoldCompliance(new Date().toISOString(), undefined, selectedSymbol, propMetrics.rule);
      if (check.newsViolation) {
        blocks.push(`Instant Daily Restriction: ${check.newsViolation}.`);
      }
    }
    if (!propMetrics.rule.overnightWeekendAllowed) {
      const utcHour = new Date().getUTCHours();
      if (utcHour === (propMetrics.rule.dailyResetUtcHour || 22) - 1) {
        warnings.push('Daily 22:00 UTC reset approaches within 1 hour — remember to flatten before close.');
      }
    }
    if (propMetrics.isDailyLossBreached || propMetrics.isMaxLossBreached) {
      blocks.push('Linked Prop Firm drawdown rule already breached.');
    }
    return { warnings, blocks };
  }, [propMetrics, riskPercentPreset, selectedSymbol]);

  const handleCalculateRiskLots = () => {
    const sl = parseFloat(slInput);
    const refPrice = orderTab === 'market' ? activeQuote.bid : parseFloat(entryPriceInput) || activeQuote.bid;
    const bal = telemetry?.equity || linkedAccount?.currentBalance || 10000;
    const riskPct = parseFloat(riskPercentPreset) || 1;
    const slDist = Math.abs(refPrice - sl);
    if (!sl || slDist <= 0 || bal <= 0) {
      appendLog('warn', 'Enter a valid Stop Loss price first to auto-calculate MT5 lot size.');
      return;
    }
    const riskUsd = (bal * riskPct) / 100;
    // Approximate contract value per 1.0 lot: FX ~100,000 units, Metals XAU ~100 oz, Crypto/Indices ~1 unit
    const contractSize = selectedSymbol.includes('XAU')
      ? 100
      : selectedSymbol.includes('BTC') || selectedSymbol.includes('ETH') || selectedSymbol.includes('US30') || selectedSymbol.includes('NAS')
      ? 1
      : 100000;
    const rawLots = riskUsd / (slDist * contractSize);
    const roundedLots = Math.max(0.01, Math.min(50, Math.floor(rawLots * 100) / 100));
    setVolume(roundedLots.toFixed(2));
    appendLog('info', `Risk sizing: ${riskPct}% ($${riskUsd.toFixed(2)}) at SL ${sl} => ${roundedLots.toFixed(2)} lots`);
  };

  const handleSubmitOrder = async (directionOverride?: 'BUY' | 'SELL') => {
    if (!isConnected) {
      setConnectModalOpen(true);
      appendLog('warn', 'Connect your MT5 account first to send real live orders.');
      return;
    }
    const lot = parseFloat(volume);
    if (!lot || lot <= 0) {
      appendLog('error', 'Lot size must be greater than 0.');
      return;
    }
    const orderType = orderTab === 'market'
      ? (directionOverride === 'SELL' ? 'MARKET_SELL' : 'MARKET_BUY')
      : pendingType;

    setIsSubmittingOrder(true);
    try {
      const res = await placeMt5Order(currentConfig, {
        symbol: selectedSymbol.toUpperCase(),
        orderType,
        volume: lot,
        price: orderTab === 'pending' ? parseFloat(entryPriceInput) || undefined : undefined,
        sl: slInput ? parseFloat(slInput) : undefined,
        tp: tpInput ? parseFloat(tpInput) : undefined,
        comment: orderComment.trim() || (propMetrics ? `${propMetrics.firmName} ${propMetrics.program}` : 'TraderZone MT5')
      });
      appendLog('success', `Executed ${orderType} ${lot}L ${selectedSymbol} (Order #${res.order || 'OK'})`);
      await refreshSnapshot(currentConfig);
    } catch (err: any) {
      appendLog('error', `Order failed: ${err?.message || 'Rejected by MT5 server'}`);
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleClosePosition = async (pos: Mt5OpenPosition) => {
    try {
      await closeMt5Position(currentConfig, pos.ticket);
      appendLog('success', `Closed ${pos.symbol} #${pos.ticket} — waiting for deal auto-journal sync...`);
      await refreshSnapshot(currentConfig);
    } catch (err: any) {
      appendLog('error', `Failed to close #${pos.ticket}: ${err?.message}`);
    }
  };

  const handleSaveModifyPosition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPos) return;
    try {
      await modifyMt5Position(currentConfig, editingPos.ticket, editSl ? parseFloat(editSl) : 0, editTp ? parseFloat(editTp) : 0);
      appendLog('success', `Modified SL/TP on ${editingPos.symbol} #${editingPos.ticket}`);
      setEditingPos(null);
      await refreshSnapshot(currentConfig);
    } catch (err: any) {
      appendLog('error', `Modify SL/TP failed: ${err?.message}`);
    }
  };

  const handleCancelOrder = async (ord: Mt5PendingOrder) => {
    try {
      await cancelMt5Order(currentConfig, ord.ticket);
      appendLog('info', `Cancelled pending order #${ord.ticket} (${ord.symbol})`);
      await refreshSnapshot(currentConfig);
    } catch (err: any) {
      appendLog('error', `Cancel order failed: ${err?.message}`);
    }
  };

  const filteredSymbols = useMemo(() => {
    const q = symbolFilter.trim().toUpperCase();
    return availableSymbols.filter(s => !q || s.includes(q));
  }, [availableSymbols, symbolFilter]);

  const bridgeCmd = 'python3 scripts/mt5_bridge_server.py';

  return (
    <div className="flex-1 h-full flex flex-col bg-background text-foreground overflow-hidden select-none">
      {/* Top MT5 Telemetry & Action Header */}
      <div className="h-12 px-3 border-b border-border bg-surface flex items-center justify-between gap-3 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2 font-black text-sm tracking-tight">
            <TerminalIcon className="w-4 h-4 text-primary" />
            <span>MT5 Web Terminal</span>
          </div>

          <button
            type="button"
            onClick={() => setConnectModalOpen(true)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
              isConnected
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
            }`}
          >
            {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>
              {isConnected && telemetry
                ? `MT5 #${telemetry.login} · ${telemetry.server}`
                : 'Connect MT5 Account'}
            </span>
          </button>

          {syncedCountSession > 0 && (
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30 font-bold">
              +{syncedCountSession} Auto-Journaled
            </span>
          )}
        </div>

        {/* Account Balance / Equity / Margin HUD */}
        <div className="hidden lg:flex items-center gap-4 text-[11px] font-mono shrink-0">
          <div>
            <span className="text-muted mr-1">BAL</span>
            <span className="font-bold text-foreground">
              {formatCurrency(telemetry ? telemetry.balance : linkedAccount?.currentBalance || 0)}
            </span>
          </div>
          <div>
            <span className="text-muted mr-1">EQ</span>
            <span className="font-bold text-foreground">
              {formatCurrency(telemetry ? telemetry.equity : linkedAccount?.currentBalance || 0)}
            </span>
          </div>
          <div>
            <span className="text-muted mr-1">P&amp;L</span>
            <span className={`font-bold ${(telemetry?.profit || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {(telemetry?.profit || 0) >= 0 ? '+' : ''}
              {formatCurrency(telemetry?.profit || 0)}
            </span>
          </div>
          <div>
            <span className="text-muted mr-1">FREE</span>
            <span className="font-semibold text-foreground">{formatCurrency(telemetry?.marginFree || 0)}</span>
          </div>
          {propMetrics && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-surface-card border border-border">
              {propMetrics.isDailyLossBreached || propMetrics.isMaxLossBreached ? (
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span className="text-[10px] font-sans font-bold text-muted">{propMetrics.firmName}:</span>
              <span className="text-[10px] text-emerald-400 font-bold">
                DD Left {formatCurrency(propMetrics.maxLossRemaining)} · Day Left {formatCurrency(propMetrics.dailyLossRemaining)}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={linkedAccountId}
            onChange={e => {
              setLinkedAccountId(e.target.value);
              if (e.target.value) setActiveAccountId(e.target.value);
            }}
            className="px-2 py-1 rounded-lg bg-surface-card border border-border text-[11px] font-semibold text-foreground focus:outline-none focus:border-primary"
            title="Journal account where executed MT5 trades are saved"
          >
            {accounts.map(acc => (
              <option key={acc.id} value={acc.id}>
                Journal → {acc.name}
              </option>
            ))}
          </select>

          {isConnected && (
            <button
              type="button"
              onClick={() => refreshSnapshot(currentConfig)}
              className="px-2.5 py-1 rounded-lg bg-surface-card border border-border hover:border-primary/50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              title={lastSyncTime ? `Last synced ${lastSyncTime}` : 'Sync MT5 deals now'}
            >
              <RefreshCw className="w-3.5 h-3.5 text-primary" />
              <span>Sync</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/trading-chart')}
            className="px-2.5 py-1 rounded-lg bg-surface-card border border-border hover:border-primary/50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <CandlestickChart className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">Trading Chart</span>
          </button>

          {isConnected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[11px] font-bold cursor-pointer hover:bg-rose-500/20"
            >
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConnectModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:bg-primary-hover"
            >
              <PlugZap className="w-3.5 h-3.5" />
              <span>MT5 Login</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 3-Column Terminal Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: Market Watch */}
        <div className="w-full lg:w-56 border-b lg:border-b-0 lg:border-r border-border bg-surface flex flex-col shrink-0 max-h-48 lg:max-h-none">
          <div className="p-2 border-b border-border flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-muted shrink-0" />
            <input
              type="text"
              value={symbolFilter}
              onChange={e => setSymbolFilter(e.target.value)}
              placeholder="Market Watch..."
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted focus:outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {filteredSymbols.map(sym => {
              const q = quotes.find(x => x.symbol === sym);
              const isSelected = selectedSymbol === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setSelectedSymbol(sym)}
                  className={`w-full px-2.5 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-primary/15 border-l-2 border-l-primary text-foreground'
                      : 'hover:bg-black/5 dark:hover:bg-white/[0.04] text-muted hover:text-foreground'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-foreground">{sym}</div>
                    <div className="text-[10px] text-muted font-mono">
                      {q ? `Spr ${q.spreadPoints}` : isConnected ? 'Click to load' : 'Preview'}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px]">
                    <div className="text-rose-400 font-semibold">{q ? q.bid.toFixed(q.digits) : '—'}</div>
                    <div className="text-emerald-400 font-semibold">{q ? q.ask.toFixed(q.digits) : '—'}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER: Live Execution Chart + Positions/History Dock */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Chart Top Bar */}
          <div className="h-9 px-3 border-b border-border bg-surface-card flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wide text-foreground">{selectedSymbol}</span>
              <div className="flex items-center gap-1">
                {MT5_TIMEFRAMES.map(tf => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                      timeframe === tf ? 'bg-primary text-white' : 'text-muted hover:text-foreground'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
            <div className="text-[11px] font-mono flex items-center gap-2">
              {!isConnected && (
                <span className="text-[10px] font-sans px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/25">
                  Preview Feed · Connect MT5 for Broker Ticks
                </span>
              )}
              <span className="text-rose-400 font-bold">BID {activeQuote.bid ? activeQuote.bid.toFixed(activeQuote.digits) : '—'}</span>
              <span className="text-emerald-400 font-bold">ASK {activeQuote.ask ? activeQuote.ask.toFixed(activeQuote.digits) : '—'}</span>
            </div>
          </div>

          {/* Chart Canvas */}
          <div ref={chartContainerRef} className="flex-1 min-h-[220px] w-full relative" />

          {/* Bottom MT5 Dock */}
          <div className="h-56 border-t border-border bg-surface flex flex-col shrink-0">
            <div className="h-8 px-2 border-b border-border flex items-center gap-1 overflow-x-auto bg-surface-card shrink-0">
              {[
                { id: 'positions', label: `Positions (${positions.length})` },
                { id: 'orders', label: `Pending (${orders.length})` },
                { id: 'history', label: `Trade History (${closedDeals.length})` },
                { id: 'logs', label: `Journal & Rule Log (${logs.length})` },
                { id: 'webterminal', label: 'External MT5 Web' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBottomTab(tab.id as any)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    bottomTab === tab.id
                      ? 'bg-primary/20 text-primary border border-primary/30'
                      : 'text-muted hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-2 text-xs">
              {bottomTab === 'positions' && (
                positions.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-muted text-xs gap-1">
                    <span>{isConnected ? 'No open MT5 positions right now.' : 'Connect your MT5 account to view & manage live open positions.'}</span>
                  </div>
                ) : (
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead>
                      <tr className="border-b border-border text-muted font-sans uppercase text-[10px]">
                        <th className="py-1 px-2">Ticket</th>
                        <th className="py-1 px-2">Symbol</th>
                        <th className="py-1 px-2">Side</th>
                        <th className="py-1 px-2">Lots</th>
                        <th className="py-1 px-2">Entry</th>
                        <th className="py-1 px-2">Current</th>
                        <th className="py-1 px-2">SL / TP</th>
                        <th className="py-1 px-2">Profit</th>
                        <th className="py-1 px-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {positions.map(pos => (
                        <tr key={pos.ticket} className="hover:bg-white/[0.02]">
                          <td className="py-1.5 px-2 text-muted">#{pos.ticket}</td>
                          <td className="py-1.5 px-2 font-bold text-foreground">{pos.symbol}</td>
                          <td className="py-1.5 px-2">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${pos.type === 'BUY' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'}`}>
                              {pos.type}
                            </span>
                          </td>
                          <td className="py-1.5 px-2">{pos.volume}</td>
                          <td className="py-1.5 px-2">{pos.openPrice}</td>
                          <td className="py-1.5 px-2">{pos.currentPrice}</td>
                          <td className="py-1.5 px-2 text-muted">{pos.sl || '—'} / {pos.tp || '—'}</td>
                          <td className={`py-1.5 px-2 font-bold ${pos.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {pos.profit >= 0 ? '+' : ''}{formatCurrency(pos.profit)}
                          </td>
                          <td className="py-1.5 px-2 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPos(pos);
                                setEditSl(pos.sl ? String(pos.sl) : '');
                                setEditTp(pos.tp ? String(pos.tp) : '');
                              }}
                              className="px-2 py-0.5 rounded bg-surface-card border border-border hover:border-primary text-[10px] font-sans font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" /> SL/TP
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClosePosition(pos)}
                              className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 text-[10px] font-sans font-bold cursor-pointer"
                            >
                              Close
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {bottomTab === 'orders' && (
                orders.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-muted text-xs">No active pending orders.</div>
                ) : (
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead>
                      <tr className="border-b border-border text-muted font-sans uppercase text-[10px]">
                        <th className="py-1 px-2">Ticket</th>
                        <th className="py-1 px-2">Symbol</th>
                        <th className="py-1 px-2">Type</th>
                        <th className="py-1 px-2">Lots</th>
                        <th className="py-1 px-2">Price</th>
                        <th className="py-1 px-2">SL / TP</th>
                        <th className="py-1 px-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {orders.map(ord => (
                        <tr key={ord.ticket}>
                          <td className="py-1.5 px-2 text-muted">#{ord.ticket}</td>
                          <td className="py-1.5 px-2 font-bold">{ord.symbol}</td>
                          <td className="py-1.5 px-2">{ord.type}</td>
                          <td className="py-1.5 px-2">{ord.volume}</td>
                          <td className="py-1.5 px-2">{ord.openPrice}</td>
                          <td className="py-1.5 px-2">{ord.sl || '—'} / {ord.tp || '—'}</td>
                          <td className="py-1.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleCancelOrder(ord)}
                              className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 text-[10px] font-sans font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {bottomTab === 'history' && (
                closedDeals.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-muted text-xs">
                    No MT5 closed deals loaded yet. Once connected, every closed trade automatically syncs to your Journal.
                  </div>
                ) : (
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead>
                      <tr className="border-b border-border text-muted font-sans uppercase text-[10px]">
                        <th className="py-1 px-2">Closed</th>
                        <th className="py-1 px-2">Symbol</th>
                        <th className="py-1 px-2">Side</th>
                        <th className="py-1 px-2">Lots</th>
                        <th className="py-1 px-2">Entry → Exit</th>
                        <th className="py-1 px-2">Net P&amp;L</th>
                        <th className="py-1 px-2 text-right">Journal Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {closedDeals.map(deal => (
                        <tr key={deal.ticket}>
                          <td className="py-1.5 px-2 text-muted">{new Date(deal.closeTime).toLocaleString()}</td>
                          <td className="py-1.5 px-2 font-bold text-foreground">{deal.symbol}</td>
                          <td className="py-1.5 px-2">{deal.direction}</td>
                          <td className="py-1.5 px-2">{deal.volume}</td>
                          <td className="py-1.5 px-2">{deal.entryPrice} → {deal.exitPrice}</td>
                          <td className={`py-1.5 px-2 font-bold ${deal.netPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {deal.netPnl >= 0 ? '+' : ''}{formatCurrency(deal.netPnl)}
                          </td>
                          <td className="py-1.5 px-2 text-right font-sans">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Journaled
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}

              {bottomTab === 'logs' && (
                <div className="space-y-1 font-mono text-[11px]">
                  {logs.map(entry => (
                    <div key={entry.id} className="flex items-start gap-2">
                      <span className="text-muted shrink-0">[{entry.time}]</span>
                      <span
                        className={
                          entry.level === 'success'
                            ? 'text-emerald-400'
                            : entry.level === 'error'
                            ? 'text-rose-400'
                            : entry.level === 'warn'
                            ? 'text-amber-400'
                            : 'text-foreground'
                        }
                      >
                        {entry.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {bottomTab === 'webterminal' && (
                <div className="p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-surface-card rounded-xl border border-border">
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-foreground">External Broker MT5 WebTerminal</div>
                    <p className="text-muted text-[11px] max-w-xl leading-relaxed">
                      Third-party broker web terminals cannot be read directly by browser JavaScript due to cross-origin security. Use the built-in MT5 Terminal above for automatic journaling, or launch the standalone MetaQuotes WebTerminal in a new tab.
                    </p>
                  </div>
                  <a
                    href="https://trade.mql5.com/trade"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0"
                  >
                    <span>Open trade.mql5.com</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: One-Click Order Execution & FundedFirm Risk Guard */}
        <div className="w-full lg:w-72 border-t lg:border-t-0 lg:border-l border-border bg-surface p-3 flex flex-col gap-3 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-foreground">Order Ticket · {selectedSymbol}</span>
            <div className="flex rounded-lg bg-surface-card border border-border p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setOrderTab('market')}
                className={`px-2 py-0.5 rounded cursor-pointer ${orderTab === 'market' ? 'bg-primary text-white' : 'text-muted'}`}
              >
                Market
              </button>
              <button
                type="button"
                onClick={() => setOrderTab('pending')}
                className={`px-2 py-0.5 rounded cursor-pointer ${orderTab === 'pending' ? 'bg-primary text-white' : 'text-muted'}`}
              >
                Pending
              </button>
            </div>
          </div>

          {orderTab === 'pending' && (
            <div className="space-y-2">
              <select
                value={pendingType}
                onChange={e => setPendingType(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface-card border border-border text-xs font-semibold text-foreground"
              >
                <option value="BUY_LIMIT">Buy Limit</option>
                <option value="SELL_LIMIT">Sell Limit</option>
                <option value="BUY_STOP">Buy Stop</option>
                <option value="SELL_STOP">Sell Stop</option>
              </select>
              <div>
                <label className="text-[10px] font-bold text-muted uppercase">Trigger Price</label>
                <input
                  type="number"
                  step="any"
                  value={entryPriceInput}
                  onChange={e => setEntryPriceInput(e.target.value)}
                  placeholder={activeQuote.bid ? activeQuote.bid.toFixed(activeQuote.digits) : 'Entry Price'}
                  className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg bg-surface-card border border-border text-xs font-mono text-foreground"
                />
              </div>
            </div>
          )}

          {/* Volume + Quick Risk % Sizing */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold text-muted uppercase">Volume (Lots)</label>
              <div className="flex items-center gap-1">
                {['0.01', '0.10', '0.50', '1.00'].map(v => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVolume(v)}
                    className="px-1.5 py-0.5 rounded bg-surface-card border border-border text-[10px] font-mono hover:border-primary/50 cursor-pointer"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={volume}
              onChange={e => setVolume(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-surface-card border border-border text-sm font-black font-mono text-foreground"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold text-rose-400 uppercase">Stop Loss</label>
              <input
                type="number"
                step="any"
                value={slInput}
                onChange={e => setSlInput(e.target.value)}
                placeholder="Optional SL"
                className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-surface-card border border-border text-xs font-mono text-foreground"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-emerald-400 uppercase">Take Profit</label>
              <input
                type="number"
                step="any"
                value={tpInput}
                onChange={e => setTpInput(e.target.value)}
                placeholder="Optional TP"
                className="w-full mt-0.5 px-2 py-1.5 rounded-lg bg-surface-card border border-border text-xs font-mono text-foreground"
              />
            </div>
          </div>

          {/* FundedFirm Risk % Calculator */}
          <div className="p-2.5 rounded-xl bg-surface-card border border-border space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted">
              <span>Risk Auto-Size</span>
              {propMetrics?.rule.maxRiskPerTradePercent && (
                <span className="text-purple-400">Cap: {propMetrics.rule.maxRiskPerTradePercent}%</span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <select
                value={riskPercentPreset}
                onChange={e => setRiskPercentPreset(e.target.value)}
                className="px-2 py-1 rounded-lg bg-surface border border-border text-xs font-mono text-foreground flex-1"
              >
                <option value="0.5">0.5% Risk</option>
                <option value="1.0">1.0% Risk</option>
                <option value="1.5">1.5% Risk</option>
                <option value="2.0">2.0% Risk</option>
              </select>
              <button
                type="button"
                onClick={handleCalculateRiskLots}
                className="px-2.5 py-1 rounded-lg bg-primary/15 border border-primary/30 text-primary text-[11px] font-bold cursor-pointer hover:bg-primary/25"
              >
                Calc Lots
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-muted uppercase">Trade Tag / Comment</label>
            <input
              type="text"
              value={orderComment}
              onChange={e => setOrderComment(e.target.value)}
              placeholder="e.g. London Breakout A+"
              className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg bg-surface-card border border-border text-xs text-foreground"
            />
          </div>

          {/* FundedFirm Pre-Trade Warnings */}
          {(preTradeGuard.blocks.length > 0 || preTradeGuard.warnings.length > 0) && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] space-y-1">
              {preTradeGuard.blocks.map((b, i) => (
                <div key={i} className="text-rose-400 font-bold flex items-start gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
              {preTradeGuard.warnings.map((w, i) => (
                <div key={i} className="text-amber-400 flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Execution Buttons */}
          {orderTab === 'market' ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmittingOrder}
                onClick={() => handleSubmitOrder('SELL')}
                className="py-2.5 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-black text-xs flex flex-col items-center cursor-pointer transition-colors shadow-sm"
              >
                <span>SELL</span>
                <span className="font-mono text-[11px] opacity-90">
                  {activeQuote.bid ? activeQuote.bid.toFixed(activeQuote.digits) : 'Market'}
                </span>
              </button>
              <button
                type="button"
                disabled={isSubmittingOrder}
                onClick={() => handleSubmitOrder('BUY')}
                className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs flex flex-col items-center cursor-pointer transition-colors shadow-sm"
              >
                <span>BUY</span>
                <span className="font-mono text-[11px] opacity-90">
                  {activeQuote.ask ? activeQuote.ask.toFixed(activeQuote.digits) : 'Market'}
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSubmittingOrder}
              onClick={() => handleSubmitOrder()}
              className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-black text-xs cursor-pointer transition-colors"
            >
              Place {pendingType.replace('_', ' ')} Order
            </button>
          )}

          {propMetrics && (
            <div className="mt-auto p-2.5 rounded-xl bg-surface-card border border-border text-[11px] space-y-1">
              <div className="flex items-center justify-between font-bold">
                <span className="text-purple-400">{propMetrics.firmName} ({propMetrics.program})</span>
                <span className="text-muted uppercase text-[10px]">{propMetrics.stageKey}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Max DD Left:</span>
                <span className="font-mono text-foreground font-bold">{formatCurrency(propMetrics.maxLossRemaining)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Daily Left:</span>
                <span className="font-mono text-foreground font-bold">{formatCurrency(propMetrics.dailyLossRemaining)}</span>
              </div>
              {propMetrics.rule.consistencyRulePercent && (
                <div className="flex justify-between text-muted">
                  <span>Consistency:</span>
                  <span className={`font-mono font-bold ${propMetrics.isConsistencyCompliant ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {propMetrics.singleTradeConsistencyPercent}% / {propMetrics.rule.consistencyRulePercent}%
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* MT5 Account Login & Transport Setup Modal */}
      {connectModalOpen && (
        <Modal isOpen={connectModalOpen} onClose={() => setConnectModalOpen(false)} title="Connect Real MT5 Account" maxWidth="lg">
          <form onSubmit={handleConnect} className="space-y-4">
            {/* Transport Mode Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface border border-border">
              <button
                type="button"
                onClick={() => setMode('local-bridge')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  mode === 'local-bridge' ? 'bg-primary text-white shadow-sm' : 'text-muted hover:text-foreground'
                }`}
              >
                <TerminalIcon className="w-3.5 h-3.5" />
                <span>Local MT5 Bridge</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('metaapi-cloud')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                  mode === 'metaapi-cloud' ? 'bg-primary text-white shadow-sm' : 'text-muted hover:text-foreground'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                <span>MetaApi Cloud Gateway</span>
              </button>
            </div>

            {mode === 'local-bridge' ? (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] space-y-2">
                <div className="font-bold text-emerald-400">Free Local MT5 Desktop Bridge (Zero Fees, Real Broker Execution)</div>
                <p className="text-muted leading-relaxed">
                  Run the included Python bridge alongside your MT5 Desktop terminal so your browser can execute live trades and stream closed deals straight into your journal:
                </p>
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/30 font-mono text-[11px] text-foreground">
                  <span className="truncate">{bridgeCmd}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(bridgeCmd);
                      setCopiedBridgeCmd(true);
                      setTimeout(() => setCopiedBridgeCmd(false), 1800);
                    }}
                    className="text-emerald-400 hover:text-emerald-300 shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    {copiedBridgeCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-muted uppercase mb-1">Bridge URL</label>
                  <input
                    type="text"
                    value={bridgeUrl}
                    onChange={e => setBridgeUrl(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-foreground"
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 text-[11px] space-y-2.5">
                <div className="font-bold text-purple-400">MetaApi Cloud (For macOS / No Local MT5 Desktop)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-muted uppercase mb-1">MetaApi Auth Token *</label>
                    <input
                      type="password"
                      value={metaApiToken}
                      onChange={e => setMetaApiToken(e.target.value)}
                      placeholder="Paste MetaApi API token"
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-muted uppercase mb-1">Existing Account ID (Optional)</label>
                    <input
                      type="text"
                      value={metaApiAccountId}
                      onChange={e => setMetaApiAccountId(e.target.value)}
                      placeholder="Auto-detected from login/server"
                      className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-foreground"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-muted uppercase mb-1">CORS Proxy Base URL (Optional)</label>
                  <input
                    type="text"
                    value={proxyUrl}
                    onChange={e => setProxyUrl(e.target.value)}
                    placeholder="https://your-worker.workers.dev (if browser blocks MetaApi CORS)"
                    className="w-full px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-foreground"
                  />
                </div>
              </div>
            )}

            {/* Broker & MT5 Credentials */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Broker / Prop Firm Preset</label>
                <select
                  value={broker}
                  onChange={e => {
                    const b = e.target.value;
                    setBroker(b);
                    const preset = MT5_SERVER_PRESETS.find(p => p.broker === b);
                    if (preset && preset.servers[0]) setServer(preset.servers[0]);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-foreground"
                >
                  {MT5_SERVER_PRESETS.map(p => (
                    <option key={p.broker} value={p.broker}>{p.broker}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">MT5 Trade Server *</label>
                <input
                  type="text"
                  required
                  value={server}
                  onChange={e => setServer(e.target.value)}
                  list="mt5-server-suggestions"
                  placeholder="e.g. FundedFirm-Server"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono text-foreground"
                />
                <datalist id="mt5-server-suggestions">
                  {(MT5_SERVER_PRESETS.find(p => p.broker === broker)?.servers || []).map(s => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">MT5 Login ID *</label>
                <input
                  type="text"
                  required
                  value={login}
                  onChange={e => setLogin(e.target.value)}
                  placeholder="e.g. 50294811"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono text-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Master Password *</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Required for placing trades"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono text-foreground"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Auto-Journal Into Account</label>
              <select
                value={linkedAccountId}
                onChange={e => setLinkedAccountId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs text-foreground"
              >
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.broker}{acc.propFirmData?.program ? ` · ${acc.propFirmData.program}` : ''})
                  </option>
                ))}
              </select>
            </div>

            {connectError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 leading-relaxed">
                {connectError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setConnectModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary" disabled={isConnecting}>
                {isConnecting ? 'Connecting MT5...' : 'Connect & Sync'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modify Position SL / TP Modal */}
      {editingPos && (
        <Modal isOpen={true} onClose={() => setEditingPos(null)} title={`Modify #${editingPos.ticket} · ${editingPos.symbol}`} maxWidth="sm">
          <form onSubmit={handleSaveModifyPosition} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Stop Loss</label>
              <input
                type="number"
                step="any"
                value={editSl}
                onChange={e => setEditSl(e.target.value)}
                placeholder="0 to remove"
                className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono text-foreground"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Take Profit</label>
              <input
                type="number"
                step="any"
                value={editTp}
                onChange={e => setEditTp(e.target.value)}
                placeholder="0 to remove"
                className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-xs font-mono text-foreground"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setEditingPos(null)}>Cancel</Button>
              <Button type="submit" variant="primary">Save SL/TP</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default TerminalPage;
