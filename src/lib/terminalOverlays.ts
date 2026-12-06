import { registerOverlay, OverlayTemplate } from 'klinecharts';
// Ensure klinecharts-pro registers its built-in overlays first so ours override cleanly
import '@simahfud/klinecharts-pro';

const activeChartWidgets = new Set<any>();

/**
 * Tracks mounted klinecharts widget instances so position overlays can
 * query live selection state inside `createPointFigures`.
 */
export function registerActiveChartWidget(widget: any): void {
  if (widget) {
    activeChartWidgets.add(widget);
  }
}

export function unregisterActiveChartWidget(widget: any): void {
  if (widget) {
    activeChartWidgets.delete(widget);
  }
}

function isOverlayClickedOrDrawing(overlay: any): boolean {
  if (!overlay) return false;
  try {
    if (typeof overlay.isDrawing === 'function' && overlay.isDrawing()) {
      return true;
    }
  } catch (_) {}

  for (const widget of activeChartWidgets) {
    try {
      const clickInfo = widget?._chartStore?.getOverlayStore?.()?.getClickInstanceInfo?.();
      if (
        clickInfo?.instance?.id === overlay.id &&
        clickInfo.figureType !== 0
      ) {
        return true;
      }
    } catch (_) {}
  }
  return false;
}

const BADGE_TEXT_STYLE = {
  color: '#ffffff',
  size: 11,
  family: 'Inter, sans-serif',
  weight: '700',
  paddingLeft: 6,
  paddingRight: 6,
  paddingTop: 3,
  paddingBottom: 3,
  borderRadius: 3
};

const PIPS_BADGE_STYLE = {
  color: '#ffffff',
  size: 11,
  family: 'Inter, sans-serif',
  weight: '600',
  backgroundColor: 'rgba(15, 23, 42, 0.88)',
  borderColor: 'rgba(255, 255, 255, 0.14)',
  paddingLeft: 6,
  paddingRight: 6,
  paddingTop: 3,
  paddingBottom: 3,
  borderRadius: 4
};

function createPositionOverlayTemplate(direction: 'long' | 'short'): OverlayTemplate {
  const isLong = direction === 'long';
  const entryColor = isLong ? '#2962ff' : '#e040fb';
  const entryBg = isLong ? 'rgba(41, 98, 255, 0.90)' : 'rgba(224, 64, 251, 0.90)';
  const rrBg = isLong ? 'rgba(41, 98, 255, 0.92)' : 'rgba(224, 64, 251, 0.92)';
  const labelPrefix = isLong ? 'LONG' : 'SHORT';

  return {
    name: isLong ? 'longPosition' : 'shortPosition',
    totalStep: 4, // 3 clicks: Entry, TP, SL
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: true,
    createPointFigures: ({ overlay, coordinates, bounding }) => {
      const count = coordinates.length;
      if (count === 0) return [];

      const entryY = coordinates[0].y;
      const startX = coordinates[0].x;
      const endX = count > 1 ? Math.max(startX + 20, coordinates[1].x) : startX + 150;

      const entryVal = overlay.points[0]?.value;
      const precision = (() => {
        const frac = (entryVal?.toString() || '').split('.')[1] || '';
        return Math.min(5, Math.max(2, frac.length));
      })();
      const pipFactor = precision >= 4 ? Math.pow(10, precision - 1) : 100;

      // Show values ONLY while actively placing the drawing OR when clicked/selected
      const showValues = isOverlayClickedOrDrawing(overlay);

      const figures: any[] = [];

      // Entry horizontal line (always visible)
      figures.push({
        type: 'line',
        attrs: { coordinates: [{ x: startX, y: entryY }, { x: endX, y: entryY }] },
        styles: { color: entryColor, size: 2 }
      });

      if (showValues && entryVal !== undefined) {
        figures.push({
          type: 'text',
          attrs: {
            x: startX + 8,
            y: entryY,
            text: `${labelPrefix}  Entry ${entryVal.toFixed(precision)}`,
            baseline: 'middle'
          },
          styles: { ...BADGE_TEXT_STYLE, backgroundColor: entryBg }
        });
      }

      if (count === 1) return figures;

      // Target Profit (TP) zone
      const tpY = coordinates[1].y;
      const tpVal = overlay.points[1]?.value;

      figures.push({
        type: 'polygon',
        attrs: {
          coordinates: [
            { x: startX, y: entryY },
            { x: endX, y: entryY },
            { x: endX, y: tpY },
            { x: startX, y: tpY }
          ]
        },
        styles: { style: 'fill', color: 'rgba(8, 153, 129, 0.16)' }
      });

      figures.push({
        type: 'line',
        attrs: { coordinates: [{ x: startX, y: tpY }, { x: endX, y: tpY }] },
        styles: { color: '#089981', size: 1.5, style: 'dashed', dashedValue: [5, 3] }
      });

      if (showValues && tpVal !== undefined && entryVal !== undefined) {
        const rawPips = (isLong ? tpVal - entryVal : entryVal - tpVal) * pipFactor;
        const absPips = Math.abs(rawPips);
        const pct = entryVal !== 0 ? Math.abs(((tpVal - entryVal) / entryVal) * 100) : 0;
        const sign = rawPips >= 0 ? '+' : '-';
        const tpInsideBaseline = tpY < entryY ? 'top' : 'bottom';
        const tpOffsetY = tpY < entryY ? tpY + 4 : tpY - 4;

        figures.push({
          type: 'text',
          attrs: {
            x: startX + 8,
            y: tpOffsetY,
            text: `TP ${tpVal.toFixed(precision)}`,
            baseline: tpInsideBaseline
          },
          styles: { ...BADGE_TEXT_STYLE, backgroundColor: 'rgba(8, 153, 129, 0.88)' }
        });

        if (Math.abs(tpY - entryY) >= 54) {
          figures.push({
            type: 'text',
            ignoreEvent: true,
            attrs: {
              x: startX + 8,
              y: (entryY + tpY) / 2,
              text: `${sign}${absPips.toFixed(1)} pips (${sign}${pct.toFixed(2)}%)`,
              baseline: 'middle'
            },
            styles: PIPS_BADGE_STYLE
          });
        }
      }

      if (count >= 3) {
        // Stop Loss (SL) zone
        const slY = coordinates[2].y;
        const slVal = overlay.points[2]?.value;

        figures.push({
          type: 'polygon',
          attrs: {
            coordinates: [
              { x: startX, y: entryY },
              { x: endX, y: entryY },
              { x: endX, y: slY },
              { x: startX, y: slY }
            ]
          },
          styles: { style: 'fill', color: 'rgba(242, 54, 69, 0.16)' }
        });

        figures.push({
          type: 'line',
          attrs: { coordinates: [{ x: startX, y: slY }, { x: endX, y: slY }] },
          styles: { color: '#f23645', size: 1.5, style: 'dashed', dashedValue: [5, 3] }
        });

        if (showValues && slVal !== undefined && entryVal !== undefined) {
          const rawSlPips = (isLong ? slVal - entryVal : entryVal - slVal) * pipFactor;
          const absSlPips = Math.abs(rawSlPips);
          const pct = entryVal !== 0 ? Math.abs(((slVal - entryVal) / entryVal) * 100) : 0;
          const sign = rawSlPips >= 0 ? '+' : '-';
          const slInsideBaseline = slY < entryY ? 'top' : 'bottom';
          const slOffsetY = slY < entryY ? slY + 4 : slY - 4;

          figures.push({
            type: 'text',
            attrs: {
              x: startX + 8,
              y: slOffsetY,
              text: `SL ${slVal.toFixed(precision)}`,
              baseline: slInsideBaseline
            },
            styles: { ...BADGE_TEXT_STYLE, backgroundColor: 'rgba(242, 54, 69, 0.88)' }
          });

          if (Math.abs(slY - entryY) >= 54) {
            figures.push({
              type: 'text',
              ignoreEvent: true,
              attrs: {
                x: startX + 8,
                y: (entryY + slY) / 2,
                text: `${sign}${absSlPips.toFixed(1)} pips (${sign}${pct.toFixed(2)}%)`,
                baseline: 'middle'
              },
              styles: PIPS_BADGE_STYLE
            });
          }

          if (tpVal !== undefined) {
            const risk = isLong ? Math.abs(entryVal - slVal) : Math.abs(slVal - entryVal);
            const reward = isLong ? Math.abs(tpVal - entryVal) : Math.abs(entryVal - tpVal);
            const rr = risk > 0 ? (reward / risk).toFixed(2) : '∞';
            const rewardPips = Math.abs((isLong ? tpVal - entryVal : entryVal - tpVal) * pipFactor).toFixed(1);
            const rrText = `R:R 1:${rr}  |  Risk: ${absSlPips.toFixed(1)}p  |  Reward: ${rewardPips}p`;

            const minY = Math.min(entryY, tpY, slY);
            const maxY = Math.max(entryY, tpY, slY);
            const rrY = isLong ? minY - 6 : maxY + 6;
            const rrBaseline = isLong ? 'bottom' : 'top';
            const paneWidth = bounding?.width ?? 800;
            const approxBadgeW = rrText.length * 6.5 + 16;
            const rrX = Math.max(4, Math.min(startX, paneWidth - approxBadgeW - 8));

            figures.push({
              type: 'text',
              ignoreEvent: true,
              attrs: {
                x: rrX,
                y: rrY,
                text: rrText,
                align: 'left',
                baseline: rrBaseline
              },
              styles: {
                ...BADGE_TEXT_STYLE,
                backgroundColor: rrBg,
                paddingLeft: 8,
                paddingRight: 8,
                paddingTop: 4,
                paddingBottom: 4
              }
            });
          }
        }
      }

      return figures;
    },
    performEventMoveForDrawing: ({ currentStep, points, performPoint }) => {
      if (currentStep === 2 && points[1]) {
        points[1].dataIndex = performPoint.dataIndex;
        if (performPoint.timestamp) points[1].timestamp = performPoint.timestamp;
        points[1].value = performPoint.value;
      } else if (currentStep === 3 && points[2]) {
        if (points[1]) {
          points[2].dataIndex = points[1].dataIndex;
          if (points[1].timestamp) points[2].timestamp = points[1].timestamp;
        }
        points[2].value = performPoint.value;
      }
    },
    performEventPressedMove: ({ points, performPointIndex, performPoint }) => {
      if (performPointIndex === 1 || performPointIndex === 2) {
        if (points[performPointIndex]) {
          points[performPointIndex].value = performPoint.value;
        }
        if (points[1]) {
          points[1].dataIndex = performPoint.dataIndex;
          if (performPoint.timestamp) points[1].timestamp = performPoint.timestamp;
        }
        if (points[2]) {
          points[2].dataIndex = performPoint.dataIndex;
          if (performPoint.timestamp) points[2].timestamp = performPoint.timestamp;
        }
      } else if (performPointIndex === 0 && points[0]) {
        const dv = (performPoint.value ?? 0) - (points[0].value ?? 0);
        const di = (performPoint.dataIndex ?? 0) - (points[0].dataIndex ?? 0);
        const dt = (performPoint.timestamp ?? 0) - (points[0].timestamp ?? 0);
        points[0].value = performPoint.value;
        points[0].dataIndex = performPoint.dataIndex;
        if (performPoint.timestamp) points[0].timestamp = performPoint.timestamp;
        if (points[1]) {
          if (points[1].value !== undefined) points[1].value += dv;
          if (points[1].dataIndex !== undefined) points[1].dataIndex += di;
          if (points[1].timestamp !== undefined) points[1].timestamp += dt;
        }
        if (points[2]) {
          if (points[2].value !== undefined) points[2].value += dv;
          if (points[2].dataIndex !== undefined) points[2].dataIndex += di;
          if (points[2].timestamp !== undefined) points[2].timestamp += dt;
        }
      }
    }
  };
}

let overlaysRegistered = false;

export function ensureTerminalPositionOverlaysRegistered(): void {
  if (overlaysRegistered) return;
  overlaysRegistered = true;
  registerOverlay(createPositionOverlayTemplate('long'));
  registerOverlay(createPositionOverlayTemplate('short'));
}
