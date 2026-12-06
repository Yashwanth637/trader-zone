/**
 * Procedural dot-matrix world map point generator in equirectangular projection
 * (longitude [-180..180] -> X [0..width], latitude [82..-58] -> Y [0..height]).
 * Produces a crisp TradingView-style dotted world map with zero external assets.
 */

export interface MapDot {
  x: number;
  y: number;
}

type LonLatPolygon = Array<[number, number]>;

// Simplified continental polygons in [longitude, latitude] degrees
const CONTINENT_POLYGONS: LonLatPolygon[] = [
  // North & Central America
  [
    [-168, 65], [-162, 71], [-140, 70], [-125, 71], [-110, 74], [-92, 74],
    [-80, 70], [-65, 63], [-55, 52], [-60, 45], [-70, 42], [-76, 35],
    [-81, 25], [-83, 29], [-90, 29], [-97, 26], [-96, 19], [-88, 21],
    [-84, 10], [-78, 8], [-82, 7], [-92, 14], [-105, 19], [-112, 28],
    [-117, 32], [-124, 41], [-125, 49], [-134, 57], [-150, 60], [-162, 56], [-168, 65]
  ],
  // Greenland
  [
    [-56, 76], [-38, 82], [-18, 81], [-22, 70], [-38, 64], [-45, 60], [-53, 66], [-56, 76]
  ],
  // Caribbean (Cuba / Hispaniola)
  [
    [-85, 22], [-74, 20], [-68, 18], [-74, 19], [-85, 21]
  ],
  // South America
  [
    [-79, 9], [-72, 12], [-61, 10], [-50, 1], [-35, -6], [-38, -14],
    [-40, -22], [-48, -28], [-53, -34], [-62, -41], [-67, -50], [-68, -55],
    [-74, -53], [-75, -43], [-72, -33], [-70, -20], [-77, -12], [-81, -5], [-79, 9]
  ],
  // UK & Ireland
  [
    [-10, 52], [-8, 55], [-5, 58], [-1, 58], [1.5, 52], [-5, 50], [-10, 52]
  ],
  // Continental Europe & Scandinavia
  [
    [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 55], [6, 61],
    [14, 68], [26, 71], [32, 69], [30, 60], [22, 55], [29, 46], [28, 41],
    [23, 37], [18, 40], [12, 44], [8, 44], [3, 42], [-5, 36], [-9, 37]
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [12, 33], [25, 32], [33, 31],
    [43, 12], [51, 12], [47, 2], [40, -10], [35, -24], [28, -33], [18, -35],
    [14, -22], [12, -12], [9, 4], [2, 6], [-8, 5], [-16, 11], [-17, 15]
  ],
  // Madagascar
  [
    [44, -25], [49, -12], [50, -16], [46, -25], [44, -25]
  ],
  // Asia & Middle East
  [
    [28, 41], [35, 37], [36, 30], [39, 21], [44, 13], [59, 22], [52, 26],
    [62, 25], [70, 22], [77, 8], [82, 16], [89, 22], [95, 16], [100, 13],
    [104, 2], [104, 10], [109, 13], [107, 21], [121, 24], [122, 32],
    [119, 39], [127, 36], [131, 43], [141, 52], [156, 51], [163, 60],
    [177, 66], [165, 70], [135, 72], [105, 77], [80, 73], [60, 70],
    [40, 67], [31, 60], [30, 47], [28, 41]
  ],
  // Japan
  [
    [130, 32], [136, 34], [141, 38], [145, 44], [141, 45], [139, 39], [133, 35], [130, 32]
  ],
  // Maritime SE Asia (Sumatra / Java / Borneo / Philippines)
  [
    [96, 5], [106, -6], [114, -8], [105, -2], [96, 5]
  ],
  [
    [109, 1], [118, 6], [118, -3], [111, -3], [109, 1]
  ],
  [
    [120, 18], [126, 8], [122, 7], [120, 14], [120, 18]
  ],
  // New Guinea
  [
    [132, -2], [149, -10], [144, -8], [132, -4], [132, -2]
  ],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [136, -12], [141, -17], [143, -11],
    [153, -26], [150, -37], [140, -38], [135, -34], [128, -32], [116, -35], [113, -26], [114, -22]
  ],
  // New Zealand
  [
    [167, -46], [174, -41], [178, -37], [174, -36], [171, -43], [167, -46]
  ]
];

function isPointInPolygon(lon: number, lat: number, poly: LonLatPolygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isLand(lon: number, lat: number): boolean {
  for (const poly of CONTINENT_POLYGONS) {
    if (isPointInPolygon(lon, lat, poly)) return true;
  }
  return false;
}

export const WORLD_MAP_WIDTH = 1000;
export const WORLD_MAP_HEIGHT = 400;

let cachedDots: MapDot[] | null = null;

export function getWorldMapDots(): MapDot[] {
  if (cachedDots) return cachedDots;

  const dots: MapDot[] = [];
  const stepX = 7;
  const stepY = 7;

  // Map view covers lon [-168..180], lat [78..-56]
  const minLon = -168;
  const maxLon = 180;
  const maxLat = 78;
  const minLat = -56;

  for (let y = stepY; y <= WORLD_MAP_HEIGHT - stepY; y += stepY) {
    const lat = maxLat - (y / WORLD_MAP_HEIGHT) * (maxLat - minLat);
    for (let x = stepX; x <= WORLD_MAP_WIDTH - stepX; x += stepX) {
      const lon = minLon + (x / WORLD_MAP_WIDTH) * (maxLon - minLon);
      if (isLand(lon, lat)) {
        dots.push({ x, y });
      }
    }
  }

  cachedDots = dots;
  return dots;
}
