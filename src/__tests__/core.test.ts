import { describe, expect, it } from 'vitest';
import { evaluateMath } from '../lib/mathEval';
import { normalizeBdPhone, buildWhatsAppUrl, clampFee, clampStr } from '../lib/tutorStore';
import { pointInPolygon, svgToDataUrl, translateStroke } from '../lib/inkEngine';
import { extractEquationsFromText } from '../components/labs/MathLab';
import type { InkStroke } from '../types';

describe('mathEval (Multi-Graph Plotter engine)', () => {
  it('evaluates polynomials and trig functions accurately', () => {
    expect(evaluateMath('x^2 - 4', { x: 3 })).toBeCloseTo(5, 6);
    expect(evaluateMath('2*x - 1', { x: 2 })).toBeCloseTo(3, 6);
    expect(evaluateMath('sin(90)', { deg: true })).toBeCloseTo(1, 6);
    expect(evaluateMath('cos(0)', { deg: false })).toBeCloseTo(1, 6);
  });
});

describe('extractEquationsFromText', () => {
  it('extracts plottable equations and normalizes unicode operators', () => {
    const sample = `
      Plot y = x² − 4
      and f(x) = 2×x + 1
      note: hello world
    `;
    const eqs = extractEquationsFromText(sample);
    expect(eqs).toContain('x^2 - 4');
    expect(eqs).toContain('2*x + 1');
    expect(eqs.length).toBe(2);
  });
});

describe('inkEngine helpers', () => {
  it('translates freehand stroke points without mutating original', () => {
    const orig: InkStroke = {
      id: 's1',
      kind: 'free',
      color: '#7c1627',
      width: 2,
      points: [[10, 20], [30, 40]],
    };
    const moved = translateStroke(orig, 15, -5);
    expect(moved.points).toEqual([[25, 15], [45, 35]]);
    expect(orig.points).toEqual([[10, 20], [30, 40]]);
  });

  it('detects polygon containment accurately', () => {
    const square: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];
    expect(pointInPolygon([50, 50], square)).toBe(true);
    expect(pointInPolygon([150, 50], square)).toBe(false);
  });

  it('encodes SVG strings as valid data URLs', () => {
    const url = svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    expect(url.startsWith('data:image/svg+xml')).toBe(true);
  });
});

describe('tutorStore phone & WhatsApp helpers', () => {
  it('normalizes Bangladeshi numbers consistently', () => {
    expect(normalizeBdPhone('01712345678')).toBe('8801712345678');
    expect(normalizeBdPhone('+8801812-345678')).toBe('8801812345678');
    expect(normalizeBdPhone('8801912345678')).toBe('8801912345678');
  });

  it('builds encoded WhatsApp links', () => {
    const url = buildWhatsAppUrl('01712345678', 'Score: 8/10');
    expect(url).toContain('8801712345678');
    expect(url).toContain('Score%3A%208%2F10');
  });

  it('clamps strings and fees safely', () => {
    expect(clampStr('abcdef', 3)).toBe('abc');
    expect(clampFee(-50)).toBe(0);
    expect(clampFee(500)).toBe(500);
  });
});
