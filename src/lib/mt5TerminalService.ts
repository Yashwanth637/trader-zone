/**
 * Real MT5 Web Terminal Execution & Auto-Journaling Service
 * Supports:
 * 1. Local MT5 Desktop Bridge (scripts/mt5_bridge_server.py -> MetaTrader5 Python API)
 * 2. MetaApi Cloud Gateway / Proxy (HTTPS REST trade execution + history sync)
 */

import { AssetClass, Direction, PropStage, Trade, TradingAccount, TradingSession } from '../types/trade';

export type Mt5TransportMode = 'local-bridge' | 'metaapi-cloud';

export interface Mt5ConnectionConfig {
  mode: Mt5TransportMode;
  bridgeUrl: string;
  proxyUrl?: string;
  metaApiToken?: string;
  metaApiAccountId?: string;
  broker: string;
  server: string;
  login: string;
  password: string;
  linkedAccountId: string;
}

export interface Mt5AccountTelemetry {
  login: string;
  server: string;
  name: string;
  company: string;
  currency: string;
  balance: number;
  equity: number;
  profit: number;
  margin: number;
  marginFree: number;
  marginLevel: number;
  leverage: number;
  connected: boolean;
  tradeAllowed: boolean;
}

export interface Mt5TickQuote {
  symbol: string;
  bid: number;
  ask: number;
  spreadPoints: number;
  digits: number;
  time: string;
}

export interface Mt5OpenPosition {
  ticket: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  volume: number;
  openPrice: number;
  currentPrice: number;
  sl?: number;
  tp?: number;
  profit: number;
  swap: number;
  commission: number;
  openTime: string;
  comment?: string;
}

export interface Mt5PendingOrder {
  ticket: string;
  symbol: string;
  type: 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
  volume: number;
  openPrice: number;
  sl?: number;
  tp?: number;
  createdAt: string;
  comment?: string;
}

export interface Mt5CandleBar {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface Mt5ClosedDealRecord {
  positionId: string;
  ticket: string;
  symbol: string;
  direction: Direction;
  volume: number;
  entryPrice: number;
  exitPrice: number;
  openTime: string;
  closeTime: string;
  grossPnl: number;
  commission: number;
  swap: number;
  netPnl: number;
  sl?: number;
  tp?: number;
  comment?: string;
}

export interface Mt5TerminalSnapshot {
  account: Mt5AccountTelemetry;
  quotes: Mt5TickQuote[];
  positions: Mt5OpenPosition[];
  orders: Mt5PendingOrder[];
  closedDeals: Mt5ClosedDealRecord[];
  symbols: string[];
  metaApiAccountId?: string;
}

export interface Mt5OrderPayload {
  symbol: string;
  orderType: 'MARKET_BUY' | 'MARKET_SELL' | 'BUY_LIMIT' | 'SELL_LIMIT' | 'BUY_STOP' | 'SELL_STOP';
  volume: number;
  price?: number;
  sl?: number;
  tp?: number;
  comment?: string;
}

export const MT5_SERVER_PRESETS: { broker: string; servers: string[] }[] = [
  { broker: 'Funded Firm', servers: ['FundedFirm-Server', 'FundedFirm-Live', 'FundedFirm-Demo', 'FundedFirmMarkets-Server'] },
  { broker: 'Exness', servers: ['Exness-MT5Real', 'Exness-MT5Real2', 'Exness-MT5Real5', 'Exness-MT5Trial', 'Exness-MT5Trial2'] },
  { broker: 'Vantage', servers: ['VantageFX-Live', 'VantageInternational-Live', 'VantageInternational-Demo'] },
  { broker: 'XM', servers: ['XMGlobal-MT5', 'XMGlobal-MT5 2', 'XMGlobal-Demo'] },
  { broker: 'Elefin', servers: ['ElefinTrade-Server', 'ElefinTrade-Demo', 'ElefinMarkets-Live'] },
  { broker: 'WinPro', servers: ['WinProFX-Real', 'WinProFX-Server', 'WinPro-Demo'] },
  { broker: 'Custom Server', servers: [] }
];

const MT5_TERMINAL_CONFIG_KEY = 'tz_mt5_terminal_config_v1';

export function loadSavedMt5Config(): Partial<Mt5ConnectionConfig> | null {
  try {
    const raw = localStorage.getItem(MT5_TERMINAL_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      ...parsed,
      password: parsed.password ? atob(parsed.password) : ''
    };
  } catch {
    return null;
  }
}

export function saveMt5Config(config: Mt5ConnectionConfig): void {
  try {
    localStorage.setItem(
      MT5_TERMINAL_CONFIG_KEY,
      JSON.stringify({
        ...config,
        password: config.password ? btoa(config.password) : ''
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function inferAssetClass(symbol: string): AssetClass {
  const s = symbol.toUpperCase();
  if (s.includes('BTC') || s.includes('ETH') || s.includes('SOL') || s.includes('USDT') || s.includes('XRP')) return 'Crypto';
  if (s.includes('XAU') || s.includes('XAG') || s.includes('OIL') || s.includes('WTI') || s.includes('BRENT')) return 'Commodities';
  if (s.includes('US30') || s.includes('NAS') || s.includes('SPX') || s.includes('US100') || s.includes('GER') || s.includes('DAX') || s.includes('NDX')) return 'Indices';
  return 'Forex';
}

function inferSession(date: Date): TradingSession {
  const utcHour = date.getUTCHours();
  if (utcHour >= 0 && utcHour < 7) return 'Asian';
  if (utcHour >= 7 && utcHour < 12) return 'London';
  if (utcHour >= 12 && utcHour < 17) return 'Overlap';
  if (utcHour >= 17 && utcHour < 21) return 'New York';
  return 'Off-Hours';
}

export function mapMt5ClosedDealToTrade(
  deal: Mt5ClosedDealRecord,
  account: TradingAccount,
  mt5Login: string
): Trade {
  const openMs = Date.parse(deal.openTime);
  const closeMs = Date.parse(deal.closeTime);
  const durationMinutes = !isNaN(openMs) && !isNaN(closeMs) && closeMs >= openMs
    ? Math.max(1, Math.round((closeMs - openMs) / 60000))
    : 15;

  const propStage: PropStage | undefined = account.propFirmData?.currentStage;

  return {
    id: `mt5-live-${mt5Login}-${deal.positionId || deal.ticket}`,
    ticket: String(deal.positionId || deal.ticket),
    accountId: account.id,
    propStage,
    symbol: deal.symbol.toUpperCase(),
    assetClass: inferAssetClass(deal.symbol),
    direction: deal.direction,
    status: 'CLOSED',
    lotSize: Number(deal.volume) || 0.01,
    entryPrice: Number(deal.entryPrice) || 0,
    exitPrice: Number(deal.exitPrice) || 0,
    stopLoss: deal.sl || undefined,
    takeProfit: deal.tp || undefined,
    openTime: deal.openTime,
    closeTime: deal.closeTime,
    durationMinutes,
    grossPnl: deal.grossPnl,
    commission: Math.abs(deal.commission),
    swap: deal.swap,
    netPnl: deal.netPnl,
    session: inferSession(new Date(isNaN(openMs) ? Date.now() : openMs)),
    setupTags: ['MT5:LiveTerminal', account.propFirmData ? `Prop:${account.propFirmData.firmName}` : `Broker:${account.broker}`],
    mistakeTags: [],
    notes: deal.comment ? `MT5 Live Execution · ${deal.comment}` : 'MT5 Live Terminal Auto-Journaled Trade'
  };
}

function buildUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}${path}`;
}

async function fetchJsonWithFriendlyError(url: string, init?: RequestInit): Promise<any> {
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { message: text };
    }
    if (!res.ok) {
      throw new Error(json?.detail || json?.message || json?.error || `HTTP ${res.status}`);
    }
    return json;
  } catch (err: any) {
    const msg = err?.message || '';
    const isNetwork = err?.name === 'TypeError' || /Failed to fetch|Load failed|NetworkError/i.test(msg);
    if (isNetwork) {
      throw new Error(
        `Unable to reach endpoint (${url}). Verify the Local MT5 Bridge is running (python3 scripts/mt5_bridge_server.py) or configure a CORS proxy for MetaApi Cloud.`
      );
    }
    throw err;
  }
}

function getMetaApiBaseUrls(proxyUrl?: string): { provisioning: string; client: string; marketData: string } {
  if (proxyUrl && proxyUrl.trim()) {
    const p = proxyUrl.trim().replace(/\/+$/, '');
    return {
      provisioning: `${p}/provisioning`,
      client: `${p}/client`,
      marketData: `${p}/market-data`
    };
  }
  return {
    provisioning: 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai',
    client: 'https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai',
    marketData: 'https://mt-market-data-client-api-v1.agiliumtrade.agiliumtrade.ai'
  };
}

/**
 * Connect and authenticate to MT5 account
 */
export async function connectMt5Session(config: Mt5ConnectionConfig): Promise<{ account: Mt5AccountTelemetry; metaApiAccountId?: string }> {
  if (config.mode === 'local-bridge') {
    const res = await fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, '/api/mt5/connect'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        login: Number(config.login.trim()),
        password: config.password,
        server: config.server.trim()
      })
    });
    return { account: res.account };
  }

  // MetaApi Cloud mode
  const token = config.metaApiToken?.trim();
  if (!token) {
    throw new Error('MetaApi Cloud Token is required for Cloud mode, or switch to Local MT5 Bridge.');
  }

  const bases = getMetaApiBaseUrls(config.proxyUrl);
  const headers = {
    'auth-token': token,
    'Content-Type': 'application/json'
  };

  let accountId = config.metaApiAccountId?.trim();
  if (!accountId) {
    // Check existing provisioned accounts first
    const existingList = await fetchJsonWithFriendlyError(`${bases.provisioning}/users/current/accounts`, {
      headers: { 'auth-token': token }
    });
    if (Array.isArray(existingList)) {
      const matched = existingList.find(
        (a: any) => String(a.login) === config.login.trim() && String(a.server).toLowerCase() === config.server.trim().toLowerCase()
      );
      if (matched) accountId = matched._id || matched.id;
    }

    if (!accountId) {
      const prov = await fetchJsonWithFriendlyError(`${bases.provisioning}/users/current/accounts`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: `${config.broker} MT5 (${config.login})`,
          login: config.login.trim(),
          password: config.password,
          server: config.server.trim(),
          platform: 'mt5',
          magic: 0,
          type: 'cloud'
        })
      });
      accountId = prov.id || prov._id;
    }
  }

  if (!accountId) {
    throw new Error('Could not resolve MetaApi account ID.');
  }

  const info = await fetchJsonWithFriendlyError(
    `${bases.client}/users/current/accounts/${accountId}/account-information`,
    { headers: { 'auth-token': token } }
  );

  return {
    metaApiAccountId: accountId,
    account: {
      login: String(info.login || config.login),
      server: String(info.server || config.server),
      name: String(info.name || `${config.broker} Trader`),
      company: String(info.broker || config.broker),
      currency: String(info.currency || 'USD'),
      balance: Number(info.balance) || 0,
      equity: Number(info.equity) || Number(info.balance) || 0,
      profit: (Number(info.equity) || 0) - (Number(info.balance) || 0),
      margin: Number(info.margin) || 0,
      marginFree: Number(info.freeMargin) || 0,
      marginLevel: Number(info.marginLevel) || 0,
      leverage: Number(info.leverage) || 100,
      connected: true,
      tradeAllowed: info.tradeAllowed !== false
    }
  };
}

/**
 * Fetch live snapshot: account equity, ticks, open positions, pending orders, and recent closed deals
 */
export async function fetchMt5Snapshot(
  config: Mt5ConnectionConfig,
  watchlistSymbols: string[]
): Promise<Mt5TerminalSnapshot> {
  if (config.mode === 'local-bridge') {
    const symsParam = encodeURIComponent(watchlistSymbols.join(','));
    return fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, `/api/mt5/state?symbols=${symsParam}`));
  }

  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  if (!token || !accountId) {
    throw new Error('MetaApi session is not initialized. Reconnect your MT5 account.');
  }

  const bases = getMetaApiBaseUrls(config.proxyUrl);
  const headers = { 'auth-token': token };

  const now = new Date();
  const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [info, positionsRaw, ordersRaw, dealsRaw] = await Promise.all([
    fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/account-information`, { headers }),
    fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/positions`, { headers }).catch(() => []),
    fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/orders`, { headers }).catch(() => []),
    fetchJsonWithFriendlyError(
      `${bases.client}/users/current/accounts/${accountId}/history-deals/time/${past.toISOString()}/${now.toISOString()}`,
      { headers }
    ).catch(() => [])
  ]);

  const positions: Mt5OpenPosition[] = Array.isArray(positionsRaw)
    ? positionsRaw.map((p: any) => ({
        ticket: String(p.id),
        symbol: String(p.symbol).toUpperCase(),
        type: p.type === 'POSITION_TYPE_BUY' ? 'BUY' : 'SELL',
        volume: Number(p.volume) || 0.01,
        openPrice: Number(p.openPrice) || 0,
        currentPrice: Number(p.currentPrice) || Number(p.openPrice) || 0,
        sl: p.stopLoss ? Number(p.stopLoss) : undefined,
        tp: p.takeProfit ? Number(p.takeProfit) : undefined,
        profit: Number(p.profit) || 0,
        swap: Number(p.swap) || 0,
        commission: Number(p.commission) || 0,
        openTime: p.time || new Date().toISOString(),
        comment: p.comment
      }))
    : [];

  const orders: Mt5PendingOrder[] = Array.isArray(ordersRaw)
    ? ordersRaw.map((o: any) => ({
        ticket: String(o.id),
        symbol: String(o.symbol).toUpperCase(),
        type: o.type === 'ORDER_TYPE_BUY_LIMIT'
          ? 'BUY_LIMIT'
          : o.type === 'ORDER_TYPE_SELL_LIMIT'
          ? 'SELL_LIMIT'
          : o.type === 'ORDER_TYPE_BUY_STOP'
          ? 'BUY_STOP'
          : 'SELL_STOP',
        volume: Number(o.volume) || 0.01,
        openPrice: Number(o.openPrice) || 0,
        sl: o.stopLoss ? Number(o.stopLoss) : undefined,
        tp: o.takeProfit ? Number(o.takeProfit) : undefined,
        createdAt: o.time || new Date().toISOString(),
        comment: o.comment
      }))
    : [];

  // Reconstruct closed positions from MetaApi deals grouped by positionId
  const byPos = new Map<string, { entry?: any; exit?: any; profit: number; commission: number; swap: number }>();
  if (Array.isArray(dealsRaw)) {
    for (const d of dealsRaw) {
      if (d.type !== 'DEAL_TYPE_BUY' && d.type !== 'DEAL_TYPE_SELL') continue;
      const posKey = String(d.positionId || d.id);
      const bucket = byPos.get(posKey) || { profit: 0, commission: 0, swap: 0 };
      if (d.entryType === 'DEAL_ENTRY_IN') bucket.entry = d;
      if (d.entryType === 'DEAL_ENTRY_OUT' || d.entryType === 'DEAL_ENTRY_OUT_BY') bucket.exit = d;
      bucket.profit += Number(d.profit) || 0;
      bucket.commission += Number(d.commission) || 0;
      bucket.swap += Number(d.swap) || 0;
      byPos.set(posKey, bucket);
    }
  }

  const closedDeals: Mt5ClosedDealRecord[] = [];
  byPos.forEach((bucket, posId) => {
    if (!bucket.exit) return;
    const entry = bucket.entry || bucket.exit;
    const dir: Direction = entry.type === 'DEAL_TYPE_BUY' ? 'BUY' : 'SELL';
    closedDeals.push({
      positionId: posId,
      ticket: String(bucket.exit.id || posId),
      symbol: String(bucket.exit.symbol || entry.symbol || 'XAUUSD').toUpperCase(),
      direction: dir,
      volume: Number(bucket.exit.volume || entry.volume) || 0.01,
      entryPrice: Number(entry.price) || 0,
      exitPrice: Number(bucket.exit.price) || 0,
      openTime: entry.time || bucket.exit.time,
      closeTime: bucket.exit.time,
      grossPnl: bucket.profit,
      commission: bucket.commission,
      swap: bucket.swap,
      netPnl: bucket.profit + bucket.commission + bucket.swap,
      comment: bucket.exit.comment || entry.comment
    });
  });

  // Fetch quotes for watchlist (best-effort)
  const quoteResults = await Promise.all(
    watchlistSymbols.slice(0, 6).map(async sym => {
      try {
        const q = await fetchJsonWithFriendlyError(
          `${bases.client}/users/current/accounts/${accountId}/symbols/${encodeURIComponent(sym)}/current-price`,
          { headers }
        );
        const bid = Number(q.bid) || 0;
        const ask = Number(q.ask) || bid;
        return {
          symbol: sym,
          bid,
          ask,
          spreadPoints: Math.round((ask - bid) * (sym.includes('JPY') ? 1000 : sym.includes('XAU') ? 100 : 100000)),
          digits: sym.includes('JPY') ? 3 : sym.includes('XAU') ? 2 : 5,
          time: q.time || new Date().toISOString()
        } as Mt5TickQuote;
      } catch {
        return null;
      }
    })
  );

  return {
    metaApiAccountId: accountId,
    account: {
      login: String(info.login || config.login),
      server: String(info.server || config.server),
      name: String(info.name || `${config.broker} Trader`),
      company: String(info.broker || config.broker),
      currency: String(info.currency || 'USD'),
      balance: Number(info.balance) || 0,
      equity: Number(info.equity) || Number(info.balance) || 0,
      profit: (Number(info.equity) || 0) - (Number(info.balance) || 0),
      margin: Number(info.margin) || 0,
      marginFree: Number(info.freeMargin) || 0,
      marginLevel: Number(info.marginLevel) || 0,
      leverage: Number(info.leverage) || 100,
      connected: true,
      tradeAllowed: info.tradeAllowed !== false
    },
    quotes: quoteResults.filter((x): x is Mt5TickQuote => x !== null),
    positions,
    orders,
    closedDeals,
    symbols: watchlistSymbols
  };
}

/**
 * Fetch broker chart candles directly from MT5
 */
export async function fetchMt5Candles(
  config: Mt5ConnectionConfig,
  symbol: string,
  timeframe: string = 'M15',
  count: number = 200
): Promise<Mt5CandleBar[]> {
  if (config.mode === 'local-bridge') {
    const res = await fetchJsonWithFriendlyError(
      buildUrl(config.bridgeUrl, `/api/mt5/candles?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}&count=${count}`)
    );
    return Array.isArray(res.candles) ? res.candles : [];
  }

  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  if (!token || !accountId) return [];
  const bases = getMetaApiBaseUrls(config.proxyUrl);
  const tfMap: Record<string, string> = { M1: '1m', M5: '5m', M15: '15m', H1: '1h', H4: '4h', D1: '1d' };
  const tf = tfMap[timeframe] || '15m';

  const res = await fetchJsonWithFriendlyError(
    `${bases.marketData}/users/current/accounts/${accountId}/historical-market-data/symbols/${encodeURIComponent(symbol)}/timeframes/${tf}/candles?limit=${count}`,
    { headers: { 'auth-token': token } }
  );
  if (!Array.isArray(res)) return [];
  return res.map((c: any) => ({
    time: Math.floor(Date.parse(c.time) / 1000),
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
    volume: Number(c.tickVolume) || 0
  }));
}

/**
 * Execute Market or Pending Order on MT5
 */
export async function placeMt5Order(config: Mt5ConnectionConfig, order: Mt5OrderPayload): Promise<any> {
  if (config.mode === 'local-bridge') {
    return fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, '/api/mt5/order'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order)
    });
  }

  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  if (!token || !accountId) throw new Error('MetaApi connection not initialized.');
  const bases = getMetaApiBaseUrls(config.proxyUrl);

  const actionTypeMap: Record<Mt5OrderPayload['orderType'], string> = {
    MARKET_BUY: 'ORDER_TYPE_BUY',
    MARKET_SELL: 'ORDER_TYPE_SELL',
    BUY_LIMIT: 'ORDER_TYPE_BUY_LIMIT',
    SELL_LIMIT: 'ORDER_TYPE_SELL_LIMIT',
    BUY_STOP: 'ORDER_TYPE_BUY_STOP',
    SELL_STOP: 'ORDER_TYPE_SELL_STOP'
  };

  return fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/trade`, {
    method: 'POST',
    headers: { 'auth-token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actionType: actionTypeMap[order.orderType],
      symbol: order.symbol,
      volume: order.volume,
      openPrice: order.price,
      stopLoss: order.sl || undefined,
      takeProfit: order.tp || undefined,
      comment: order.comment || 'TraderZone MT5'
    })
  });
}

export async function modifyMt5Position(
  config: Mt5ConnectionConfig,
  ticket: string,
  sl?: number,
  tp?: number
): Promise<any> {
  if (config.mode === 'local-bridge') {
    return fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, '/api/mt5/position/modify'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket, sl: sl || 0, tp: tp || 0 })
    });
  }
  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  const bases = getMetaApiBaseUrls(config.proxyUrl);
  return fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/trade`, {
    method: 'POST',
    headers: { 'auth-token': token || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actionType: 'POSITION_MODIFY',
      positionId: ticket,
      stopLoss: sl || undefined,
      takeProfit: tp || undefined
    })
  });
}

export async function closeMt5Position(
  config: Mt5ConnectionConfig,
  ticket: string,
  volume?: number
): Promise<any> {
  if (config.mode === 'local-bridge') {
    return fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, '/api/mt5/position/close'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket, volume })
    });
  }
  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  const bases = getMetaApiBaseUrls(config.proxyUrl);
  return fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/trade`, {
    method: 'POST',
    headers: { 'auth-token': token || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actionType: volume ? 'POSITION_PARTIAL' : 'POSITION_CLOSE_ID',
      positionId: ticket,
      volume
    })
  });
}

export async function cancelMt5Order(config: Mt5ConnectionConfig, ticket: string): Promise<any> {
  if (config.mode === 'local-bridge') {
    return fetchJsonWithFriendlyError(buildUrl(config.bridgeUrl, '/api/mt5/order/cancel'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket })
    });
  }
  const token = config.metaApiToken?.trim();
  const accountId = config.metaApiAccountId?.trim();
  const bases = getMetaApiBaseUrls(config.proxyUrl);
  return fetchJsonWithFriendlyError(`${bases.client}/users/current/accounts/${accountId}/trade`, {
    method: 'POST',
    headers: { 'auth-token': token || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actionType: 'ORDER_CANCEL',
      orderId: ticket
    })
  });
}
