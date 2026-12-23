import { InkStroke, LessonItem, MindNode } from '../types';
import { evaluateMath } from './mathEval';

function plotPoints(expr: string, boardW = 1000, boardH = 700, color = '#c92a2a'): InkStroke[] {
  const cx = boardW / 2;
  const cy = boardH / 2;
  const step = 35;
  const maxX = cx / step;
  const maxY = cy / step;
  const segs: Array<[number, number][]> = [];
  let cur: [number, number][] = [];

  for (let x = -maxX; x <= maxX; x += 0.08) {
    let y: number;
    try {
      y = evaluateMath(expr, { deg: false, x });
    } catch {
      y = NaN;
    }
    if (Number.isFinite(y) && Math.abs(y) <= maxY + 1) {
      cur.push([
        Math.round((cx + step * x) * 10) / 10,
        Math.round((cy - step * y) * 10) / 10,
      ]);
    } else {
      if (cur.length > 1) segs.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) segs.push(cur);

  return segs.map((points, i) => ({
    id: `seed-plot-${i}`,
    kind: 'free',
    color,
    width: 3,
    points,
  }));
}

export function buildStarterItems(): LessonItem[] {
  const now = Date.now();

  const physicsStarter: LessonItem = {
    id: 'starter-physics-1',
    subj: 'Physics',
    type: 'note',
    title: 'Projectile Motion & Vectors',
    tpl: 'fine',
    text:
      'Projectile Motion — Key Equations\n' +
      'Horizontal velocity:  vₓ = u · cos(θ)\n' +
      'Vertical velocity:    vᵧ = u · sin(θ) − g·t\n' +
      'Time of flight:       T = (2u · sin θ) / g\n' +
      'Maximum height:       H = (u² · sin²θ) / 2g\n' +
      'Horizontal range:     R = (u² · sin 2θ) / g\n',
    ink: [
      {
        id: 'p-vec-1',
        kind: 'shape',
        shape: 'arrow',
        color: '#7c1627',
        width: 3.5,
        points: [[160, 560], [790, 560]],
      },
      {
        id: 'p-vec-2',
        kind: 'shape',
        shape: 'arrow',
        color: '#14213d',
        width: 3.5,
        points: [[160, 560], [160, 320]],
      },
      {
        id: 'p-vec-3',
        kind: 'shape',
        shape: 'arrow',
        color: '#c92a2a',
        width: 4,
        points: [[160, 560], [340, 415]],
      },
      {
        id: 'p-arc',
        kind: 'free',
        color: '#1d4ed8',
        width: 3,
        points: Array.from({ length: 40 }, (_, i) => {
          const t = i / 39;
          const x = 160 + t * 560;
          const y = 560 - Math.sin(t * Math.PI) * 200;
          return [Math.round(x), Math.round(y)] as [number, number];
        }),
      },
    ],
    updatedAt: now,
  };

  const chemistryStarter: LessonItem = {
    id: 'starter-chemistry-1',
    subj: 'Chemistry',
    type: 'note',
    title: 'Atomic Structure & Bonding',
    tpl: 'grid',
    text:
      'Chemical Equilibrium & Acid-Base Review\n' +
      '• Water auto-ionization:  2H₂O(l) ⇌ H₃O⁺(aq) + OH⁻(aq)\n' +
      '• Neutralization:         HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)\n' +
      '• Ideal Gas Law:          PV = nRT   (R = 8.314 J·mol⁻¹·K⁻¹)\n' +
      '\nOpen Subject Labs → Periodic Table or Lab Apparatus to stamp diagrams onto this board.',
    ink: [
      {
        id: 'c-ring-1',
        kind: 'shape',
        shape: 'circle',
        color: '#7c1627',
        width: 2.5,
        points: [[500, 480], [565, 480]],
      },
      {
        id: 'c-ring-2',
        kind: 'shape',
        shape: 'circle',
        color: '#1d4ed8',
        width: 2,
        points: [[500, 480], [615, 480]],
      },
      {
        id: 'c-nuc',
        kind: 'shape',
        shape: 'circle',
        color: '#c92a2a',
        fill: '#f8e4e8',
        width: 2.5,
        points: [[500, 480], [520, 480]],
      },
    ],
    updatedAt: now - 1000,
  };

  const mathStarter: LessonItem = {
    id: 'starter-math-1',
    subj: 'Math',
    type: 'note',
    title: 'Quadratic & Trig Functions',
    tpl: 'grid',
    text: 'y = 0.2x² − 3   (Open Subject Labs → Function Plotter to add curves)',
    ink: [
      {
        id: 'm-axes',
        kind: 'axes',
        color: '#14213d',
        width: 2,
        points: [[0, 0], [1000, 700]],
      },
      ...plotPoints('0.2*x^2 - 3', 1000, 700, '#c92a2a'),
      ...plotPoints('2*sin(x)', 1000, 700, '#1d4ed8'),
    ],
    updatedAt: now - 2000,
  };

  const englishStarter: LessonItem = {
    id: 'starter-english-1',
    subj: 'English',
    type: 'note',
    title: 'Handwriting & Formal Letter',
    tpl: 'english4',
    text:
      'Date: 20 December 2026\n' +
      'To: The Principal, Master Coaching\n' +
      'Subject: Application for Science Lab Session\n\n' +
      'Respected Sir / Madam,\n' +
      'With due respect, we would like to request an extra practical\n' +
      'session for Optics and Titration experiments this Friday.',
    ink: [],
    updatedAt: now - 3000,
  };

  const ictNodes: MindNode[] = [
    { id: 'n1', parentId: null, text: 'Computer Network', x: 420, y: 270, color: '#7c1627' },
    { id: 'n2', parentId: 'n1', text: 'LAN (Local)', x: 160, y: 120, color: '#1d4ed8' },
    { id: 'n3', parentId: 'n1', text: 'WAN (Wide)', x: 690, y: 120, color: '#15803d' },
    { id: 'n4', parentId: 'n1', text: 'Protocols (TCP/IP)', x: 160, y: 420, color: '#d97706' },
    { id: 'n5', parentId: 'n1', text: 'Security & Firewall', x: 690, y: 420, color: '#c92a2a' },
  ];

  const ictStarter: LessonItem = {
    id: 'starter-ict-1',
    subj: 'ICT',
    type: 'mindmap',
    title: 'Networking Overview Map',
    nodes: ictNodes,
    updatedAt: now - 4000,
  };

  return [
    physicsStarter,
    chemistryStarter,
    mathStarter,
    englishStarter,
    ictStarter,
  ];
}
