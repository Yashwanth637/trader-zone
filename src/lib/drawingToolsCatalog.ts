export interface DrawingToolMeta {
  key: string;
  label: string;
  shortLabel: string;
  group: string;
  svgPath: string;
}

export const DRAWING_TOOLS_CATALOG: DrawingToolMeta[] = [
  // Lines
  {
    key: 'horizontalStraightLine',
    label: 'Horizontal Line',
    shortLabel: 'H-Line',
    group: 'Lines',
    svgPath: '<line x1="2" y1="11" x2="20" y2="11" stroke="currentColor" stroke-width="1.6"/><circle cx="11" cy="11" r="2" fill="currentColor"/>'
  },
  {
    key: 'horizontalRayLine',
    label: 'Horizontal Ray',
    shortLabel: 'H-Ray',
    group: 'Lines',
    svgPath: '<circle cx="5" cy="11" r="2" fill="currentColor"/><line x1="7" y1="11" x2="20" y2="11" stroke="currentColor" stroke-width="1.6"/>'
  },
  {
    key: 'horizontalSegment',
    label: 'Horizontal Segment',
    shortLabel: 'H-Seg',
    group: 'Lines',
    svgPath: '<circle cx="5" cy="11" r="2" fill="currentColor"/><line x1="7" y1="11" x2="15" y2="11" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="11" r="2" fill="currentColor"/>'
  },
  {
    key: 'verticalStraightLine',
    label: 'Vertical Line',
    shortLabel: 'V-Line',
    group: 'Lines',
    svgPath: '<line x1="11" y1="2" x2="11" y2="20" stroke="currentColor" stroke-width="1.6"/><circle cx="11" cy="11" r="2" fill="currentColor"/>'
  },
  {
    key: 'verticalRayLine',
    label: 'Vertical Ray',
    shortLabel: 'V-Ray',
    group: 'Lines',
    svgPath: '<circle cx="11" cy="17" r="2" fill="currentColor"/><line x1="11" y1="15" x2="11" y2="2" stroke="currentColor" stroke-width="1.6"/>'
  },
  {
    key: 'verticalSegment',
    label: 'Vertical Segment',
    shortLabel: 'V-Seg',
    group: 'Lines',
    svgPath: '<circle cx="11" cy="5" r="2" fill="currentColor"/><line x1="11" y1="7" x2="11" y2="15" stroke="currentColor" stroke-width="1.6"/><circle cx="11" cy="17" r="2" fill="currentColor"/>'
  },
  {
    key: 'straightLine',
    label: 'Extended Line',
    shortLabel: 'Line',
    group: 'Lines',
    svgPath: '<line x1="3" y1="19" x2="19" y2="3" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="14" r="1.8" fill="currentColor"/><circle cx="14" cy="8" r="1.8" fill="currentColor"/>'
  },
  {
    key: 'rayLine',
    label: 'Ray',
    shortLabel: 'Ray',
    group: 'Lines',
    svgPath: '<circle cx="5" cy="17" r="2" fill="currentColor"/><line x1="6.5" y1="15.5" x2="19" y2="3" stroke="currentColor" stroke-width="1.6"/><circle cx="13" cy="9" r="1.7" fill="currentColor"/>'
  },
  {
    key: 'segment',
    label: 'Trend Line',
    shortLabel: 'Trend',
    group: 'Lines',
    svgPath: '<circle cx="5" cy="17" r="2" fill="currentColor"/><line x1="6.5" y1="15.5" x2="15.5" y2="6.5" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="5" r="2" fill="currentColor"/>'
  },
  {
    key: 'arrow',
    label: 'Arrow',
    shortLabel: 'Arrow',
    group: 'Lines',
    svgPath: '<line x1="4" y1="18" x2="17" y2="5" stroke="currentColor" stroke-width="1.6"/><polyline points="11,5 17,5 17,11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
  },
  {
    key: 'priceLine',
    label: 'Price Line',
    shortLabel: 'Price',
    group: 'Lines',
    svgPath: '<circle cx="4" cy="11" r="1.8" fill="currentColor"/><line x1="6" y1="11" x2="20" y2="11" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 2"/><rect x="13" y="6" width="7" height="4" rx="1" fill="currentColor" opacity="0.8"/>'
  },

  // Channels
  {
    key: 'priceChannelLine',
    label: 'Price Channel Line',
    shortLabel: 'Channel',
    group: 'Channels',
    svgPath: '<line x1="3" y1="15" x2="17" y2="5" stroke="currentColor" stroke-width="1.5"/><line x1="5" y1="19" x2="19" y2="9" stroke="currentColor" stroke-width="1.5"/><line x1="4" y1="17" x2="18" y2="7" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2"/>'
  },
  {
    key: 'parallelStraightLine',
    label: 'Parallel Channel',
    shortLabel: 'Parallel',
    group: 'Channels',
    svgPath: '<line x1="3" y1="14" x2="17" y2="4" stroke="currentColor" stroke-width="1.6"/><line x1="5" y1="19" x2="19" y2="9" stroke="currentColor" stroke-width="1.6"/>'
  },

  // Shapes
  {
    key: 'circle',
    label: 'Circle',
    shortLabel: 'Circle',
    group: 'Shapes',
    svgPath: '<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/>'
  },
  {
    key: 'rect',
    label: 'Rectangle',
    shortLabel: 'Rect',
    group: 'Shapes',
    svgPath: '<rect x="4" y="5" width="14" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/>'
  },
  {
    key: 'parallelogram',
    label: 'Parallelogram',
    shortLabel: 'Para',
    group: 'Shapes',
    svgPath: '<polygon points="6,6 19,6 16,16 3,16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
  },
  {
    key: 'triangle',
    label: 'Triangle',
    shortLabel: 'Triangle',
    group: 'Shapes',
    svgPath: '<polygon points="11,4 19,17 3,17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
  },

  // Fibonacci & Gann
  {
    key: 'fibonacciLine',
    label: 'Fib Retracement',
    shortLabel: 'Fib',
    group: 'Fibonacci',
    svgPath: '<line x1="3" y1="5" x2="19" y2="5" stroke="currentColor" stroke-width="1.4"/><line x1="3" y1="9" x2="19" y2="9" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 1.5"/><line x1="3" y1="13" x2="19" y2="13" stroke="currentColor" stroke-width="1.4"/><line x1="3" y1="17" x2="19" y2="17" stroke="currentColor" stroke-width="1.4"/>'
  },
  {
    key: 'fibonacciSegment',
    label: 'Fib Segment',
    shortLabel: 'Fib Seg',
    group: 'Fibonacci',
    svgPath: '<line x1="4" y1="6" x2="18" y2="6" stroke="currentColor" stroke-width="1.4"/><line x1="4" y1="11" x2="18" y2="11" stroke="currentColor" stroke-width="1.4"/><line x1="4" y1="16" x2="18" y2="16" stroke="currentColor" stroke-width="1.4"/><line x1="5" y1="16" x2="17" y2="6" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1.5"/>'
  },
  {
    key: 'fibonacciCircle',
    label: 'Fib Circles',
    shortLabel: 'Fib Cir',
    group: 'Fibonacci',
    svgPath: '<circle cx="11" cy="11" r="7.5" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="11" cy="11" r="4.2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="11" cy="11" r="1.5" fill="currentColor"/>'
  },
  {
    key: 'fibonacciSpiral',
    label: 'Fib Spiral',
    shortLabel: 'Spiral',
    group: 'Fibonacci',
    svgPath: '<path d="M11 11a2 2 0 0 1 2 2 3 3 0 0 1-3 3 5 5 0 0 1-5-5 7 7 0 0 1 7-7 8 8 0 0 1 7 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'
  },
  {
    key: 'fibonacciSpeedResistanceFan',
    label: 'Fib Speed Fan',
    shortLabel: 'Fib Fan',
    group: 'Fibonacci',
    svgPath: '<circle cx="4" cy="18" r="1.6" fill="currentColor"/><line x1="4" y1="18" x2="19" y2="4" stroke="currentColor" stroke-width="1.4"/><line x1="4" y1="18" x2="19" y2="10" stroke="currentColor" stroke-width="1.3"/><line x1="4" y1="18" x2="19" y2="16" stroke="currentColor" stroke-width="1.3"/>'
  },
  {
    key: 'fibonacciExtension',
    label: 'Fib Extension',
    shortLabel: 'Fib Ext',
    group: 'Fibonacci',
    svgPath: '<polyline points="3,17 9,7 14,13 19,4" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="11" y1="4" x2="20" y2="4" stroke="currentColor" stroke-width="1.2"/><line x1="11" y1="9" x2="20" y2="9" stroke="currentColor" stroke-width="1.2"/>'
  },
  {
    key: 'gannBox',
    label: 'Gann Box',
    shortLabel: 'Gann',
    group: 'Fibonacci',
    svgPath: '<rect x="4" y="4" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4"/><line x1="4" y1="18" x2="18" y2="4" stroke="currentColor" stroke-width="1.2"/><line x1="4" y1="11" x2="18" y2="11" stroke="currentColor" stroke-width="1" opacity="0.7"/><line x1="11" y1="4" x2="11" y2="18" stroke="currentColor" stroke-width="1" opacity="0.7"/>'
  },

  // Waves & Patterns
  {
    key: 'xabcd',
    label: 'XABCD Pattern',
    shortLabel: 'XABCD',
    group: 'Patterns',
    svgPath: '<polyline points="3,16 7,6 11,13 15,5 19,15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  },
  {
    key: 'abcd',
    label: 'ABCD Pattern',
    shortLabel: 'ABCD',
    group: 'Patterns',
    svgPath: '<polyline points="4,16 9,6 13,14 18,4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  },
  {
    key: 'threeWaves',
    label: 'Three Waves',
    shortLabel: '3-Wave',
    group: 'Patterns',
    svgPath: '<polyline points="3,16 8,7 13,14 19,5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  },
  {
    key: 'fiveWaves',
    label: 'Five Waves',
    shortLabel: '5-Wave',
    group: 'Patterns',
    svgPath: '<polyline points="2,16 6,8 9,14 13,5 16,13 20,4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'
  },
  {
    key: 'eightWaves',
    label: 'Eight Waves',
    shortLabel: '8-Wave',
    group: 'Patterns',
    svgPath: '<polyline points="2,15 5,8 7,13 10,5 12,12 15,7 17,15 20,10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>'
  },
  {
    key: 'anyWaves',
    label: 'Any Waves',
    shortLabel: 'Waves',
    group: 'Patterns',
    svgPath: '<polyline points="3,15 7,6 11,14 15,8 19,16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="2.5 1.5" stroke-linejoin="round"/>'
  },

  // Trading & Measurement
  {
    key: 'longPosition',
    label: 'Long Position',
    shortLabel: 'Long',
    group: 'Trading',
    svgPath: '<rect x="3" y="4" width="16" height="6" rx="0.8" fill="currentColor" opacity="0.22"/><line x1="3" y1="11" x2="19" y2="11" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="12" width="16" height="6" rx="0.8" fill="currentColor" opacity="0.12"/><polyline points="8,9 11,5.5 14,9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  {
    key: 'shortPosition',
    label: 'Short Position',
    shortLabel: 'Short',
    group: 'Trading',
    svgPath: '<rect x="3" y="4" width="16" height="6" rx="0.8" fill="currentColor" opacity="0.12"/><line x1="3" y1="11" x2="19" y2="11" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="12" width="16" height="6" rx="0.8" fill="currentColor" opacity="0.22"/><polyline points="8,13 11,16.5 14,13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
  },
  {
    key: 'measure',
    label: 'Measure',
    shortLabel: 'Measure',
    group: 'Trading',
    svgPath: '<rect x="3" y="7" width="16" height="8" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="7" y1="7" x2="7" y2="11" stroke="currentColor" stroke-width="1.3"/><line x1="11" y1="7" x2="11" y2="12" stroke="currentColor" stroke-width="1.3"/><line x1="15" y1="7" x2="15" y2="11" stroke="currentColor" stroke-width="1.3"/>'
  },

  // Annotations
  {
    key: 'frvp',
    label: 'Volume Profile (FRVP)',
    shortLabel: 'FRVP',
    group: 'Annotations',
    svgPath: '<line x1="4" y1="3" x2="4" y2="19" stroke="currentColor" stroke-width="1.5"/><rect x="4" y="5" width="9" height="2.5" fill="currentColor"/><rect x="4" y="9" width="14" height="2.5" fill="currentColor"/><rect x="4" y="13" width="10" height="2.5" fill="currentColor"/>'
  },
  {
    key: 'priceRange',
    label: 'Price Range',
    shortLabel: 'Range',
    group: 'Annotations',
    svgPath: '<line x1="4" y1="5" x2="18" y2="5" stroke="currentColor" stroke-width="1.5"/><line x1="4" y1="17" x2="18" y2="17" stroke="currentColor" stroke-width="1.5"/><line x1="11" y1="6" x2="11" y2="16" stroke="currentColor" stroke-width="1.4"/><polyline points="8,8 11,5 14,8" fill="none" stroke="currentColor" stroke-width="1.3"/><polyline points="8,14 11,17 14,14" fill="none" stroke="currentColor" stroke-width="1.3"/>'
  },
  {
    key: 'textNote',
    label: 'Text Note',
    shortLabel: 'Text',
    group: 'Annotations',
    svgPath: '<line x1="5" y1="5" x2="17" y2="5" stroke="currentColor" stroke-width="1.8"/><line x1="11" y1="5" x2="11" y2="18" stroke="currentColor" stroke-width="1.8"/><line x1="8" y1="18" x2="14" y2="18" stroke="currentColor" stroke-width="1.5"/>'
  },
  {
    key: 'anchoredVwap',
    label: 'Anchored VWAP',
    shortLabel: 'AVWAP',
    group: 'Annotations',
    svgPath: '<circle cx="5" cy="15" r="2" fill="currentColor"/><path d="M6.5 14C9 10 13 13 19 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
  },
  {
    key: 'priceLabel',
    label: 'Price Label',
    shortLabel: 'Tag',
    group: 'Annotations',
    svgPath: '<path d="M4 11L9 6H19V16H9L4 11Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="11" r="1.3" fill="currentColor"/>'
  }
];

const TOOL_BY_KEY = new Map<string, DrawingToolMeta>(
  DRAWING_TOOLS_CATALOG.map((t) => [t.key, t])
);

const KEY_BY_LABEL = new Map<string, string>([
  ...DRAWING_TOOLS_CATALOG.map((t) => [t.label.toLowerCase(), t.key] as [string, string]),
  // klinecharts-pro exact en-US label aliases
  ['trend line', 'straightLine'],
  ['segment', 'segment'],
  ['parallel line', 'parallelStraightLine'],
  ['rect', 'rect'],
  ['fibonacci line', 'fibonacciLine'],
  ['fibonacci segment', 'fibonacciSegment'],
  ['fibonacci circle', 'fibonacciCircle'],
  ['fibonacci spiral', 'fibonacciSpiral'],
  ['fibonacci fan', 'fibonacciSpeedResistanceFan'],
  ['fibonacci speed resistance fan', 'fibonacciSpeedResistanceFan'],
  ['fibonacci extension', 'fibonacciExtension']
]);

// Live SVG HTML captured directly from klinecharts-pro DrawingBar items
const capturedSvgMap = new Map<string, string>();

export function captureToolSvg(toolKey: string, svgEl: SVGElement | null): void {
  if (!toolKey || !svgEl) return;
  try {
    const clone = svgEl.cloneNode(true) as SVGElement;
    clone.removeAttribute('style');
    clone.setAttribute('class', 'w-[18px] h-[18px]');
    capturedSvgMap.set(toolKey, clone.outerHTML);
  } catch (_) {}
}

export function getCapturedToolSvg(toolKey: string): string | null {
  return capturedSvgMap.get(toolKey) ?? null;
}

export function getToolMeta(toolKey: string): DrawingToolMeta {
  return (
    TOOL_BY_KEY.get(toolKey) ?? {
      key: toolKey,
      label: toolKey,
      shortLabel: toolKey,
      group: 'Custom',
      svgPath: '<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/>'
    }
  );
}

export function resolveToolKeyFromElement(li: Element): string | null {
  const attr = li.getAttribute('data-tool-key');
  if (attr) return attr;
  const labelText = (li.textContent || '').replace(/[★☆]/g, '').trim().toLowerCase();
  return KEY_BY_LABEL.get(labelText) ?? null;
}
