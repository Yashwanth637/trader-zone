"""
TraderZone Local MT5 Bridge Server
----------------------------------
Connects your browser Web Terminal (even when hosted on GitHub Pages) to a real
local MetaTrader 5 Desktop terminal using MetaQuotes' official Python `MetaTrader5` API.

Requirements (Windows / Wine / Parallels / VM with MT5 Terminal installed):
    pip install fastapi uvicorn MetaTrader5 pydantic

Run:
    python3 scripts/mt5_bridge_server.py
"""

from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional
import os

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

try:
    import MetaTrader5 as mt5
except ImportError as exc:
    raise SystemExit(
        "MetaTrader5 Python package is not installed. Run: pip install MetaTrader5 fastapi uvicorn pydantic"
    ) from exc


app = FastAPI(title="TraderZone MT5 Bridge", version="1.0.0")

# Allow localhost dev and GitHub Pages origin to reach local MT5 bridge
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ConnectRequest(BaseModel):
    login: int
    password: str
    server: str
    path: Optional[str] = None


class OrderRequest(BaseModel):
    symbol: str
    orderType: str  # MARKET_BUY | MARKET_SELL | BUY_LIMIT | SELL_LIMIT | BUY_STOP | SELL_STOP
    volume: float
    price: Optional[float] = None
    sl: Optional[float] = None
    tp: Optional[float] = None
    comment: Optional[str] = "TraderZone MT5"


class ModifyPositionRequest(BaseModel):
    ticket: str
    sl: float = 0.0
    tp: float = 0.0


class ClosePositionRequest(BaseModel):
    ticket: str
    volume: Optional[float] = None


class CancelOrderRequest(BaseModel):
    ticket: str


TIMEFRAME_MAP = {
    "M1": mt5.TIMEFRAME_M1,
    "M5": mt5.TIMEFRAME_M5,
    "M15": mt5.TIMEFRAME_M15,
    "H1": mt5.TIMEFRAME_H1,
    "H4": mt5.TIMEFRAME_H4,
    "D1": mt5.TIMEFRAME_D1,
}


def ensure_initialized() -> None:
    if mt5.terminal_info() is None:
        ok = mt5.initialize()
        if not ok:
            raise HTTPException(status_code=503, detail=f"MT5 terminal init failed: {mt5.last_error()}")


def serialize_account() -> Dict:
    info = mt5.account_info()
    if info is None:
        raise HTTPException(status_code=401, detail=f"Not logged into MT5 account: {mt5.last_error()}")
    term = mt5.terminal_info()
    return {
        "login": str(info.login),
        "server": str(info.server),
        "name": str(info.name),
        "company": str(info.company),
        "currency": str(info.currency),
        "balance": float(info.balance),
        "equity": float(info.equity),
        "profit": float(info.profit),
        "margin": float(info.margin),
        "marginFree": float(info.margin_free),
        "marginLevel": float(info.margin_level),
        "leverage": int(info.leverage),
        "connected": bool(term.connected) if term else True,
        "tradeAllowed": bool(info.trade_allowed),
    }


def to_iso(ts: int) -> str:
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()


@app.get("/health")
def health() -> Dict:
    return {"status": "ok", "mt5Initialized": mt5.terminal_info() is not None}


@app.post("/api/mt5/connect")
def connect_mt5(req: ConnectRequest) -> Dict:
    init_kwargs = {"login": req.login, "password": req.password, "server": req.server}
    if req.path:
        ok = mt5.initialize(path=req.path, **init_kwargs)
    else:
        ok = mt5.initialize(**init_kwargs)
        if not ok:
            ok = mt5.initialize() and mt5.login(req.login, password=req.password, server=req.server)
    if not ok:
        raise HTTPException(status_code=401, detail=f"MT5 Login Failed: {mt5.last_error()}")
    return {"account": serialize_account()}


@app.get("/api/mt5/state")
def get_state(symbols: str = Query("EURUSD,GBPUSD,XAUUSD,USDJPY,BTCUSD")) -> Dict:
    ensure_initialized()
    account = serialize_account()

    req_symbols = [s.strip().upper() for s in symbols.split(",") if s.strip()]
    quotes: List[Dict] = []
    for sym in req_symbols:
        mt5.symbol_select(sym, True)
        tick = mt5.symbol_info_tick(sym)
        sym_info = mt5.symbol_info(sym)
        if tick and sym_info:
            point = sym_info.point or 0.0001
            quotes.append({
                "symbol": sym,
                "bid": float(tick.bid),
                "ask": float(tick.ask),
                "spreadPoints": int(round((tick.ask - tick.bid) / point)) if point else 0,
                "digits": int(sym_info.digits),
                "time": to_iso(int(tick.time)),
            })

    raw_positions = mt5.positions_get() or ()
    positions = [
        {
            "ticket": str(p.ticket),
            "symbol": str(p.symbol).upper(),
            "type": "BUY" if p.type == mt5.POSITION_TYPE_BUY else "SELL",
            "volume": float(p.volume),
            "openPrice": float(p.price_open),
            "currentPrice": float(p.price_current),
            "sl": float(p.sl) if p.sl > 0 else None,
            "tp": float(p.tp) if p.tp > 0 else None,
            "profit": float(p.profit),
            "swap": float(p.swap),
            "commission": 0.0,
            "openTime": to_iso(int(p.time)),
            "comment": p.comment,
        }
        for p in raw_positions
    ]

    raw_orders = mt5.orders_get() or ()
    order_type_names = {
        mt5.ORDER_TYPE_BUY_LIMIT: "BUY_LIMIT",
        mt5.ORDER_TYPE_SELL_LIMIT: "SELL_LIMIT",
        mt5.ORDER_TYPE_BUY_STOP: "BUY_STOP",
        mt5.ORDER_TYPE_SELL_STOP: "SELL_STOP",
    }
    orders = [
        {
            "ticket": str(o.ticket),
            "symbol": str(o.symbol).upper(),
            "type": order_type_names.get(o.type, "BUY_LIMIT"),
            "volume": float(o.volume_initial),
            "openPrice": float(o.price_open),
            "sl": float(o.sl) if o.sl > 0 else None,
            "tp": float(o.tp) if o.tp > 0 else None,
            "createdAt": to_iso(int(o.time_setup)),
            "comment": o.comment,
        }
        for o in raw_orders
    ]

    now = datetime.now(timezone.utc)
    past = now - timedelta(days=30)
    raw_deals = mt5.history_deals_get(past, now) or ()

    grouped: Dict[str, Dict] = {}
    for d in raw_deals:
        if d.type not in (mt5.DEAL_TYPE_BUY, mt5.DEAL_TYPE_SELL):
            continue
        pos_id = str(d.position_id or d.ticket)
        bucket = grouped.setdefault(pos_id, {"entry": None, "exit": None, "profit": 0.0, "commission": 0.0, "swap": 0.0})
        if d.entry == mt5.DEAL_ENTRY_IN:
            bucket["entry"] = d
        elif d.entry in (mt5.DEAL_ENTRY_OUT, mt5.DEAL_ENTRY_OUT_BY):
            bucket["exit"] = d
        bucket["profit"] += float(d.profit)
        bucket["commission"] += float(d.commission)
        bucket["swap"] += float(d.swap)

    closed_deals = []
    for pos_id, b in grouped.items():
        if not b["exit"]:
            continue
        entry = b["entry"] or b["exit"]
        exit_d = b["exit"]
        closed_deals.append({
            "positionId": pos_id,
            "ticket": str(exit_d.ticket),
            "symbol": str(exit_d.symbol or entry.symbol).upper(),
            "direction": "BUY" if entry.type == mt5.DEAL_TYPE_BUY else "SELL",
            "volume": float(exit_d.volume),
            "entryPrice": float(entry.price),
            "exitPrice": float(exit_d.price),
            "openTime": to_iso(int(entry.time)),
            "closeTime": to_iso(int(exit_d.time)),
            "grossPnl": b["profit"],
            "commission": b["commission"],
            "swap": b["swap"],
            "netPnl": b["profit"] + b["commission"] + b["swap"],
            "comment": exit_d.comment or entry.comment,
        })

    all_syms = [s.name for s in (mt5.symbols_get() or []) if s.visible][:60]
    return {
        "account": account,
        "quotes": quotes,
        "positions": positions,
        "orders": orders,
        "closedDeals": closed_deals,
        "symbols": all_syms or req_symbols,
    }


@app.get("/api/mt5/candles")
def get_candles(symbol: str = "XAUUSD", timeframe: str = "M15", count: int = 200) -> Dict:
    ensure_initialized()
    sym = symbol.upper()
    mt5.symbol_select(sym, True)
    tf = TIMEFRAME_MAP.get(timeframe.upper(), mt5.TIMEFRAME_M15)
    rates = mt5.copy_rates_from_pos(sym, tf, 0, min(max(count, 10), 1000))
    if rates is None:
        raise HTTPException(status_code=400, detail=f"Failed to load candles for {sym}: {mt5.last_error()}")
    return {
        "candles": [
            {
                "time": int(r["time"]),
                "open": float(r["open"]),
                "high": float(r["high"]),
                "low": float(r["low"]),
                "close": float(r["close"]),
                "volume": float(r["tick_volume"]),
            }
            for r in rates
        ]
    }


@app.post("/api/mt5/order")
def place_order(req: OrderRequest) -> Dict:
    ensure_initialized()
    sym = req.symbol.upper()
    mt5.symbol_select(sym, True)
    tick = mt5.symbol_info_tick(sym)
    sym_info = mt5.symbol_info(sym)
    if tick is None or sym_info is None:
        raise HTTPException(status_code=400, detail=f"Symbol {sym} not available on MT5 server.")

    is_market = req.orderType in ("MARKET_BUY", "MARKET_SELL")
    type_map = {
        "MARKET_BUY": mt5.ORDER_TYPE_BUY,
        "MARKET_SELL": mt5.ORDER_TYPE_SELL,
        "BUY_LIMIT": mt5.ORDER_TYPE_BUY_LIMIT,
        "SELL_LIMIT": mt5.ORDER_TYPE_SELL_LIMIT,
        "BUY_STOP": mt5.ORDER_TYPE_BUY_STOP,
        "SELL_STOP": mt5.ORDER_TYPE_SELL_STOP,
    }
    order_type = type_map.get(req.orderType)
    if order_type is None:
        raise HTTPException(status_code=400, detail=f"Unsupported orderType: {req.orderType}")

    price = tick.ask if req.orderType == "MARKET_BUY" else tick.bid if req.orderType == "MARKET_SELL" else float(req.price or 0)
    if not is_market and price <= 0:
        raise HTTPException(status_code=400, detail="Pending orders require a valid trigger price.")

    request_payload = {
        "action": mt5.TRADE_ACTION_DEAL if is_market else mt5.TRADE_ACTION_PENDING,
        "symbol": sym,
        "volume": float(req.volume),
        "type": order_type,
        "price": price,
        "deviation": 20,
        "magic": 202612,
        "comment": (req.comment or "TraderZone MT5")[:31],
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC if (sym_info.filling_mode & 2) else mt5.ORDER_FILLING_FOK,
    }
    if req.sl:
        request_payload["sl"] = float(req.sl)
    if req.tp:
        request_payload["tp"] = float(req.tp)

    res = mt5.order_send(request_payload)
    if res is None or res.retcode != mt5.TRADE_RETCODE_DONE:
        detail = res.comment if res else str(mt5.last_error())
        raise HTTPException(status_code=400, detail=f"Order rejected ({getattr(res, 'retcode', 'ERR')}): {detail}")
    return {"retcode": res.retcode, "order": res.order, "deal": res.deal, "price": res.price}


@app.post("/api/mt5/position/modify")
def modify_position(req: ModifyPositionRequest) -> Dict:
    ensure_initialized()
    pos_list = mt5.positions_get(ticket=int(req.ticket))
    if not pos_list:
        raise HTTPException(status_code=404, detail=f"Position {req.ticket} not found")
    pos = pos_list[0]
    res = mt5.order_send({
        "action": mt5.TRADE_ACTION_SLTP,
        "position": pos.ticket,
        "symbol": pos.symbol,
        "sl": float(req.sl or 0.0),
        "tp": float(req.tp or 0.0),
    })
    if res is None or res.retcode != mt5.TRADE_RETCODE_DONE:
        raise HTTPException(status_code=400, detail=f"Modify failed: {getattr(res, 'comment', mt5.last_error())}")
    return {"retcode": res.retcode}


@app.post("/api/mt5/position/close")
def close_position(req: ClosePositionRequest) -> Dict:
    ensure_initialized()
    pos_list = mt5.positions_get(ticket=int(req.ticket))
    if not pos_list:
        raise HTTPException(status_code=404, detail=f"Position {req.ticket} not found")
    pos = pos_list[0]
    tick = mt5.symbol_info_tick(pos.symbol)
    sym_info = mt5.symbol_info(pos.symbol)
    close_type = mt5.ORDER_TYPE_SELL if pos.type == mt5.POSITION_TYPE_BUY else mt5.ORDER_TYPE_BUY
    close_price = tick.bid if pos.type == mt5.POSITION_TYPE_BUY else tick.ask
    vol = float(req.volume) if req.volume else float(pos.volume)

    res = mt5.order_send({
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": pos.symbol,
        "volume": vol,
        "type": close_type,
        "position": pos.ticket,
        "price": close_price,
        "deviation": 20,
        "magic": 202612,
        "comment": "TraderZone Close",
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC if (sym_info and (sym_info.filling_mode & 2)) else mt5.ORDER_FILLING_FOK,
    })
    if res is None or res.retcode != mt5.TRADE_RETCODE_DONE:
        raise HTTPException(status_code=400, detail=f"Close failed: {getattr(res, 'comment', mt5.last_error())}")
    return {"retcode": res.retcode, "deal": res.deal, "price": res.price}


@app.post("/api/mt5/order/cancel")
def cancel_order(req: CancelOrderRequest) -> Dict:
    ensure_initialized()
    res = mt5.order_send({
        "action": mt5.TRADE_ACTION_REMOVE,
        "order": int(req.ticket),
    })
    if res is None or res.retcode != mt5.TRADE_RETCODE_DONE:
        raise HTTPException(status_code=400, detail=f"Cancel failed: {getattr(res, 'comment', mt5.last_error())}")
    return {"retcode": res.retcode}


if __name__ == "__main__":
    port = int(os.environ.get("MT5_BRIDGE_PORT", "8765"))
    uvicorn.run(app, host="127.0.0.1", port=port)
