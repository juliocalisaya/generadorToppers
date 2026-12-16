import * as opentype from 'opentype.js';
import * as THREE from 'three';
import JSZip from 'jszip';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import {
  Clipper,
  FillRule,
  Path64,
  Paths64,
  Point64,
  PointInPolygonResult,
} from 'clipper2-js';
import type { TopperBuildResult, TopperParams } from './types';

/** Precision scale: 1 mm = 1000 Clipper integer units (1 micron resolution) */
const CLIPPER_SCALE = 1000;
const CANONICAL_FONT_SIZE = 100;
const BOTTOM_STAKE_WIDTH_MM = 3.5;
const REAR_STAKE_SIZE_MM = 3.0;

export async function loadFontFromUrl(url: string): Promise<opentype.Font> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo cargar la fuente (${response.status}): ${url}`);
  }
  const buffer = await response.arrayBuffer();
  return opentype.parse(buffer);
}

export async function loadFontFromUrls(urls: string[]): Promise<opentype.Font> {
  let lastError: unknown = null;
  for (const url of urls) {
    try {
      return await loadFontFromUrl(url);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('No se pudo descargar la tipografía seleccionada.');
}

export function parseFontFromBuffer(buffer: ArrayBuffer): opentype.Font {
  return opentype.parse(buffer);
}

export function findMissingChars(font: opentype.Font, text: string): string[] {
  const missing = new Set<string>();
  for (const ch of text) {
    if (ch === '\n' || ch === '\r' || ch === ' ' || ch === '\t') continue;
    const glyphIndex = font.charToGlyphIndex(ch);
    if (glyphIndex === 0) {
      missing.add(ch);
    }
  }
  return Array.from(missing);
}

/**
 * Sample an opentype.js Path into closed 2D polygon contours (in CAD coords: +Y is up).
 */
function samplePathToPolygons(path: opentype.Path, tolerance = 0.8): THREE.Vector2[][] {
  const polygons: THREE.Vector2[][] = [];
  let current: THREE.Vector2[] = [];
  let curX = 0;
  let curY = 0;

  const pushPoint = (x: number, y: number) => {
    const pt = new THREE.Vector2(x, y);
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (prev.distanceToSquared(pt) < 1e-6) return;
    }
    current.push(pt);
  };

  const closeCurrent = () => {
    if (current.length >= 3) {
      const first = current[0];
      const last = current[current.length - 1];
      if (first.distanceToSquared(last) < 1e-6) {
        current.pop();
      }
      if (current.length >= 3) {
        polygons.push(current);
      }
    }
    current = [];
  };

  for (const cmd of path.commands) {
    if (cmd.type === 'M') {
      closeCurrent();
      curX = cmd.x;
      curY = -cmd.y;
      pushPoint(curX, curY);
    } else if (cmd.type === 'L') {
      curX = cmd.x;
      curY = -cmd.y;
      pushPoint(curX, curY);
    } else if (cmd.type === 'Q') {
      const x0 = curX;
      const y0 = curY;
      const x1 = cmd.x1;
      const y1 = -cmd.y1;
      const x2 = cmd.x;
      const y2 = -cmd.y;

      const approxLen =
        Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(6, Math.min(32, Math.ceil(approxLen / tolerance)));

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x = mt * mt * x0 + 2 * mt * t * x1 + t * t * x2;
        const y = mt * mt * y0 + 2 * mt * t * y1 + t * t * y2;
        pushPoint(x, y);
      }
      curX = x2;
      curY = y2;
    } else if (cmd.type === 'C') {
      const x0 = curX;
      const y0 = curY;
      const x1 = cmd.x1;
      const y1 = -cmd.y1;
      const x2 = cmd.x2;
      const y2 = -cmd.y2;
      const x3 = cmd.x;
      const y3 = -cmd.y;

      const approxLen =
        Math.hypot(x1 - x0, y1 - y0) +
        Math.hypot(x2 - x1, y2 - y1) +
        Math.hypot(x3 - x2, y3 - y2);
      const steps = Math.max(8, Math.min(36, Math.ceil(approxLen / tolerance)));

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x =
          mt * mt * mt * x0 +
          3 * mt * mt * t * x1 +
          3 * mt * t * t * x2 +
          t * t * t * x3;
        const y =
          mt * mt * mt * y0 +
          3 * mt * mt * t * y1 +
          3 * mt * t * t * y2 +
          t * t * t * y3;
        pushPoint(x, y);
      }
      curX = x3;
      curY = y3;
    } else if (cmd.type === 'Z') {
      closeCurrent();
    }
  }
  closeCurrent();

  return polygons;
}

function vectorPolysToPaths64(polys: THREE.Vector2[][], scale = 1): Paths64 {
  const paths = new Paths64();
  for (const poly of polys) {
    const path = new Path64();
    for (const pt of poly) {
      path.push({
        x: Math.round(pt.x * scale),
        y: Math.round(pt.y * scale),
      });
    }
    if (path.length >= 3) {
      paths.push(path);
    }
  }
  return paths;
}

function getPathsBounds(paths: Paths64) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const path of paths) {
    for (const pt of path) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0 };
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function roundPaths(paths: Paths64): Paths64 {
  const out = new Paths64();
  for (const path of paths) {
    const p = new Path64();
    for (const pt of path) {
      p.push({ x: Math.round(pt.x), y: Math.round(pt.y) });
    }
    if (p.length >= 3) out.push(p);
  }
  return out;
}

function unionPaths(paths: Paths64, clip?: Paths64): Paths64 {
  const cleanSubj = roundPaths(paths);
  if (cleanSubj.length === 0) return new Paths64();
  const cleanClip = clip ? roundPaths(clip) : undefined;
  return Clipper.Union(
    cleanSubj,
    cleanClip && cleanClip.length > 0 ? cleanClip : undefined,
    FillRule.NonZero
  );
}

interface GlyphItem {
  char: string;
  paths: Paths64;
  advance: number;
  isSpace: boolean;
}

/**
 * Extract per-character normalized Paths64 for a single line at CANONICAL_FONT_SIZE.
 */
function extractLineGlyphs(font: opentype.Font, line: string): GlyphItem[] {
  const items: GlyphItem[] = [];
  const scale = CANONICAL_FONT_SIZE / font.unitsPerEm;
  const chars = Array.from(line);
  let prevGlyph: opentype.Glyph | null = null;

  for (const ch of chars) {
    const glyph = font.charToGlyph(ch);
    const kerning = prevGlyph ? font.getKerningValue(prevGlyph, glyph) * scale : 0;
    const advance = (glyph.advanceWidth ?? font.unitsPerEm * 0.5) * scale + kerning;

    if (ch.trim() === '') {
      items.push({
        char: ch,
        paths: new Paths64(),
        advance: advance * CLIPPER_SCALE,
        isSpace: true,
      });
      prevGlyph = glyph;
      continue;
    }

    const rawPath = glyph.getPath(0, 0, CANONICAL_FONT_SIZE);
    const polys = samplePathToPolygons(rawPath, 0.75);
    const rawPaths64 = vectorPolysToPaths64(polys, CLIPPER_SCALE);
    const cleanPaths = unionPaths(rawPaths64);

    items.push({
      char: ch,
      paths: cleanPaths,
      advance: advance * CLIPPER_SCALE,
      isSpace: false,
    });
    prevGlyph = glyph;
  }

  return items;
}

/**
 * Separate unioned Paths64 into outer islands (area > 0) and holes (area < 0).
 */
function splitOutersAndHoles(paths: Paths64): {
  outers: { path: Path64; area: number }[];
  holes: Path64[];
} {
  const outers: { path: Path64; area: number }[] = [];
  const holes: Path64[] = [];

  for (const path of paths) {
    if (path.length < 3) continue;
    const area = Clipper.area(path);
    if (Math.abs(area) < 100) continue;
    if (area > 0) {
      outers.push({ path, area });
    } else {
      holes.push(path);
    }
  }
  return { outers, holes };
}

/**
 * Signed area in 2D (>0 means CCW, <0 means CW).
 */
function signedArea(pts: THREE.Vector2[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function path64ToVector2(path: Path64, ccw: boolean): THREE.Vector2[] {
  const pts = path.map(
    (p) => new THREE.Vector2(p.x / CLIPPER_SCALE, p.y / CLIPPER_SCALE)
  );
  const area = signedArea(pts);
  if ((ccw && area < 0) || (!ccw && area > 0)) {
    pts.reverse();
  }
  return pts;
}

/**
 * Convert unioned Paths64 into THREE.Shape[] with proper outer/hole pairing and winding.
 */
function pathsToShapes(paths: Paths64): {
  shapes: THREE.Shape[];
  islandCount: number;
} {
  const { outers, holes } = splitOutersAndHoles(paths);
  if (outers.length === 0) return { shapes: [], islandCount: 0 };

  // Sort outers ascending by area so each hole matches its tightest enclosing outer
  const sortedOuters = [...outers].sort((a, b) => a.area - b.area);
  const outerShapes = sortedOuters.map(
    (o) => new THREE.Shape(path64ToVector2(o.path, true))
  );

  for (const hole of holes) {
    const testPt = new Point64(hole[0].x, hole[0].y);
    for (let i = 0; i < sortedOuters.length; i++) {
      const res = Clipper.pointInPolygon(testPt, sortedOuters[i].path);
      if (res !== PointInPolygonResult.IsOutside) {
        outerShapes[i].holes.push(new THREE.Path(path64ToVector2(hole, false)));
        break;
      }
    }
  }

  return { shapes: outerShapes, islandCount: outers.length };
}

/**
 * Connect all disconnected islands using a Minimum Spanning Tree (MST) of capsule bridges.
 */
function bridgeDisconnectedIslands(
  paths: Paths64,
  bridgeDiameterMm: number
): Paths64 {
  const unioned = unionPaths(paths);
  const { outers } = splitOutersAndHoles(unioned);
  if (outers.length <= 1) return unioned;

  // Subsample each island's outer contour for fast closest-point search
  const islandPts = outers.map((isl) => {
    const poly = isl.path;
    const step = Math.max(1, Math.floor(poly.length / 80));
    const sampled: { x: number; y: number }[] = [];
    for (let i = 0; i < poly.length; i += step) {
      sampled.push(poly[i]);
    }
    return sampled;
  });

  const n = outers.length;
  interface Edge {
    u: number;
    v: number;
    distSq: number;
    p1: { x: number; y: number };
    p2: { x: number; y: number };
  }

  const findClosestPair = (i: number, j: number): Edge => {
    let bestDistSq = Infinity;
    let bestP1 = islandPts[i][0];
    let bestP2 = islandPts[j][0];

    for (const a of islandPts[i]) {
      for (const b of islandPts[j]) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestP1 = a;
          bestP2 = b;
        }
      }
    }
    return { u: i, v: j, distSq: bestDistSq, p1: bestP1, p2: bestP2 };
  };

  // Prim's algorithm for MST
  const inTree = new Array<boolean>(n).fill(false);
  inTree[0] = true;
  const bridges = new Paths64();
  const radius = Math.max(0.5, bridgeDiameterMm / 2) * CLIPPER_SCALE;

  for (let iter = 0; iter < n - 1; iter++) {
    let bestEdge: Edge | null = null;
    for (let i = 0; i < n; i++) {
      if (!inTree[i]) continue;
      for (let j = 0; j < n; j++) {
        if (inTree[j]) continue;
        const edge = findClosestPair(i, j);
        if (!bestEdge || edge.distSq < bestEdge.distSq) {
          bestEdge = edge;
        }
      }
    }

    if (!bestEdge) break;
    inTree[bestEdge.v] = true;

    // Create capsule bridge between p1 and p2
    bridges.push(createCapsulePath(bestEdge.p1, bestEdge.p2, radius));
  }

  if (bridges.length === 0) return paths;
  return unionPaths(paths, bridges);
}

function createCapsulePath(
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  radius: number,
  segments = 12
): Path64 {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  const path = new Path64();
  if (len < 1) {
    for (let i = 0; i < segments * 2; i++) {
      const a = (i / (segments * 2)) * Math.PI * 2;
      path.push({
        x: Math.round(p1.x + Math.cos(a) * radius),
        y: Math.round(p1.y + Math.sin(a) * radius),
      });
    }
    return path;
  }

  const baseAngle = Math.atan2(dy, dx);
  // Semicircle around p2
  for (let i = 0; i <= segments; i++) {
    const a = baseAngle - Math.PI / 2 + (i / segments) * Math.PI;
    path.push({
      x: Math.round(p2.x + Math.cos(a) * radius),
      y: Math.round(p2.y + Math.sin(a) * radius),
    });
  }
  // Semicircle around p1
  for (let i = 0; i <= segments; i++) {
    const a = baseAngle + Math.PI / 2 + (i / segments) * Math.PI;
    path.push({
      x: Math.round(p1.x + Math.cos(a) * radius),
      y: Math.round(p1.y + Math.sin(a) * radius),
    });
  }
  return path;
}

/**
 * Smoothly inflate a single CCW outer polygon (area > 0) by delta (in Clipper units)
 * without using clipper2-js's buggy offsetPolygon.
 */
function inflateOuterPolygonSmooth(path: Path64, delta: number): Path64 {
  const n = path.length;
  if (n < 3) return new Path64();

  // Compute outward unit normals for each edge (CCW in +Y-up => normal = (dy, -dx)/len)
  const normals: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = path[i];
    const b = path[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ x: dy / len, y: -dx / len });
  }

  const out = new Path64();
  const maxStepAngle = Math.PI / 16; // ~11 deg per arc segment

  for (let i = 0; i < n; i++) {
    const prevIdx = (i - 1 + n) % n;
    const nPrev = normals[prevIdx];
    const nCurr = normals[i];
    const pt = path[i];

    const cross = nPrev.x * nCurr.y - nPrev.y * nCurr.x;
    const dot = Math.max(-1, Math.min(1, nPrev.x * nCurr.x + nPrev.y * nCurr.y));
    const angle = Math.atan2(cross, dot);

    if (angle > 0.02) {
      // Convex corner: emit smooth circular arc from nPrev to nCurr
      const steps = Math.max(1, Math.ceil(angle / maxStepAngle));
      const a0 = Math.atan2(nPrev.y, nPrev.x);
      for (let s = 0; s <= steps; s++) {
        const a = a0 + (angle * s) / steps;
        out.push({
          x: Math.round(pt.x + Math.cos(a) * delta),
          y: Math.round(pt.y + Math.sin(a) * delta),
        });
      }
    } else if (angle < -0.02) {
      // Concave corner: intersect offset lines (clamped to avoid miter spikes)
      const denom = 1 + dot;
      if (denom > 0.15) {
        const scale = delta / denom;
        out.push({
          x: Math.round(pt.x + (nPrev.x + nCurr.x) * scale),
          y: Math.round(pt.y + (nPrev.y + nCurr.y) * scale),
        });
      } else {
        out.push({
          x: Math.round(pt.x + nPrev.x * delta),
          y: Math.round(pt.y + nPrev.y * delta),
        });
        out.push({
          x: Math.round(pt.x + nCurr.x * delta),
          y: Math.round(pt.y + nCurr.y * delta),
        });
      }
    } else {
      // Nearly collinear
      out.push({
        x: Math.round(pt.x + nCurr.x * delta),
        y: Math.round(pt.y + nCurr.y * delta),
      });
    }
  }

  return out;
}
/**
 * Group unioned Paths64 into connected components (each outer polygon + its holes).
 */
function groupIntoComponents(paths: Paths64): { paths: Paths64; area: number; bounds: ReturnType<typeof getPathsBounds> }[] {
  const { outers, holes } = splitOutersAndHoles(paths);
  if (outers.length === 0) return [];

  const sortedOuters = [...outers].sort((a, b) => a.area - b.area);
  const groups: Paths64[] = sortedOuters.map((o) => {
    const ps = new Paths64();
    ps.push(o.path);
    return ps;
  });

  for (const hole of holes) {
    const testPt = new Point64(hole[0].x, hole[0].y);
    for (let i = 0; i < sortedOuters.length; i++) {
      if (Clipper.pointInPolygon(testPt, sortedOuters[i].path) !== PointInPolygonResult.IsOutside) {
        groups[i].push(hole);
        break;
      }
    }
  }

  return groups.map((g, idx) => ({
    paths: g,
    area: sortedOuters[idx].area,
    bounds: getPathsBounds(g),
  }));
}

/**
 * In auto-juntar mode, drop detached dots/accents/tildes straight down until they touch the main letter body.
 */
function dropAccentsOntoGlyph(paths: Paths64): Paths64 {
  const comps = groupIntoComponents(paths);
  if (comps.length <= 1) return paths;

  // Main body is the largest-area component
  let mainIdx = 0;
  for (let i = 1; i < comps.length; i++) {
    if (comps[i].area > comps[mainIdx].area) {
      mainIdx = i;
    }
  }

  let mainPaths = comps[mainIdx].paths;
  const weldY = 1.2 * CLIPPER_SCALE;

  for (let i = 0; i < comps.length; i++) {
    if (i === mainIdx) continue;
    const accent = comps[i];
    const mainBounds = getPathsBounds(mainPaths);

    // Only drop islands that sit above the bottom of the main letter
    if (accent.bounds.minY >= mainBounds.minY) {
      const maxDrop = Math.max(0, accent.bounds.maxY - mainBounds.minY);
      const step = Math.max(150, Math.round(maxDrop / 36));
      let dropped = false;

      for (let dy = step; dy <= maxDrop; dy += step) {
        const candidate = Clipper.translatePaths(accent.paths, 0, -dy);
        const inter = Clipper.Intersect(
          roundPaths(mainPaths),
          roundPaths(candidate),
          FillRule.NonZero
        );
        if (inter.length > 0 && Clipper.areaPaths(inter) > 15) {
          const finalAccent = Clipper.translatePaths(accent.paths, 0, -(dy + weldY));
          mainPaths = unionPaths(mainPaths, finalAccent);
          dropped = true;
          break;
        }
      }

      if (!dropped) {
        mainPaths = unionPaths(mainPaths, accent.paths);
      }
    } else {
      mainPaths = unionPaths(mainPaths, accent.paths);
    }
  }

  return mainPaths;
}

/**
 * Auto-pull consecutive letters horizontally within a single line until they touch/overlap.
 * Spaces between words are preserved as small gaps if multiple words share a line.
 */
function layoutLineAutoJuntar(
  glyphs: GlyphItem[],
  spacingCanonical: number
): Paths64 {
  let accumulated = new Paths64();
  let cursorX = 0;
  const weldOverlap = 0.8 * CLIPPER_SCALE;

  for (const item of glyphs) {
    if (item.isSpace || item.paths.length === 0) {
      // Preserve a clean word space when multiple words share the same row
      cursorX += Math.max(item.advance * 0.55, 22 * CLIPPER_SCALE) + spacingCanonical;
      continue;
    }

    // Lower dots/accents onto the letter before horizontal joining
    const glyphPaths = dropAccentsOntoGlyph(item.paths);
    const glyphBounds = getPathsBounds(glyphPaths);
    const glyphWidth = glyphBounds.width;

    if (accumulated.length === 0) {
      const placed = Clipper.translatePaths(glyphPaths, cursorX, 0);
      accumulated = unionPaths(placed);
      cursorX += item.advance;
      continue;
    }

    // Pull letter leftward until it overlaps accumulated (ignoring spacing so letters fuse)
    let shiftX = cursorX;
    const accBounds = getPathsBounds(accumulated);
    const currentLeft = shiftX + glyphBounds.minX;
    const maxPull = Math.max(
      0,
      currentLeft - accBounds.maxX + glyphWidth * 0.65 + weldOverlap
    );

    const testOverlap = (xOffset: number): boolean => {
      const candidate = Clipper.translatePaths(glyphPaths, xOffset, 0);
      const inter = Clipper.Intersect(
        roundPaths(accumulated),
        roundPaths(candidate),
        FillRule.NonZero
      );
      return inter.length > 0 && Clipper.areaPaths(inter) > 10;
    };

    if (!testOverlap(shiftX)) {
      const step = Math.max(100, Math.round(maxPull / 28));
      let found = false;
      for (let pulled = 0; pulled <= maxPull; pulled += step) {
        if (testOverlap(shiftX - pulled)) {
          shiftX = shiftX - pulled - weldOverlap * 0.5;
          found = true;
          break;
        }
      }
      if (!found) {
        shiftX = shiftX - Math.min(maxPull * 0.5, currentLeft - accBounds.maxX);
      }
    }

    const placed = Clipper.translatePaths(glyphPaths, shiftX, 0);
    accumulated = unionPaths(accumulated, placed);
    cursorX = shiftX + item.advance + spacingCanonical;
  }

  return accumulated;
}

/**
 * Split a single line into balanced rows when auto-juntar has 2+ words:
 * - 2 words -> 1 top, 1 bottom
 * - 3 words -> 2 top + 1 bottom (or 1 top + 2 bottom, whichever is more balanced)
 * - 4+ words -> split in half
 */
function splitWordsForAutoJoin(line: string): string[] {
  const words = line.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return words;
  if (words.length === 2) return [words[0], words[1]];
  if (words.length === 3) {
    const optA = [words[0] + ' ' + words[1], words[2]];
    const optB = [words[0], words[1] + ' ' + words[2]];
    const diffA = Math.abs(optA[0].length - optA[1].length);
    const diffB = Math.abs(optB[0].length - optB[1].length);
    return diffA <= diffB ? optA : optB;
  }
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

/**
 * Stack rows vertically and pull each lower row upward until it touches/overlaps the row above.
 */
function stackRowsAutoJuntar(rows: Paths64[]): Paths64 {
  const validRows = rows.filter((r) => r.length > 0);
  if (validRows.length === 0) return new Paths64();
  if (validRows.length === 1) return unionPaths(validRows[0]);

  // Center first row horizontally at X = 0
  const b0 = getPathsBounds(validRows[0]);
  let accumulated = Clipper.translatePaths(
    validRows[0],
    -(b0.minX + b0.maxX) * 0.5,
    0
  );
  accumulated = unionPaths(accumulated);

  const weldY = 1.2 * CLIPPER_SCALE;

  for (let i = 1; i < validRows.length; i++) {
    const row = validRows[i];
    const br = getPathsBounds(row);
    const ba = getPathsBounds(accumulated);

    // Center row horizontally at X = 0 and place just below accumulated
    const centeredRow = Clipper.translatePaths(
      row,
      -(br.minX + br.maxX) * 0.5,
      ba.minY - br.maxY
    );

    // Pull row upward until it overlaps accumulated
    const maxLift = Math.min(br.height * 0.55, ba.height * 0.55) + weldY;
    const step = Math.max(150, Math.round(maxLift / 24));
    let lift = 0;
    let overlapped = false;

    for (let dy = 0; dy <= maxLift; dy += step) {
      const candidate = Clipper.translatePaths(centeredRow, 0, dy);
      const inter = Clipper.Intersect(
        roundPaths(accumulated),
        roundPaths(candidate),
        FillRule.NonZero
      );
      if (inter.length > 0 && Clipper.areaPaths(inter) > 20) {
        lift = dy + weldY * 0.4;
        overlapped = true;
        break;
      }
    }

    if (!overlapped) {
      lift = Math.min(maxLift * 0.35, 3 * CLIPPER_SCALE);
    }

    const finalRow = Clipper.translatePaths(centeredRow, 0, lift);
    accumulated = unionPaths(accumulated, finalRow);
  }

  return accumulated;
}

function layoutLineStandard(
  glyphs: GlyphItem[],
  spacingCanonical: number
): Paths64 {
  const all = new Paths64();
  let cursorX = 0;

  for (const item of glyphs) {
    if (!item.isSpace && item.paths.length > 0) {
      const placed = Clipper.translatePaths(item.paths, cursorX, 0);
      for (const p of placed) all.push(p);
    }
    cursorX += item.advance + spacingCanonical;
  }

  return unionPaths(all);
}

function isPointInsideSolid(
  outers: { path: Path64; area: number }[],
  holes: Path64[],
  x: number,
  y: number
): boolean {
  const pt = new Point64(Math.round(x), Math.round(y));
  let inOuter = false;
  for (const o of outers) {
    if (Clipper.pointInPolygon(pt, o.path) !== PointInPolygonResult.IsOutside) {
      inOuter = true;
      break;
    }
  }
  if (!inOuter) return false;
  for (const h of holes) {
    if (Clipper.pointInPolygon(pt, h) === PointInPolygonResult.IsInside) {
      return false;
    }
  }
  return true;
}

/**
 * Find the lowest anchor in a horizontal zone where the FULL stake width (halfW * 2)
 * is completely backed by solid geometry so the stake never protrudes past a letter edge.
 */
function findFlushLowestAnchorInZone(
  paths: Paths64,
  targetX: number,
  searchRadius: number,
  halfW: number,
  embedUp: number
): { anchorX: number; anchorY: number } {
  const bounds = getPathsBounds(paths);
  const { outers, holes } = splitOutersAndHoles(paths);

  const xStep = Math.max(0.5 * CLIPPER_SCALE, halfW * 0.35);
  const yStep = Math.max(0.5 * CLIPPER_SCALE, 0.6 * CLIPPER_SCALE);

  let bestX = targetX;
  let bestY = Infinity;

  const xStart = Math.max(bounds.minX + halfW, targetX - searchRadius);
  const xEnd = Math.min(bounds.maxX - halfW, targetX + searchRadius);

  for (let cx = xStart; cx <= xEnd; cx += xStep) {
    for (let cy = bounds.minY; cy <= bounds.maxY - embedUp; cy += yStep) {
      if (cy >= bestY) break; // Already found a lower valid point
      const checkY = cy + embedUp * 0.5;
      const topCheckY = cy + embedUp;
      if (
        isPointInsideSolid(outers, holes, cx - halfW, checkY) &&
        isPointInsideSolid(outers, holes, cx, checkY) &&
        isPointInsideSolid(outers, holes, cx + halfW, checkY) &&
        isPointInsideSolid(outers, holes, cx - halfW, topCheckY) &&
        isPointInsideSolid(outers, holes, cx + halfW, topCheckY)
      ) {
        bestY = cy;
        bestX = cx;
        break;
      }
    }
  }

  if (Number.isFinite(bestY)) {
    return { anchorX: bestX, anchorY: bestY };
  }

  // Wider fallback across whole topper if local zone was too narrow
  for (
    let cx = bounds.minX + halfW;
    cx <= bounds.maxX - halfW;
    cx += xStep * 1.5
  ) {
    for (let cy = bounds.minY; cy <= bounds.maxY - embedUp; cy += yStep * 1.5) {
      if (cy >= bestY) break;
      const checkY = cy + embedUp * 0.5;
      if (
        isPointInsideSolid(outers, holes, cx - halfW, checkY) &&
        isPointInsideSolid(outers, holes, cx + halfW, checkY)
      ) {
        bestY = cy;
        bestX = cx;
        break;
      }
    }
  }

  return {
    anchorX: Number.isFinite(bestY) ? bestX : targetX,
    anchorY: Number.isFinite(bestY) ? bestY : bounds.minY,
  };
}

/**
 * Generate independent bottom stake geometries (fixed 3.5mm width) flush-aligned to solid bottoms.
 */
function createBottomStakeGeometries(
  targetPaths: Paths64,
  depthMm: number,
  yShift: number,
  params: TopperParams
): THREE.BufferGeometry[] {
  const bounds = getPathsBounds(targetPaths);
  const widthMm = bounds.width / CLIPPER_SCALE;
  const heightMm = bounds.height / CLIPPER_SCALE;

  const count =
    params.cantidadSoportes > 0
      ? params.cantidadSoportes
      : widthMm < 85
      ? 1
      : widthMm <= 160
      ? 2
      : 3;

  const halfW = (BOTTOM_STAKE_WIDTH_MM / 2) * CLIPPER_SCALE;
  const lengthScaled = params.largoSoporteMm * CLIPPER_SCALE;
  const tipHeight = Math.min(5 * CLIPPER_SCALE, lengthScaled * 0.2);
  const embedUp = Math.min(
    4 * CLIPPER_SCALE,
    Math.max(1.5 * CLIPPER_SCALE, heightMm * 0.14 * CLIPPER_SCALE)
  );
  const zoneRadius = params.fondoActivo
    ? Math.max(halfW * 0.5, 0.5 * CLIPPER_SCALE)
    : Math.max(halfW * 3, (bounds.width / count) * 0.35);

  const minYGlobal = bounds.minY - lengthScaled;
  const geoms: THREE.BufferGeometry[] = [];

  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const targetX = bounds.minX + bounds.width * t;
    const { anchorX, anchorY } = findFlushLowestAnchorInZone(
      targetPaths,
      targetX,
      zoneRadius,
      halfW,
      embedUp
    );

    const topY = (anchorY + embedUp) / CLIPPER_SCALE;
    const tipBaseY = (minYGlobal + tipHeight) / CLIPPER_SCALE;
    const bottomY = minYGlobal / CLIPPER_SCALE;
    const cx = anchorX / CLIPPER_SCALE;
    const hw = BOTTOM_STAKE_WIDTH_MM / 2;

    const shape = new THREE.Shape();
    shape.moveTo(cx - hw, topY);
    shape.lineTo(cx - hw, tipBaseY);
    shape.lineTo(cx, bottomY);
    shape.lineTo(cx + hw, tipBaseY);
    shape.lineTo(cx + hw, topY);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: depthMm,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geom.translate(0, yShift, 0);
    geom.computeVertexNormals();
    geoms.push(geom);
  }

  return geoms;
}

/**
 * Find a shared Y height where ALL rear stakes (1..3) sit solidly inside the 2D geometry,
 * using equidistant symmetric X positions t = (i + 1) / (count + 1).
 */
function findLevelRearStakePositions(
  paths: Paths64,
  pinHalfW: number,
  pinHalfH: number,
  count: number
): { xs: number[]; y: number } {
  const bounds = getPathsBounds(paths);
  const { outers, holes } = splitOutersAndHoles(paths);

  const isInsideSolid = (x: number, y: number): boolean => {
    const pt = new Point64(Math.round(x), Math.round(y));
    let inOuter = false;
    for (const o of outers) {
      if (Clipper.pointInPolygon(pt, o.path) !== PointInPolygonResult.IsOutside) {
        inOuter = true;
        break;
      }
    }
    if (!inOuter) return false;
    for (const h of holes) {
      if (Clipper.pointInPolygon(pt, h) === PointInPolygonResult.IsInside) {
        return false;
      }
    }
    return true;
  };

  const isSolidPinAt = (cx: number, cy: number): boolean => {
    const mw = pinHalfW + 0.15 * CLIPPER_SCALE;
    const mh = pinHalfH + 0.15 * CLIPPER_SCALE;
    return (
      isInsideSolid(cx, cy) &&
      isInsideSolid(cx - mw, cy - mh) &&
      isInsideSolid(cx + mw, cy - mh) &&
      isInsideSolid(cx - mw, cy + mh) &&
      isInsideSolid(cx + mw, cy + mh) &&
      isInsideSolid(cx, cy - mh) &&
      isInsideSolid(cx, cy + mh) &&
      isInsideSolid(cx - mw, cy) &&
      isInsideSolid(cx + mw, cy)
    );
  };

  const targets: number[] = [];
  for (let i = 0; i < count; i++) {
    targets.push(bounds.minX + bounds.width * ((i + 1) / (count + 1)));
  }

  const xStep = Math.max(0.8 * CLIPPER_SCALE, pinHalfW * 0.6);
  const yStep = Math.max(0.8 * CLIPPER_SCALE, pinHalfH * 0.5);
  const maxXSearch = bounds.width * 0.2;

  const yCandidates: number[] = [];
  const startY = bounds.minY + bounds.height * 0.2;
  for (let y = startY; y <= bounds.maxY - pinHalfH; y += yStep) {
    yCandidates.push(y);
  }
  for (let y = startY - yStep; y >= bounds.minY + pinHalfH; y -= yStep) {
    yCandidates.push(y);
  }

  for (const cy of yCandidates) {
    const foundXs: number[] = [];
    let allFound = true;

    for (const tx of targets) {
      let found: number | null = null;
      for (let dx = 0; dx <= maxXSearch; dx += xStep) {
        if (isSolidPinAt(tx + dx, cy)) {
          found = tx + dx;
          break;
        }
        if (dx > 0 && isSolidPinAt(tx - dx, cy)) {
          found = tx - dx;
          break;
        }
      }
      if (found === null) {
        allFound = false;
        break;
      }
      foundXs.push(found / CLIPPER_SCALE);
    }

    if (allFound) {
      return { xs: foundXs, y: cy / CLIPPER_SCALE };
    }
  }

  return {
    xs: targets.map((tx) => tx / CLIPPER_SCALE),
    y: (bounds.minY + bounds.height * 0.35) / CLIPPER_SCALE,
  };
}

/**
 * Create a single tapered horizontal stake pointing backward (-Z) for front-of-cake insertion.
 */
function createSingleRearPinGeometry(
  cx: number,
  cy: number,
  widthMm: number,
  heightMm: number,
  depthMm: number
): THREE.BufferGeometry {
  const hw = widthMm / 2;
  const hh = heightMm / 2;
  const overlap = 0.4; // Embed 0.4mm into topper back face for watertight weld
  const tipLen = Math.min(4.0, depthMm * 0.22);
  const tipScale = 0.35;

  const zFront = overlap;
  const zShoulder = -(depthMm - tipLen);
  const zTip = -depthMm;

  const thw = hw * tipScale;
  const thh = hh * tipScale;

  // Build 12-vertex solid frustum + box (shaft + tapered tip)
  const positions: number[] = [];
  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx3: number, cy3: number, cz3: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx3, cy3, cz3);
  };
  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number]
  ) => {
    pushTri(...a, ...b, ...c);
    pushTri(...a, ...c, ...d);
  };

  // Ring 0 (front embedded in topper, +Z)
  const f0: [number, number, number] = [cx - hw, cy - hh, zFront];
  const f1: [number, number, number] = [cx + hw, cy - hh, zFront];
  const f2: [number, number, number] = [cx + hw, cy + hh, zFront];
  const f3: [number, number, number] = [cx - hw, cy + hh, zFront];

  // Ring 1 (shoulder before tip)
  const s0: [number, number, number] = [cx - hw, cy - hh, zShoulder];
  const s1: [number, number, number] = [cx + hw, cy - hh, zShoulder];
  const s2: [number, number, number] = [cx + hw, cy + hh, zShoulder];
  const s3: [number, number, number] = [cx - hw, cy + hh, zShoulder];

  // Ring 2 (tapered tip end, -Z)
  const t0: [number, number, number] = [cx - thw, cy - thh, zTip];
  const t1: [number, number, number] = [cx + thw, cy - thh, zTip];
  const t2: [number, number, number] = [cx + thw, cy + thh, zTip];
  const t3: [number, number, number] = [cx - thw, cy + thh, zTip];

  // Front cap (+Z)
  pushQuad(f0, f1, f2, f3);
  // Shaft sides
  pushQuad(s0, s1, f1, f0); // bottom
  pushQuad(s1, s2, f2, f1); // right
  pushQuad(s2, s3, f3, f2); // top
  pushQuad(s3, s0, f0, f3); // left
  // Tapered tip sides
  pushQuad(t0, t1, s1, s0); // bottom
  pushQuad(t1, t2, s2, s1); // right
  pushQuad(t2, t3, s3, s2); // top
  pushQuad(t3, t0, s0, s3); // left
  // Tip end cap (-Z)
  pushQuad(t3, t2, t1, t0);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Create 1..3 independent rear horizontal stake geometries (fixed 3x3mm cross-section, configurable depth) at the exact same height.
 */
function createRearStakesGeometries(
  targetPaths: Paths64,
  yShift: number,
  params: TopperParams
): THREE.BufferGeometry[] {
  const count = Math.max(1, Math.min(3, params.cantidadSoportesAtras || 2));
  const pinHalfW = (REAR_STAKE_SIZE_MM / 2) * CLIPPER_SCALE;
  const pinHalfH = (REAR_STAKE_SIZE_MM / 2) * CLIPPER_SCALE;
  const { xs, y } = findLevelRearStakePositions(
    targetPaths,
    pinHalfW,
    pinHalfH,
    count
  );

  return xs.map((x) =>
    createSingleRearPinGeometry(
      x,
      y + yShift,
      REAR_STAKE_SIZE_MM,
      REAR_STAKE_SIZE_MM,
      params.profundidadAtrasMm
    )
  );
}

/**
 * Generate a single, unified filled offset silhouette background following the outer contours of all letters/words.
 */
function createOffsetBackgroundPaths(
  textPaths: Paths64,
  offsetMm: number
): Paths64 {
  const delta = Math.max(0.5, offsetMm) * CLIPPER_SCALE;
  const cleanUnion = unionPaths(textPaths);
  const { outers: rawOuters } = splitOutersAndHoles(cleanUnion);

  const inflated = new Paths64();
  for (const o of rawOuters) {
    const simplified = Clipper.simplifyPath(o.path, 0.04 * CLIPPER_SCALE, true);
    if (simplified.length >= 3 && Clipper.area(simplified) > 0) {
      const offsetPoly = inflateOuterPolygonSmooth(simplified, delta);
      if (offsetPoly.length >= 3) {
        inflated.push(offsetPoly);
      }
    }
  }
  if (inflated.length === 0) return new Paths64();

  const unioned = unionPaths(inflated);
  // Keep only outer polygons (area > 0) so the background is completely filled
  const { outers } = splitOutersAndHoles(unioned);
  let filled = new Paths64();
  for (const o of outers) {
    const simplified = Clipper.simplifyPath(o.path, 0.03 * CLIPPER_SCALE, true);
    if (simplified.length >= 3) {
      filled.push(simplified);
    }
  }

  // If multiple words/lines leave separate background islands, merge them into one unified sign
  if (filled.length > 1) {
    const bridgeWidthMm = Math.max(6.0, offsetMm * 2.5);
    filled = bridgeDisconnectedIslands(filled, bridgeWidthMm);
    const merged = unionPaths(filled);
    const mergedOuters = splitOutersAndHoles(merged).outers;
    const singleFilled = new Paths64();
    for (const o of mergedOuters) {
      singleFilled.push(o.path);
    }
    return singleFilled;
  }

  return filled;
}

/**
 * Main entry point: builds 3D viewer and STL-ready geometries from text + font + params.
 */
export function buildTopperGeometry(
  font: opentype.Font,
  params: TopperParams
): TopperBuildResult | null {
  const trimmed = params.texto.trim();
  if (!trimmed) return null;

  const missingChars = findMissingChars(font, params.texto);
  let lines = params.texto.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return null;

  // Smart word-splitting when auto-juntar is active on a single multi-word line
  if (params.unionModo === 'auto-juntar' && lines.length === 1) {
    lines = splitWordsForAutoJoin(lines[0]);
  }

  // 1. Extract glyphs per line and compute base width (with espaciado = 0) for stable scaling
  const lineGlyphs = lines.map((line) => extractLineGlyphs(font, line));

  // Estimate canonical spacing from target anchoTotalMm
  const baseLinesPaths = lineGlyphs.map((glyphs) => layoutLineStandard(glyphs, 0));
  let maxBaseWidth = 0;
  for (const p of baseLinesPaths) {
    if (p.length === 0) continue;
    const b = getPathsBounds(p);
    maxBaseWidth = Math.max(maxBaseWidth, b.width / CLIPPER_SCALE);
  }
  if (maxBaseWidth <= 0) return null;

  const approxScale = params.anchoTotalMm / maxBaseWidth;
  const spacingCanonical = (params.espaciadoLetrasMm / approxScale) * CLIPPER_SCALE;

  // 2. Layout each line according to unionModo
  const assembledLines: Paths64[] = lineGlyphs.map((glyphs) => {
    if (params.unionModo === 'auto-juntar') {
      return layoutLineAutoJuntar(glyphs, spacingCanonical);
    }
    return layoutLineStandard(glyphs, spacingCanonical);
  });

  // Stack multi-line text vertically
  let combinedPaths = new Paths64();
  if (params.unionModo === 'auto-juntar') {
    combinedPaths = stackRowsAutoJuntar(assembledLines);
  } else {
    let currentYOffset = 0;
    const lineGap = CANONICAL_FONT_SIZE * 0.25 * CLIPPER_SCALE;

    for (let i = 0; i < assembledLines.length; i++) {
      const linePaths = assembledLines[i];
      if (linePaths.length === 0) continue;
      const b = getPathsBounds(linePaths);
      const shifted = Clipper.translatePaths(linePaths, 0, currentYOffset - b.maxY);
      for (const p of shifted) combinedPaths.push(p);
      currentYOffset -= b.height + lineGap;
    }
    combinedPaths = unionPaths(combinedPaths);
  }

  if (combinedPaths.length === 0) return null;

  // 3. Scale exact width to params.anchoTotalMm & center horizontally at X = 0
  const rawBounds = getPathsBounds(combinedPaths);
  const rawWidth = rawBounds.width / CLIPPER_SCALE;
  if (rawWidth <= 0) return null;

  const exactScale = params.anchoTotalMm / rawWidth;
  let scaledPaths = Clipper.scalePaths(combinedPaths, exactScale);

  const scaledBounds = getPathsBounds(scaledPaths);
  const centerX = (scaledBounds.minX + scaledBounds.maxX) * 0.5;
  scaledPaths = Clipper.translatePaths(scaledPaths, -centerX, -scaledBounds.minY);

  // 4. Resolve disconnected islands only when 'conector' is chosen (and no background)
  // In 'auto-juntar', dots and accents were already lowered onto their letters without bridges.
  if (!params.fondoActivo && params.unionModo === 'conector') {
    scaledPaths = bridgeDisconnectedIslands(scaledPaths, params.alturaConectorMm);
  }

  // Record text-only paths & bounds before adding supports/background
  const textOnlyPaths = scaledPaths;
  const textBoundsClipper = getPathsBounds(scaledPaths);
  const textBoundsMm = {
    minX: textBoundsClipper.minX / CLIPPER_SCALE,
    maxX: textBoundsClipper.maxX / CLIPPER_SCALE,
    minY: textBoundsClipper.minY / CLIPPER_SCALE,
    maxY: textBoundsClipper.maxY / CLIPPER_SCALE,
  };

  let viewerTextGeometry: THREE.BufferGeometry;
  let viewerBaseGeometry: THREE.BufferGeometry | null = null;
  let viewerStakeGeometries: THREE.BufferGeometry[] = [];
  let yShift = 0;
  let islandCount = 0;
  let stakeAnchorPaths = textOnlyPaths;
  let bottomStakeDepth = params.grosorTopperMm;

  if (params.fondoActivo) {
    const bgPaths = createOffsetBackgroundPaths(textOnlyPaths, params.fondoOffsetMm);
    stakeAnchorPaths = bgPaths;

    if (params.soporteModo === 'atras') {
      // Flush inlay mode: background surrounds the text at the exact same thickness (Difference)
      const bgInlayPaths = Clipper.Difference(
        roundPaths(bgPaths),
        roundPaths(textOnlyPaths),
        FillRule.NonZero
      );
      const bgRes = pathsToShapes(bgInlayPaths);
      const textRes = pathsToShapes(textOnlyPaths);
      if (bgRes.shapes.length === 0 || textRes.shapes.length === 0) return null;
      islandCount = pathsToShapes(bgPaths).islandCount;

      const bgGeom = new THREE.ExtrudeGeometry(bgRes.shapes, {
        depth: params.grosorTopperMm,
        bevelEnabled: false,
        curveSegments: 1,
      });
      const textGeom = new THREE.ExtrudeGeometry(textRes.shapes, {
        depth: params.grosorTopperMm,
        bevelEnabled: false,
        curveSegments: 1,
      });

      bgGeom.computeBoundingBox();
      textGeom.computeBoundingBox();
      yShift = -Math.min(bgGeom.boundingBox!.min.y, textGeom.boundingBox!.min.y);
      bgGeom.translate(0, yShift, 0);
      textGeom.translate(0, yShift, 0);

      viewerBaseGeometry = bgGeom;
      viewerTextGeometry = textGeom;
    } else {
      // Layered mode (abajo / ninguno): independent backing plate behind the raised text
      bottomStakeDepth = params.grosorFondoMm;
      const bgRes = pathsToShapes(bgPaths);
      const textRes = pathsToShapes(textOnlyPaths);
      if (bgRes.shapes.length === 0 || textRes.shapes.length === 0) return null;
      islandCount = bgRes.islandCount;

      const bgGeom = new THREE.ExtrudeGeometry(bgRes.shapes, {
        depth: params.grosorFondoMm,
        bevelEnabled: false,
        curveSegments: 1,
      });
      const textGeom = new THREE.ExtrudeGeometry(textRes.shapes, {
        depth: params.grosorTopperMm + 0.2,
        bevelEnabled: false,
        curveSegments: 1,
      });
      textGeom.translate(0, 0, Math.max(0, params.grosorFondoMm - 0.2));

      bgGeom.computeBoundingBox();
      textGeom.computeBoundingBox();
      yShift = -Math.min(bgGeom.boundingBox!.min.y, textGeom.boundingBox!.min.y);
      bgGeom.translate(0, yShift, 0);
      textGeom.translate(0, yShift, 0);

      viewerBaseGeometry = bgGeom;
      viewerTextGeometry = textGeom;
    }
  } else {
    // Single-layer topper (text + stakes share same color, stakes as independent objects in 3MF)
    const finalPaths = unionPaths(scaledPaths);
    const res = pathsToShapes(finalPaths);
    if (res.shapes.length === 0) return null;
    islandCount = res.islandCount;

    const mainGeometry = new THREE.ExtrudeGeometry(res.shapes, {
      depth: params.grosorTopperMm,
      bevelEnabled: false,
      curveSegments: 1,
    });

    mainGeometry.computeBoundingBox();
    yShift = -mainGeometry.boundingBox!.min.y;
    mainGeometry.translate(0, yShift, 0);
    viewerTextGeometry = mainGeometry;
  }

  // Generate independent stake geometries (below or rear)
  if (params.soporteModo === 'abajo') {
    viewerStakeGeometries = createBottomStakeGeometries(
      stakeAnchorPaths,
      bottomStakeDepth,
      yShift,
      params
    );
  } else if (params.soporteModo === 'atras') {
    viewerStakeGeometries = createRearStakesGeometries(
      stakeAnchorPaths,
      yShift,
      params
    );
  }

  // Normalize all viewer geometries so bottom of everything (including bottom stakes) rests at Y = 0
  viewerTextGeometry.computeBoundingBox();
  const combinedBox = viewerTextGeometry.boundingBox!.clone();
  if (viewerBaseGeometry) {
    viewerBaseGeometry.computeBoundingBox();
    combinedBox.union(viewerBaseGeometry.boundingBox!);
  }
  for (const sg of viewerStakeGeometries) {
    sg.computeBoundingBox();
    combinedBox.union(sg.boundingBox!);
  }

  const finalViewerYShift = -combinedBox.min.y;
  if (Math.abs(finalViewerYShift) > 1e-4) {
    viewerTextGeometry.translate(0, finalViewerYShift, 0);
    viewerBaseGeometry?.translate(0, finalViewerYShift, 0);
    for (const sg of viewerStakeGeometries) {
      sg.translate(0, finalViewerYShift, 0);
    }
    combinedBox.translate(new THREE.Vector3(0, finalViewerYShift, 0));
  }

  viewerTextGeometry.computeVertexNormals();
  viewerBaseGeometry?.computeVertexNormals();
  for (const sg of viewerStakeGeometries) {
    sg.computeVertexNormals();
  }

  // 8. Build export geometries lying flat on print bed Z = 0 (preserving relative alignment)
  const hasRearSupport = params.soporteModo === 'atras';
  const exportTextGeometry = viewerTextGeometry.clone();
  const exportBaseGeometry = viewerBaseGeometry ? viewerBaseGeometry.clone() : null;
  const exportStakeGeometries = viewerStakeGeometries.map((g) => g.clone());

  if (hasRearSupport) {
    exportTextGeometry.rotateX(Math.PI);
    exportBaseGeometry?.rotateX(Math.PI);
    for (const sg of exportStakeGeometries) {
      sg.rotateX(Math.PI);
    }
  }

  exportTextGeometry.computeBoundingBox();
  const expBox = exportTextGeometry.boundingBox!.clone();
  if (exportBaseGeometry) {
    exportBaseGeometry.computeBoundingBox();
    expBox.union(exportBaseGeometry.boundingBox!);
  }
  for (const sg of exportStakeGeometries) {
    sg.computeBoundingBox();
    expBox.union(sg.boundingBox!);
  }

  const dx = -(expBox.min.x + expBox.max.x) * 0.5;
  const dy = -(expBox.min.y + expBox.max.y) * 0.5;
  const dz = -expBox.min.z;

  exportTextGeometry.translate(dx, dy, dz);
  exportTextGeometry.computeVertexNormals();
  if (exportBaseGeometry) {
    exportBaseGeometry.translate(dx, dy, dz);
    exportBaseGeometry.computeVertexNormals();
  }
  for (const sg of exportStakeGeometries) {
    sg.translate(dx, dy, dz);
    sg.computeVertexNormals();
  }

  const getTriCount = (g: THREE.BufferGeometry) =>
    Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);

  const triangleCount =
    getTriCount(viewerTextGeometry) +
    (viewerBaseGeometry ? getTriCount(viewerBaseGeometry) : 0) +
    viewerStakeGeometries.reduce((acc, g) => acc + getTriCount(g), 0);

  return {
    viewerTextGeometry,
    viewerBaseGeometry,
    viewerStakeGeometries,
    exportTextGeometry,
    exportBaseGeometry,
    exportStakeGeometries,
    metrics: {
      anchoMm: Number((combinedBox.max.x - combinedBox.min.x).toFixed(1)),
      altoTextoMm: Number((textBoundsMm.maxY - textBoundsMm.minY).toFixed(1)),
      altoTotalMm: Number((combinedBox.max.y - combinedBox.min.y).toFixed(1)),
      grosorTotalMm: Number((combinedBox.max.z - combinedBox.min.z).toFixed(1)),
      islasCount: islandCount,
      missingChars,
      triangleCount,
    },
  };
}

function normalize3MFColor(hex: string): string {
  const clean = hex.replace('#', '').trim().toUpperCase();
  return `#${clean.length === 6 ? clean : 'F59E0B'}FF`;
}

function geometryTo3MFMeshXml(geom: THREE.BufferGeometry): string {
  const pos = geom.attributes.position;
  const idx = geom.index;

  // Deduplicate vertices so adjacent triangles share vertex indices (required for manifold 3MF)
  const vertexMap = new Map<string, number>();
  const vLines: string[] = [];
  const tLines: string[] = [];

  const getVertexIndex = (rawIdx: number): number => {
    const x = pos.getX(rawIdx).toFixed(4);
    const y = pos.getY(rawIdx).toFixed(4);
    const z = pos.getZ(rawIdx).toFixed(4);
    const key = `${x},${y},${z}`;
    const existing = vertexMap.get(key);
    if (existing !== undefined) return existing;
    const newIdx = vLines.length;
    vertexMap.set(key, newIdx);
    vLines.push(`<vertex x="${x}" y="${y}" z="${z}"/>`);
    return newIdx;
  };

  const triCount = idx ? idx.count : pos.count;
  for (let i = 0; i < triCount; i += 3) {
    const a = getVertexIndex(idx ? idx.getX(i) : i);
    const b = getVertexIndex(idx ? idx.getX(i + 1) : i + 1);
    const c = getVertexIndex(idx ? idx.getX(i + 2) : i + 2);
    // Skip degenerate zero-area triangles
    if (a === b || b === c || a === c) continue;
    tLines.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  }

  return `<mesh><vertices>${vLines.join('')}</vertices><triangles>${tLines.join('')}</triangles></mesh>`;
}

/**
 * Export single or dual-color topper geometries as a standard 3MF archive (.3mf),
 * keeping each stake as an independent movable component inside the assembly.
 */
export async function exportTopperTo3MFBlob(
  result: TopperBuildResult,
  textColorHex: string,
  baseColorHex: string
): Promise<Blob> {
  const textColor = normalize3MFColor(textColorHex);
  const baseColor = normalize3MFColor(baseColorHex);

  const hasBase = Boolean(result.exportBaseGeometry);
  const materialsXml = hasBase
    ? `<basematerials id="1"><base name="Letras" displaycolor="${textColor}"/><base name="Fondo" displaycolor="${baseColor}"/></basematerials>`
    : `<basematerials id="1"><base name="Topper" displaycolor="${textColor}"/></basematerials>`;

  const objects: string[] = [];
  const componentIds: number[] = [];
  let nextId = 2;

  const textObjId = nextId++;
  objects.push(
    `<object id="${textObjId}" name="Letras" type="model" pid="1" pindex="0">${geometryTo3MFMeshXml(result.exportTextGeometry)}</object>`
  );
  componentIds.push(textObjId);

  if (result.exportBaseGeometry) {
    const baseObjId = nextId++;
    objects.push(
      `<object id="${baseObjId}" name="Fondo" type="model" pid="1" pindex="1">${geometryTo3MFMeshXml(result.exportBaseGeometry)}</object>`
    );
    componentIds.push(baseObjId);
  }

  const stakePindex = hasBase ? '1' : '0';
  result.exportStakeGeometries.forEach((sg, idx) => {
    const stakeId = nextId++;
    objects.push(
      `<object id="${stakeId}" name="Estaca ${idx + 1}" type="model" pid="1" pindex="${stakePindex}">${geometryTo3MFMeshXml(sg)}</object>`
    );
    componentIds.push(stakeId);
  });

  let buildItemId = textObjId;
  if (componentIds.length > 1) {
    const assemblyId = nextId++;
    const compTags = componentIds
      .map((id) => `<component objectid="${id}"/>`)
      .join('');
    objects.push(
      `<object id="${assemblyId}" name="Topper MaCalis" type="model"><components>${compTags}</components></object>`
    );
    buildItemId = assemblyId;
  }

  const modelXml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<model unit="millimeter" xml:lang="es" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">` +
    `<metadata name="Application">MaCali's Topper Studio</metadata>` +
    `<resources>${materialsXml}${objects.join('')}</resources>` +
    `<build><item objectid="${buildItemId}"/></build>` +
    `</model>`;

  const contentTypesXml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>` +
    `</Types>`;

  const relsXml =
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2015/02/3dmodel"/>` +
    `</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('3D/3dmodel.model', modelXml);

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

/**
 * Export BufferGeometry as binary STL Blob.
 */
export function exportGeometryToSTLBlob(geometry: THREE.BufferGeometry): Blob {
  const exporter = new STLExporter();
  const mesh = new THREE.Mesh(geometry);
  const buffer = exporter.parse(mesh, { binary: true }) as DataView;
  return new Blob([buffer.buffer as ArrayBuffer], { type: 'model/stl' });
}
