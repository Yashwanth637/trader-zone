import { KLineChartPro } from '@simahfud/klinecharts-pro';

export interface DrawingPointSnapshot {
  timestamp?: number;
  dataIndex?: number;
  value?: number;
}

export interface DrawingSnapshot {
  name: string;
  id?: string;
  groupId?: string;
  lock?: boolean;
  visible?: boolean;
  mode?: string;
  points: DrawingPointSnapshot[];
  styles?: Record<string, any>;
  extendData?: any;
}

interface TickerHistory {
  past: DrawingSnapshot[][];
  present: DrawingSnapshot[];
  presentJson: string;
  future: DrawingSnapshot[][];
}

const MAX_HISTORY_STEPS = 80;

function safeClone<T>(value: T): T {
  if (value === null || value === undefined) return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (_) {
    if (Array.isArray(value)) {
      return value.map((item) => safeClone(item)) as unknown as T;
    }
    if (typeof value === 'object') {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(value as Record<string, any>)) {
        if (k === 'klineData' || k === '_bindingChart' || typeof v === 'function') continue;
        try {
          out[k] = JSON.parse(JSON.stringify(v));
        } catch (_) {}
      }
      return out as T;
    }
    return value;
  }
}

function serializeOverlayInstance(inst: any): DrawingSnapshot {
  const points: DrawingPointSnapshot[] = Array.isArray(inst.points)
    ? inst.points.map((pt: any) => {
        const clean: DrawingPointSnapshot = {};
        if (typeof pt?.timestamp === 'number') clean.timestamp = pt.timestamp;
        if (typeof pt?.dataIndex === 'number') clean.dataIndex = pt.dataIndex;
        if (typeof pt?.value === 'number') clean.value = pt.value;
        return clean;
      })
    : [];

  let cleanExtend: any;
  if (inst.extendData !== undefined) {
    if (typeof inst.extendData === 'object' && inst.extendData !== null && 'klineData' in inst.extendData) {
      const { klineData: _omit, ...rest } = inst.extendData;
      cleanExtend = Object.keys(rest).length > 0 ? safeClone(rest) : undefined;
    } else {
      cleanExtend = safeClone(inst.extendData);
    }
  }

  return {
    name: inst.name,
    id: inst.id,
    groupId: inst.groupId,
    lock: Boolean(inst.lock),
    visible: inst.visible !== false,
    mode: inst.mode,
    points,
    styles: inst.styles && Object.keys(inst.styles).length > 0 ? safeClone(inst.styles) : undefined,
    extendData: cleanExtend
  };
}

function readCompletedDrawings(widget: any): DrawingSnapshot[] {
  try {
    const overlayStore = widget?._chartStore?.getOverlayStore?.();
    const instances: any[] = overlayStore?.getInstances?.() || [];
    return instances
      .filter((inst) => inst && (typeof inst.isDrawing !== 'function' || !inst.isDrawing()))
      .map(serializeOverlayInstance);
  } catch (_) {
    return [];
  }
}

/**
 * Per-chart drawing history controller that mirrors TradingView's Ctrl+Z / Ctrl+Y
 * behavior across all drawing types (creation, moving, handle resizing, locking,
 * visibility, styling, deletion, and clear all).
 */
export class DrawingHistoryController {
  private chart: KLineChartPro;
  private widget: any;
  private historyByTicker = new Map<string, TickerHistory>();
  private activeTicker: string;
  private isRestoring = false;
  private isBulkOp = false;
  private microtaskEpoch = 0;
  private pendingScheduled = false;
  private destroyed = false;

  private origCreateOverlay: ((...args: any[]) => any) | null = null;
  private origOverrideOverlay: ((...args: any[]) => any) | null = null;
  private origRemoveOverlay: ((...args: any[]) => any) | null = null;

  private cachedRightClick: ((event: any) => boolean) | undefined;
  private cachedOnSelected: ((event: any) => boolean) | undefined;
  private onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;

  constructor(
    chart: KLineChartPro,
    widget: any,
    onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void
  ) {
    this.chart = chart;
    this.widget = widget;
    this.onHistoryChange = onHistoryChange;
    this.activeTicker = this.getTicker();

    const initial = readCompletedDrawings(widget);
    this.historyByTicker.set(this.activeTicker, {
      past: [],
      present: initial,
      presentJson: JSON.stringify(initial),
      future: []
    });

    this.patchExistingOverlays();
    this.installWidgetHooks();
    this.emitChange();
  }

  private getTicker(): string {
    try {
      return this.chart.getSymbol?.()?.ticker || 'DEFAULT';
    } catch (_) {
      return 'DEFAULT';
    }
  }

  private getOrCreateHistory(ticker: string): TickerHistory {
    let entry = this.historyByTicker.get(ticker);
    if (!entry) {
      const current = readCompletedDrawings(this.widget);
      entry = {
        past: [],
        present: current,
        presentJson: JSON.stringify(current),
        future: []
      };
      this.historyByTicker.set(ticker, entry);
    }
    return entry;
  }

  private emitChange(): void {
    const entry = this.historyByTicker.get(this.activeTicker);
    if (this.onHistoryChange && entry) {
      this.onHistoryChange(entry.past.length > 0, entry.future.length > 0);
    }
  }

  private syncChartStorage(): void {
    try {
      (this.chart as any)?.syncDrawings?.();
    } catch (_) {}
  }

  private wrapOverlayCallbacks(target: any): any {
    if (!target || typeof target !== 'object') return target;
    if (target.__tzHistoryWrapped) return target;

    if (typeof target.onRightClick === 'function' && !this.cachedRightClick) {
      this.cachedRightClick = target.onRightClick;
    }
    if (typeof target.onSelected === 'function' && !this.cachedOnSelected) {
      this.cachedOnSelected = target.onSelected;
    }

    const origOnDrawEnd = target.onDrawEnd;
    const origOnPressedMoveEnd = target.onPressedMoveEnd;
    const origOnRemoved = target.onRemoved;

    target.onDrawEnd = (event: any) => {
      try {
        origOnDrawEnd?.(event);
      } finally {
        if (!this.isRestoring && !this.destroyed) {
          this.commitSnapshot();
          this.syncChartStorage();
        }
      }
    };

    target.onPressedMoveEnd = (event: any) => {
      try {
        origOnPressedMoveEnd?.(event);
      } finally {
        if (!this.isRestoring && !this.destroyed) {
          this.commitSnapshot();
          this.syncChartStorage();
        }
      }
    };

    target.onRemoved = (event: any) => {
      try {
        origOnRemoved?.(event);
      } finally {
        if (!this.isRestoring && !this.isBulkOp && !this.destroyed) {
          this.scheduleCommitSnapshot();
        }
      }
    };

    Object.defineProperty(target, '__tzHistoryWrapped', {
      value: true,
      enumerable: false,
      configurable: true
    });

    return target;
  }

  private patchExistingOverlays(): void {
    try {
      const overlayStore = this.widget?._chartStore?.getOverlayStore?.();
      const instances: any[] = overlayStore?.getInstances?.() || [];
      for (const inst of instances) {
        if (!inst) continue;
        if (typeof inst.onRightClick === 'function' && !this.cachedRightClick) {
          this.cachedRightClick = inst.onRightClick;
        }
        if (typeof inst.onSelected === 'function' && !this.cachedOnSelected) {
          this.cachedOnSelected = inst.onSelected;
        }
        if (!inst.__tzHistoryWrapped) {
          const origEnd = inst.onDrawEnd;
          const origMoveEnd = inst.onPressedMoveEnd;
          const origRemoved = inst.onRemoved;

          inst.setOnDrawEndCallback?.((event: any) => {
            try { origEnd?.(event); } finally {
              if (!this.isRestoring && !this.destroyed) {
                this.commitSnapshot();
                this.syncChartStorage();
              }
            }
          });
          inst.setOnPressedMoveEndCallback?.((event: any) => {
            try { origMoveEnd?.(event); } finally {
              if (!this.isRestoring && !this.destroyed) {
                this.commitSnapshot();
                this.syncChartStorage();
              }
            }
          });
          inst.setOnRemovedCallback?.((event: any) => {
            try { origRemoved?.(event); } finally {
              if (!this.isRestoring && !this.isBulkOp && !this.destroyed) {
                this.scheduleCommitSnapshot();
              }
            }
          });
          Object.defineProperty(inst, '__tzHistoryWrapped', {
            value: true,
            enumerable: false,
            configurable: true
          });
        }
      }
    } catch (_) {}
  }

  private installWidgetHooks(): void {
    if (!this.widget || this.widget.__tzHistoryHooked) return;

    this.origCreateOverlay = this.widget.createOverlay?.bind(this.widget) ?? null;
    this.origOverrideOverlay = this.widget.overrideOverlay?.bind(this.widget) ?? null;
    this.origRemoveOverlay = this.widget.removeOverlay?.bind(this.widget) ?? null;

    if (this.origCreateOverlay) {
      this.widget.createOverlay = (value: any, paneId?: string) => {
        const normalizeOne = (item: any) => {
          const obj = typeof item === 'string' ? { name: item } : { ...item };
          return this.wrapOverlayCallbacks(obj);
        };
        const wrapped = Array.isArray(value) ? value.map(normalizeOne) : normalizeOne(value);
        const result = this.origCreateOverlay!(wrapped, paneId);
        if (!this.isRestoring && !this.isBulkOp && !this.destroyed) {
          // Immediately commit pre-populated single-step overlays (e.g. Opt+H, Opt+V, templates)
          this.commitSnapshot();
          this.syncChartStorage();
        }
        return result;
      };
    }

    if (this.origOverrideOverlay) {
      this.widget.overrideOverlay = (overlay: any) => {
        const result = this.origOverrideOverlay!(overlay);
        if (!this.isRestoring && !this.isBulkOp && !this.destroyed) {
          this.scheduleCommitSnapshot();
        }
        return result;
      };
    }

    if (this.origRemoveOverlay) {
      this.widget.removeOverlay = (remove?: any) => {
        const prevBulk = this.isBulkOp;
        this.isBulkOp = true;
        try {
          return this.origRemoveOverlay!(remove);
        } finally {
          this.isBulkOp = prevBulk;
          if (!this.isRestoring && !prevBulk && !this.destroyed) {
            this.commitSnapshot();
            this.syncChartStorage();
          }
        }
      };
    }

    Object.defineProperty(this.widget, '__tzHistoryHooked', {
      value: true,
      enumerable: false,
      configurable: true
    });
  }

  /**
   * Captures current completed drawings and records a history transition if changed.
   */
  public commitSnapshot(): void {
    if (this.isRestoring || this.destroyed) return;

    const ticker = this.getTicker();
    const current = readCompletedDrawings(this.widget);
    const currentJson = JSON.stringify(current);

    if (ticker !== this.activeTicker) {
      // Symbol switched: treat loaded overlays as baseline for the new symbol
      this.activeTicker = ticker;
      const entry = this.historyByTicker.get(ticker);
      if (!entry) {
        this.historyByTicker.set(ticker, {
          past: [],
          present: current,
          presentJson: currentJson,
          future: []
        });
      } else {
        entry.present = current;
        entry.presentJson = currentJson;
      }
      this.emitChange();
      return;
    }

    const entry = this.getOrCreateHistory(ticker);
    if (currentJson === entry.presentJson) {
      return;
    }

    entry.past.push(safeClone(entry.present));
    if (entry.past.length > MAX_HISTORY_STEPS) {
      entry.past.shift();
    }
    entry.present = current;
    entry.presentJson = currentJson;
    entry.future = [];
    this.emitChange();
  }

  private scheduleCommitSnapshot(): void {
    if (this.isRestoring || this.destroyed || this.pendingScheduled) return;
    this.pendingScheduled = true;
    const epoch = this.microtaskEpoch;
    queueMicrotask(() => {
      this.pendingScheduled = false;
      if (epoch !== this.microtaskEpoch || this.isRestoring || this.destroyed) return;
      this.commitSnapshot();
      this.syncChartStorage();
    });
  }

  public syncBaselineForCurrentSymbol(): void {
    if (this.isRestoring || this.destroyed) return;
    const ticker = this.getTicker();
    this.activeTicker = ticker;
    const current = readCompletedDrawings(this.widget);
    const currentJson = JSON.stringify(current);
    const existing = this.historyByTicker.get(ticker);
    if (!existing) {
      this.historyByTicker.set(ticker, {
        past: [],
        present: current,
        presentJson: currentJson,
        future: []
      });
    } else if (existing.past.length === 0 && existing.future.length === 0) {
      existing.present = current;
      existing.presentJson = currentJson;
    }
    this.emitChange();
  }

  private applySnapshot(ticker: string, snapshot: DrawingSnapshot[]): void {
    this.isRestoring = true;
    this.isBulkOp = true;
    this.microtaskEpoch++;
    this.pendingScheduled = false;

    const cloned = safeClone(snapshot);
    try {
      if (typeof this.chart.setDrawings === 'function') {
        this.chart.setDrawings(ticker, cloned);
      } else {
        this.origRemoveOverlay?.();
        cloned.forEach((item) => {
          this.widget.createOverlay?.(item);
        });
      }
      this.patchExistingOverlays();
    } finally {
      this.isBulkOp = false;
      this.isRestoring = false;
    }
  }

  public undo(): boolean {
    const ticker = this.getTicker();
    this.activeTicker = ticker;
    const entry = this.getOrCreateHistory(ticker);
    if (entry.past.length === 0) return false;

    const prevSnapshot = entry.past.pop()!;
    entry.future.push(safeClone(entry.present));
    entry.present = safeClone(prevSnapshot);
    entry.presentJson = JSON.stringify(prevSnapshot);

    this.applySnapshot(ticker, prevSnapshot);
    this.emitChange();
    return true;
  }

  public redo(): boolean {
    const ticker = this.getTicker();
    this.activeTicker = ticker;
    const entry = this.getOrCreateHistory(ticker);
    if (entry.future.length === 0) return false;

    const nextSnapshot = entry.future.pop()!;
    entry.past.push(safeClone(entry.present));
    entry.present = safeClone(nextSnapshot);
    entry.presentJson = JSON.stringify(nextSnapshot);

    this.applySnapshot(ticker, nextSnapshot);
    this.emitChange();
    return true;
  }

  public canUndo(): boolean {
    return (this.historyByTicker.get(this.getTicker())?.past.length ?? 0) > 0;
  }

  public canRedo(): boolean {
    return (this.historyByTicker.get(this.getTicker())?.future.length ?? 0) > 0;
  }

  public getDefaultCallbacks(): {
    onRightClick?: (e: any) => boolean;
    onSelected?: (e: any) => boolean;
  } {
    return {
      onRightClick: this.cachedRightClick,
      onSelected: this.cachedOnSelected
    };
  }

  public destroy(): void {
    this.destroyed = true;
    this.microtaskEpoch++;
    if (this.widget) {
      if (this.origCreateOverlay) this.widget.createOverlay = this.origCreateOverlay;
      if (this.origOverrideOverlay) this.widget.overrideOverlay = this.origOverrideOverlay;
      if (this.origRemoveOverlay) this.widget.removeOverlay = this.origRemoveOverlay;
      try {
        delete this.widget.__tzHistoryHooked;
      } catch (_) {}
    }
  }
}
