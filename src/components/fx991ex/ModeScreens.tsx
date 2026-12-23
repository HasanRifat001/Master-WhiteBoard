import React, { useState } from 'react';
import {
  cAbs,
  cAdd,
  cArg,
  cConj,
  cDiv,
  cMul,
  cPow,
  cSqrt,
  cSub,
  chi2CDF,
  convertAllBases,
  emptySheetGrid,
  evaluateSheetCell,
  fmtMatrix,
  fmtVec,
  formatComplex,
  fromBase,
  geometricCDF,
  geometricPMF,
  logicAnd,
  logicNot,
  logicOr,
  logicXor,
  matAdd,
  matDet,
  matInverse,
  matMul,
  matPow,
  matRef,
  matRref,
  matSub,
  matTranspose,
  Matrix,
  normCDF,
  normInvCDF,
  normPDF,
  parseComplex,
  poissonCDF,
  poissonPMF,
  binomialCDF,
  binomialPMF,
  SHEET_COLS,
  solveCubic,
  solveInequalityQuad,
  solveLinear,
  solveQuadratic,
  solveQuartic,
  stat1Var,
  stat2Var,
  tCDF,
  vAdd,
  vAngle,
  vCross,
  vDot,
  vMag,
  vSub,
  vUnit,
  Vec3,
} from '../../lib/fx991ex/solvers';
import { evaluate } from '../../lib/fx991ex/calculator';

interface ModeProps {
  onSendResult?: (text: string) => void;
}

const lcdBtn =
  'rounded border border-[#182418]/45 bg-[#182418]/15 px-2 py-0.5 text-[10px] font-bold text-[#142014] hover:bg-[#182418]/25 active:scale-95';
const lcdInp =
  'border-b border-[#182418]/50 bg-transparent px-1 py-0.5 text-[10px] font-mono text-[#142014] outline-none focus:border-[#142014]';
const lcdSel =
  'rounded border border-[#182418]/40 bg-[#b8c6a8] px-1 py-0.5 text-[10px] font-mono text-[#142014] outline-none';

const ModeHeader: React.FC<{ title: string; onSend?: () => void }> = ({ title, onSend }) => (
  <div className="mb-1.5 flex items-center justify-between border-b border-[#182418]/25 pb-0.5">
    <span className="text-[10px] font-bold tracking-wider text-[#182418]">{title}</span>
    {onSend && (
      <button type="button" onClick={onSend} className="rounded bg-[#182418]/20 px-1.5 py-0.5 text-[9px] font-bold hover:bg-[#182418]/30">
        Board ↵
      </button>
    )}
  </div>
);

// 1. COMPLEX
export const ComplexModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [aStr, setAStr] = useState('3+4i');
  const [bStr, setBStr] = useState('1-2i');
  const [op, setOp] = useState<'+' | '-' | '*' | '/' | 'abs' | 'arg' | 'conj' | 'sq' | 'sqrt'>('+');
  const [polar, setPolar] = useState(false);
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const calc = () => {
    try {
      const a = parseComplex(aStr);
      if (!a) throw new Error('Invalid z1');
      if (op === 'abs') {
        setRes(`|z₁| = ${parseFloat(cAbs(a).toPrecision(10))}`);
      } else if (op === 'arg') {
        setRes(`arg(z₁) = ${parseFloat(cArg(a).toPrecision(10))}°`);
      } else if (op === 'conj') {
        setRes(formatComplex(cConj(a), polar));
      } else if (op === 'sq') {
        setRes(formatComplex(cPow(a, 2), polar));
      } else if (op === 'sqrt') {
        setRes(formatComplex(cSqrt(a), polar));
      } else {
        const b = parseComplex(bStr);
        if (!b) throw new Error('Invalid z2');
        const c = op === '+' ? cAdd(a, b) : op === '-' ? cSub(a, b) : op === '*' ? cMul(a, b) : cDiv(a, b);
        setRes(formatComplex(c, polar));
      }
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
      setRes('');
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="COMPLEX (a+bi)" onSend={res && onSendResult ? () => onSendResult(`Complex: ${res}`) : undefined} />
      <div className="flex items-center gap-1.5">
        <span className="text-[10px]">z₁:</span>
        <input value={aStr} onChange={(e) => setAStr(e.target.value)} className={`${lcdInp} w-20`} />
        <select value={op} onChange={(e) => setOp(e.target.value as typeof op)} className={lcdSel}>
          <option value="+">+</option>
          <option value="-">−</option>
          <option value="*">×</option>
          <option value="/">÷</option>
          <option value="abs">|z₁|</option>
          <option value="arg">arg</option>
          <option value="conj">conj</option>
          <option value="sq">z₁²</option>
          <option value="sqrt">√z₁</option>
        </select>
        {!['abs', 'arg', 'conj', 'sq', 'sqrt'].includes(op) && (
          <>
            <span className="text-[10px]">z₂:</span>
            <input value={bStr} onChange={(e) => setBStr(e.target.value)} className={`${lcdInp} w-20`} />
          </>
        )}
      </div>
      <div className="flex items-center gap-2 pt-0.5">
        <button type="button" onClick={calc} className={lcdBtn}>=</button>
        <button type="button" onClick={() => setPolar((v) => !v)} className={lcdBtn}>
          {polar ? 'r∠θ' : 'a+bi'}
        </button>
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <div className="text-right text-sm font-bold">{res}</div>}
    </div>
  );
};

// 2. BASE-N
export const BaseNModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [valA, setValA] = useState('42');
  const [baseA, setBaseA] = useState<2 | 8 | 10 | 16>(10);
  const [valB, setValB] = useState('15');
  const [logicOp, setLogicOp] = useState<'NONE' | 'AND' | 'OR' | 'XOR' | 'NOT'>('NONE');
  const [out, setOut] = useState<{ dec: string; bin: string; oct: string; hex: string } | null>(null);
  const [err, setErr] = useState('');

  const compute = () => {
    try {
      const a = fromBase(valA, baseA);
      let finalVal = a;
      if (logicOp === 'NOT') {
        finalVal = logicNot(a);
      } else if (logicOp !== 'NONE') {
        const b = fromBase(valB, baseA);
        finalVal = logicOp === 'AND' ? logicAnd(a, b) : logicOp === 'OR' ? logicOr(a, b) : logicXor(a, b);
      }
      setOut(convertAllBases(finalVal));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Input Error');
      setOut(null);
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader
        title="BASE-N & LOGIC"
        onSend={
          out && onSendResult
            ? () => onSendResult(`DEC: ${out.dec}\nHEX: ${out.hex}\nOCT: ${out.oct}\nBIN: ${out.bin}`)
            : undefined
        }
      />
      <div className="flex flex-wrap items-center gap-1">
        <select value={baseA} onChange={(e) => setBaseA(Number(e.target.value) as typeof baseA)} className={lcdSel}>
          <option value={10}>DEC</option>
          <option value={2}>BIN</option>
          <option value={8}>OCT</option>
          <option value={16}>HEX</option>
        </select>
        <input value={valA} onChange={(e) => setValA(e.target.value)} className={`${lcdInp} w-20`} />
        <select value={logicOp} onChange={(e) => setLogicOp(e.target.value as typeof logicOp)} className={lcdSel}>
          <option value="NONE">Conv</option>
          <option value="AND">AND</option>
          <option value="OR">OR</option>
          <option value="XOR">XOR</option>
          <option value="NOT">NOT</option>
        </select>
        {logicOp !== 'NONE' && logicOp !== 'NOT' && (
          <input value={valB} onChange={(e) => setValB(e.target.value)} className={`${lcdInp} w-16`} />
        )}
        <button type="button" onClick={compute} className={lcdBtn}>=</button>
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {out && (
        <div className="grid grid-cols-2 gap-x-2 text-[9px]">
          <div><b>DEC:</b> {out.dec}</div>
          <div><b>HEX:</b> {out.hex}</div>
          <div><b>OCT:</b> {out.oct}</div>
          <div className="truncate" title={out.bin}><b>BIN:</b> {out.bin}</div>
        </div>
      )}
    </div>
  );
};

// 3. MATRIX
export const MatrixModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [size, setSize] = useState<2 | 3>(2);
  const [matA, setMatA] = useState<string[][]>([
    ['2', '1', '0'],
    ['1', '3', '1'],
    ['0', '1', '2'],
  ]);
  const [matB, setMatB] = useState<string[][]>([
    ['1', '0', '0'],
    ['0', '1', '0'],
    ['0', '0', '1'],
  ]);
  const [op, setOp] = useState<'det' | 'inv' | 'trans' | 'sq' | 'rref' | 'add' | 'sub' | 'mul'>('det');
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const toNumMat = (raw: string[][]): Matrix =>
    Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => parseFloat(raw[r]?.[c] || '0') || 0)
    );

  const calc = () => {
    try {
      const A = toNumMat(matA);
      const B = toNumMat(matB);
      if (op === 'det') setRes(`det(A) = ${parseFloat(matDet(A).toPrecision(10))}`);
      else if (op === 'inv') setRes(fmtMatrix(matInverse(A)));
      else if (op === 'trans') setRes(fmtMatrix(matTranspose(A)));
      else if (op === 'sq') setRes(fmtMatrix(matPow(A, 2)));
      else if (op === 'rref') setRes(fmtMatrix(matRref(A)));
      else if (op === 'add') setRes(fmtMatrix(matAdd(A, B)));
      else if (op === 'sub') setRes(fmtMatrix(matSub(A, B)));
      else if (op === 'mul') setRes(fmtMatrix(matMul(A, B)));
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Matrix Error');
      setRes('');
    }
  };

  const setCell = (which: 'A' | 'B', r: number, c: number, v: string) => {
    const fn = which === 'A' ? setMatA : setMatB;
    fn((prev) => prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? v : cell)) : row)));
  };

  const needsB = op === 'add' || op === 'sub' || op === 'mul';

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title={`MATRIX (${size}×${size})`} onSend={res && onSendResult ? () => onSendResult(`Matrix ${op}:\n${res}`) : undefined} />
      <div className="flex flex-wrap items-center gap-1">
        <select value={size} onChange={(e) => setSize(Number(e.target.value) as 2 | 3)} className={lcdSel}>
          <option value={2}>2×2</option>
          <option value={3}>3×3</option>
        </select>
        <select value={op} onChange={(e) => setOp(e.target.value as typeof op)} className={lcdSel}>
          <option value="det">det(A)</option>
          <option value="inv">A⁻¹</option>
          <option value="trans">Aᵀ</option>
          <option value="sq">A²</option>
          <option value="rref">RREF(A)</option>
          <option value="add">A+B</option>
          <option value="sub">A−B</option>
          <option value="mul">A×B</option>
        </select>
        <button type="button" onClick={calc} className={lcdBtn}>=</button>
        <button type="button" onClick={() => {
          try {
            setRes(fmtMatrix(matRef(toNumMat(matA))));
            setErr('');
          } catch (e) {
            setErr(e instanceof Error ? e.message : 'Error');
          }
        }} className={lcdBtn}>REF</button>
      </div>
      <div className="flex gap-3">
        <div>
          <div className="text-[8px] font-bold opacity-70">MatA</div>
          {Array.from({ length: size }, (_, r) => (
            <div key={r} className="flex gap-1">
              {Array.from({ length: size }, (_, c) => (
                <input
                  key={c}
                  value={matA[r][c]}
                  onChange={(e) => setCell('A', r, c, e.target.value)}
                  className={`${lcdInp} w-8 text-center text-[9px]`}
                />
              ))}
            </div>
          ))}
        </div>
        {needsB && (
          <div>
            <div className="text-[8px] font-bold opacity-70">MatB</div>
            {Array.from({ length: size }, (_, r) => (
              <div key={r} className="flex gap-1">
                {Array.from({ length: size }, (_, c) => (
                  <input
                    key={c}
                    value={matB[r][c]}
                    onChange={(e) => setCell('B', r, c, e.target.value)}
                    className={`${lcdInp} w-8 text-center text-[9px]`}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <pre className="whitespace-pre-wrap text-[9px] font-bold leading-tight">{res}</pre>}
    </div>
  );
};

// 4. VECTOR (3D)
export const VectorModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [va, setVa] = useState(['1', '2', '3']);
  const [vb, setVb] = useState(['4', '-1', '2']);
  const [op, setOp] = useState<'dot' | 'cross' | 'add' | 'sub' | 'magA' | 'unitA' | 'angle'>('dot');
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const calc = () => {
    try {
      const a: Vec3 = [parseFloat(va[0]) || 0, parseFloat(va[1]) || 0, parseFloat(va[2]) || 0];
      const b: Vec3 = [parseFloat(vb[0]) || 0, parseFloat(vb[1]) || 0, parseFloat(vb[2]) || 0];
      if (op === 'dot') setRes(`A·B = ${parseFloat(vDot(a, b).toPrecision(10))}`);
      else if (op === 'cross') setRes(`A×B = ${fmtVec(vCross(a, b))}`);
      else if (op === 'add') setRes(`A+B = ${fmtVec(vAdd(a, b))}`);
      else if (op === 'sub') setRes(`A−B = ${fmtVec(vSub(a, b))}`);
      else if (op === 'magA') setRes(`|A| = ${parseFloat(vMag(a).toPrecision(10))}`);
      else if (op === 'unitA') setRes(`Â = ${fmtVec(vUnit(a))}`);
      else if (op === 'angle') setRes(`∠ = ${parseFloat(vAngle(a, b).toPrecision(8))}°`);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Vector Error');
      setRes('');
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="VECTOR (3D)" onSend={res && onSendResult ? () => onSendResult(`Vector: ${res}`) : undefined} />
      <div className="flex items-center gap-1 text-[9px]">
        <span>A:</span>
        {['i', 'j', 'k'].map((axis, i) => (
          <input key={axis} value={va[i]} onChange={(e) => setVa(va.map((x, j) => (j === i ? e.target.value : x)))} className={`${lcdInp} w-9 text-center`} />
        ))}
      </div>
      <div className="flex items-center gap-1 text-[9px]">
        <span>B:</span>
        {['i', 'j', 'k'].map((axis, i) => (
          <input key={axis} value={vb[i]} onChange={(e) => setVb(vb.map((x, j) => (j === i ? e.target.value : x)))} className={`${lcdInp} w-9 text-center`} />
        ))}
      </div>
      <div className="flex items-center gap-1">
        <select value={op} onChange={(e) => setOp(e.target.value as typeof op)} className={lcdSel}>
          <option value="dot">A·B (Dot)</option>
          <option value="cross">A×B (Cross)</option>
          <option value="add">A+B</option>
          <option value="sub">A−B</option>
          <option value="magA">|A|</option>
          <option value="unitA">Unit Â</option>
          <option value="angle">Angle θ</option>
        </select>
        <button type="button" onClick={calc} className={lcdBtn}>=</button>
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <div className="text-right text-[11px] font-bold">{res}</div>}
    </div>
  );
};

// 5. STATISTICS
export const StatModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [tab, setTab] = useState<'1var' | '2var'>('1var');
  const [xInput, setXInput] = useState('10, 15, 20, 25, 30');
  const [yInput, setYInput] = useState('22, 28, 35, 41, 49');
  const [res1, setRes1] = useState<ReturnType<typeof stat1Var>>(null);
  const [res2, setRes2] = useState<ReturnType<typeof stat2Var>>(null);

  const parseNums = (s: string) =>
    s.split(/[\s,;]+/).map((v) => parseFloat(v)).filter((n) => !Number.isNaN(n));

  const calc = () => {
    const xs = parseNums(xInput);
    if (tab === '1var') {
      setRes1(stat1Var(xs));
      setRes2(null);
    } else {
      const ys = parseNums(yInput);
      const len = Math.min(xs.length, ys.length);
      setRes2(stat2Var(xs.slice(0, len), ys.slice(0, len)));
      setRes1(null);
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader
        title="STATISTICS"
        onSend={
          onSendResult && (res1 || res2)
            ? () => {
                if (res1) onSendResult(`STAT n=${res1.n}, x̄=${+res1.mean.toPrecision(6)}, σ=${+res1.popStd.toPrecision(6)}, s=${+res1.sampleStd.toPrecision(6)}`);
                if (res2) onSendResult(`Reg: y = ${+res2.a.toPrecision(5)} + ${+res2.b.toPrecision(5)}x, r=${+res2.r.toPrecision(5)}`);
              }
            : undefined
        }
      />
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setTab('1var')} className={`${lcdBtn} ${tab === '1var' ? 'bg-[#182418]/30' : ''}`}>1-Var</button>
        <button type="button" onClick={() => setTab('2var')} className={`${lcdBtn} ${tab === '2var' ? 'bg-[#182418]/30' : ''}`}>Reg y=a+bx</button>
        <button type="button" onClick={calc} className={lcdBtn}>Calc</button>
      </div>
      <div className="flex items-center gap-1 text-[9px]">
        <span>x:</span>
        <input value={xInput} onChange={(e) => setXInput(e.target.value)} className={`${lcdInp} flex-1`} />
      </div>
      {tab === '2var' && (
        <div className="flex items-center gap-1 text-[9px]">
          <span>y:</span>
          <input value={yInput} onChange={(e) => setYInput(e.target.value)} className={`${lcdInp} flex-1`} />
        </div>
      )}
      {res1 && (
        <div className="grid grid-cols-2 gap-x-2 text-[9px]">
          <div>n = <b>{res1.n}</b></div>
          <div>x̄ = <b>{+res1.mean.toPrecision(6)}</b></div>
          <div>σx = <b>{+res1.popStd.toPrecision(6)}</b></div>
          <div>sx = <b>{+res1.sampleStd.toPrecision(6)}</b></div>
          <div>Σx = <b>{+res1.sum.toPrecision(6)}</b></div>
          <div>Med = <b>{+res1.median.toPrecision(6)}</b></div>
        </div>
      )}
      {res2 && (
        <div className="grid grid-cols-2 gap-x-2 text-[9px]">
          <div className="col-span-2">y = <b>{+res2.a.toPrecision(5)}</b> + <b>{+res2.b.toPrecision(5)}</b>x</div>
          <div>r = <b>{+res2.r.toPrecision(6)}</b></div>
          <div>R² = <b>{+res2.r2.toPrecision(6)}</b></div>
        </div>
      )}
    </div>
  );
};

// 6. DISTRIBUTION
export const DistributionModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [dist, setDist] = useState<'normCDF' | 'normPDF' | 'invNorm' | 'tCDF' | 'chi2' | 'binom' | 'poisson' | 'geom'>('normCDF');
  const [p1, setP1] = useState('1.96');
  const [p2, setP2] = useState('0');
  const [p3, setP3] = useState('1');
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const calc = () => {
    try {
      const a = parseFloat(p1);
      const b = parseFloat(p2);
      const c = parseFloat(p3);
      let v = 0;
      if (dist === 'normCDF') v = normCDF((a - b) / (c || 1));
      else if (dist === 'normPDF') v = normPDF(a, b, c || 1);
      else if (dist === 'invNorm') v = normInvCDF(a, b, c || 1);
      else if (dist === 'tCDF') v = tCDF(a, b || 1);
      else if (dist === 'chi2') v = chi2CDF(a, b || 1);
      else if (dist === 'binom') v = binomialCDF(a, b, c);
      else if (dist === 'poisson') v = poissonCDF(a, b);
      else if (dist === 'geom') v = geometricCDF(a, b);
      setRes(`${dist} = ${parseFloat(v.toPrecision(8))}`);
      if (dist === 'binom') setRes(`CDF=${+v.toPrecision(6)} | PMF=${+binomialPMF(a, b, c).toPrecision(6)}`);
      if (dist === 'poisson') setRes(`CDF=${+v.toPrecision(6)} | PMF=${+poissonPMF(a, b).toPrecision(6)}`);
      if (dist === 'geom') setRes(`CDF=${+v.toPrecision(6)} | PMF=${+geometricPMF(a, b).toPrecision(6)}`);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Domain Error');
      setRes('');
    }
  };

  const labels: Record<typeof dist, [string, string, string]> = {
    normCDF: ['x', 'μ', 'σ'],
    normPDF: ['x', 'μ', 'σ'],
    invNorm: ['Area', 'μ', 'σ'],
    tCDF: ['t', 'df', ''],
    chi2: ['χ²', 'df', ''],
    binom: ['k', 'n', 'p'],
    poisson: ['k', 'λ', ''],
    geom: ['k', 'p', ''],
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="DISTRIBUTION" onSend={res && onSendResult ? () => onSendResult(res) : undefined} />
      <div className="flex items-center gap-1">
        <select value={dist} onChange={(e) => setDist(e.target.value as typeof dist)} className={lcdSel}>
          <option value="normCDF">Normal CD</option>
          <option value="normPDF">Normal PD</option>
          <option value="invNorm">Inverse Normal</option>
          <option value="tCDF">Student t CD</option>
          <option value="chi2">Chi-Square CD</option>
          <option value="binom">Binomial</option>
          <option value="poisson">Poisson</option>
          <option value="geom">Geometric</option>
        </select>
        <button type="button" onClick={calc} className={lcdBtn}>=</button>
      </div>
      <div className="flex items-center gap-2 text-[9px]">
        <label className="flex items-center gap-0.5">{labels[dist][0]}:<input value={p1} onChange={(e) => setP1(e.target.value)} className={`${lcdInp} w-10`} /></label>
        <label className="flex items-center gap-0.5">{labels[dist][1]}:<input value={p2} onChange={(e) => setP2(e.target.value)} className={`${lcdInp} w-10`} /></label>
        {labels[dist][2] && (
          <label className="flex items-center gap-0.5">{labels[dist][2]}:<input value={p3} onChange={(e) => setP3(e.target.value)} className={`${lcdInp} w-10`} /></label>
        )}
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <div className="text-right text-[10px] font-bold">{res}</div>}
    </div>
  );
};

// 7. SPREADSHEET (safe mathjs evaluator, zero eval!)
export const SpreadsheetModeScreen: React.FC = () => {
  const [grid, setGrid] = useState<string[][]>(() => {
    const g = emptySheetGrid();
    g[0][0] = '10';
    g[1][0] = '20';
    g[2][0] = '30';
    g[3][0] = '=SUM(A1:A3)';
    return g;
  });
  const [sel, setSel] = useState({ r: 3, c: 0 });
  const cols = ['A', 'B', 'C', 'D', 'E'].slice(0, SHEET_COLS);

  const updateCell = (r: number, c: number, val: string) => {
    setGrid((prev) => prev.map((row, ri) => (ri === r ? row.map((cell, ci) => (ci === c ? val : cell)) : row)));
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="SPREADSHEET (A1:E45)" />
      <div className="flex items-center gap-1 text-[9px]">
        <span className="font-bold">{cols[sel.c]}{sel.r + 1}=</span>
        <input
          value={grid[sel.r][sel.c]}
          onChange={(e) => updateCell(sel.r, sel.c, e.target.value)}
          placeholder="value or =SUM(A1:A3)"
          className={`${lcdInp} flex-1`}
        />
      </div>
      <div className="max-h-[72px] overflow-auto rounded border border-[#182418]/25">
        <table className="w-full border-collapse text-[8px]">
          <thead>
            <tr className="bg-[#182418]/15">
              <th className="w-5 border border-[#182418]/20">#</th>
              {cols.map((c) => (
                <th key={c} className="border border-[#182418]/20 px-1">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, r) => (
              <tr key={r}>
                <td className="border border-[#182418]/20 bg-[#182418]/10 text-center font-bold">{r + 1}</td>
                {cols.map((_, c) => {
                  const active = sel.r === r && sel.c === c;
                  const display = evaluateSheetCell(grid[r][c], grid);
                  return (
                    <td
                      key={c}
                      onClick={() => setSel({ r, c })}
                      className={`cursor-pointer border border-[#182418]/20 px-1 text-right ${active ? 'bg-[#182418]/25 font-bold' : ''}`}
                    >
                      {String(display).slice(0, 8)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// 8. TABLE (safe mathjs evaluator, zero new Function!)
export const TableModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [expr, setExpr] = useState('x^2 - 2*x');
  const [start, setStart] = useState('-2');
  const [end, setEnd] = useState('4');
  const [step, setStep] = useState('1');
  const [rows, setRows] = useState<Array<{ x: number; y: string }>>([]);
  const [err, setErr] = useState('');

  const gen = () => {
    try {
      const s = parseFloat(start);
      const e = parseFloat(end);
      const st = parseFloat(step);
      if (Number.isNaN(s) || Number.isNaN(e) || Number.isNaN(st) || st <= 0) throw new Error('Range Error');
      const data: Array<{ x: number; y: string }> = [];
      for (let x = s; x <= e + 1e-10; x = Math.round((x + st) * 1e10) / 1e10) {
        try {
          const y = evaluate(expr, { x });
          data.push({ x, y: String(parseFloat(y.toPrecision(8))) });
        } catch {
          data.push({ x, y: 'ERR' });
        }
        if (data.length > 40) break;
      }
      setRows(data);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Range Error');
      setRows([]);
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader
        title="TABLE f(x)"
        onSend={
          rows.length > 0 && onSendResult
            ? () => onSendResult(`f(x)=${expr}\n` + rows.map((r) => `x=${r.x} → ${r.y}`).join('\n'))
            : undefined
        }
      />
      <div className="flex items-center gap-1 text-[9px]">
        <span>f(x)=</span>
        <input value={expr} onChange={(e) => setExpr(e.target.value)} className={`${lcdInp} flex-1`} />
        <button type="button" onClick={gen} className={lcdBtn}>Go</button>
      </div>
      <div className="flex items-center gap-2 text-[9px]">
        <label>Start:<input value={start} onChange={(e) => setStart(e.target.value)} className={`${lcdInp} w-8`} /></label>
        <label>End:<input value={end} onChange={(e) => setEnd(e.target.value)} className={`${lcdInp} w-8`} /></label>
        <label>Step:<input value={step} onChange={(e) => setStep(e.target.value)} className={`${lcdInp} w-8`} /></label>
      </div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {rows.length > 0 && (
        <div className="grid max-h-[58px] grid-cols-2 gap-x-3 overflow-y-auto border-t border-[#182418]/20 pt-0.5 text-[9px]">
          {rows.map((r, i) => (
            <div key={i} className="flex justify-between">
              <span>x={r.x}</span>
              <b>{r.y}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// 9. EQUATION (Polynomial deg 2/3/4 + Simultaneous 2×2/3×3)
export const EquationModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [kind, setKind] = useState<'quad' | 'cubic' | 'quartic' | 'sim2' | 'sim3'>('quad');
  const [c, setC] = useState(['1', '-5', '6', '0', '0']);
  const [sim, setSim] = useState([
    ['2', '3', '0', '13'],
    ['1', '-1', '0', '1'],
    ['1', '1', '1', '6'],
  ]);
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const solve = () => {
    try {
      const nums = c.map((v) => parseFloat(v) || 0);
      if (kind === 'quad') {
        const roots = solveQuadratic(nums[0], nums[1], nums[2]);
        setRes(roots.map((r, i) => `x${i + 1}=${formatComplex(r)}`).join(', '));
      } else if (kind === 'cubic') {
        const roots = solveCubic(nums[0], nums[1], nums[2], nums[3]);
        setRes(roots.map((r, i) => `x${i + 1}=${formatComplex(r)}`).join(' | '));
      } else if (kind === 'quartic') {
        const roots = solveQuartic(nums[0], nums[1], nums[2], nums[3], nums[4]);
        setRes(roots.length ? roots.map((r, i) => `x${i + 1}=${formatComplex(r)}`).join(', ') : 'No real roots found');
      } else if (kind === 'sim2') {
        const A = [
          [parseFloat(sim[0][0]) || 0, parseFloat(sim[0][1]) || 0],
          [parseFloat(sim[1][0]) || 0, parseFloat(sim[1][1]) || 0],
        ];
        const b = [parseFloat(sim[0][3]) || 0, parseFloat(sim[1][3]) || 0];
        const sol = solveLinear(A, b);
        setRes(`x = ${sol[0]},  y = ${sol[1]}`);
      } else {
        const A = [0, 1, 2].map((r) => [0, 1, 2].map((col) => parseFloat(sim[r][col]) || 0));
        const b = [0, 1, 2].map((r) => parseFloat(sim[r][3]) || 0);
        const sol = solveLinear(A, b);
        setRes(`x=${sol[0]}, y=${sol[1]}, z=${sol[2]}`);
      }
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'No unique solution');
      setRes('');
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="EQUATION SOLVER" onSend={res && onSendResult ? () => onSendResult(`EQN: ${res}`) : undefined} />
      <div className="flex items-center gap-1">
        <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={lcdSel}>
          <option value="quad">ax²+bx+c=0</option>
          <option value="cubic">ax³+bx²+cx+d=0</option>
          <option value="quartic">ax⁴+bx³+cx²+dx+e=0</option>
          <option value="sim2">Simul 2×2 (x,y)</option>
          <option value="sim3">Simul 3×3 (x,y,z)</option>
        </select>
        <button type="button" onClick={solve} className={lcdBtn}>Solve</button>
      </div>
      {(kind === 'quad' || kind === 'cubic' || kind === 'quartic') && (
        <div className="flex flex-wrap gap-1.5 text-[9px]">
          {['a', 'b', 'c', 'd', 'e']
            .slice(0, kind === 'quad' ? 3 : kind === 'cubic' ? 4 : 5)
            .map((lbl, i) => (
              <label key={lbl} className="flex items-center gap-0.5">
                {lbl}:<input value={c[i]} onChange={(e) => setC(c.map((x, j) => (j === i ? e.target.value : x)))} className={`${lcdInp} w-8 text-center`} />
              </label>
            ))}
        </div>
      )}
      {(kind === 'sim2' || kind === 'sim3') && (
        <div className="space-y-0.5 text-[9px]">
          {(kind === 'sim2' ? [0, 1] : [0, 1, 2]).map((r) => (
            <div key={r} className="flex items-center gap-0.5">
              <input value={sim[r][0]} onChange={(e) => setSim(sim.map((row, ri) => ri === r ? row.map((v, ci) => ci === 0 ? e.target.value : v) : row))} className={`${lcdInp} w-7 text-center`} />x+
              <input value={sim[r][1]} onChange={(e) => setSim(sim.map((row, ri) => ri === r ? row.map((v, ci) => ci === 1 ? e.target.value : v) : row))} className={`${lcdInp} w-7 text-center`} />y
              {kind === 'sim3' && (
                <>+<input value={sim[r][2]} onChange={(e) => setSim(sim.map((row, ri) => ri === r ? row.map((v, ci) => ci === 2 ? e.target.value : v) : row))} className={`${lcdInp} w-7 text-center`} />z</>
              )}
              =<input value={sim[r][3]} onChange={(e) => setSim(sim.map((row, ri) => ri === r ? row.map((v, ci) => ci === 3 ? e.target.value : v) : row))} className={`${lcdInp} w-8 text-center`} />
            </div>
          ))}
        </div>
      )}
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <div className="text-right text-[10px] font-bold leading-snug">{res}</div>}
    </div>
  );
};

// 10. INEQUALITY
export const InequalityModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [a, setA] = useState('1');
  const [b, setB] = useState('-5');
  const [c, setC] = useState('6');
  const [op, setOp] = useState<'>' | '>=' | '<' | '<='>('>');
  const [res, setRes] = useState('');

  const solve = () => {
    setRes(solveInequalityQuad(parseFloat(a) || 0, parseFloat(b) || 0, parseFloat(c) || 0, op));
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="INEQUALITY (ax²+bx+c)" onSend={res && onSendResult ? () => onSendResult(`${a}x²+${b}x+${c} ${op} 0 → ${res}`) : undefined} />
      <div className="flex flex-wrap items-center gap-1 text-[9px]">
        <input value={a} onChange={(e) => setA(e.target.value)} className={`${lcdInp} w-8 text-center`} />x²+
        <input value={b} onChange={(e) => setB(e.target.value)} className={`${lcdInp} w-8 text-center`} />x+
        <input value={c} onChange={(e) => setC(e.target.value)} className={`${lcdInp} w-8 text-center`} />
        <select value={op} onChange={(e) => setOp(e.target.value as typeof op)} className={lcdSel}>
          <option value=">">&gt; 0</option>
          <option value=">=">≥ 0</option>
          <option value="<">&lt; 0</option>
          <option value="<=">≤ 0</option>
        </select>
        <button type="button" onClick={solve} className={lcdBtn}>=</button>
      </div>
      {res && <div className="pt-1 text-right text-[10px] font-bold">{res}</div>}
    </div>
  );
};

// 11. RATIO
export const RatioModeScreen: React.FC<ModeProps> = ({ onSendResult }) => {
  const [vals, setVals] = useState({ a: '1', b: '2', c: '3', d: '' });
  const [res, setRes] = useState('');
  const [err, setErr] = useState('');

  const solve = () => {
    try {
      const entries = Object.entries(vals).map(([k, v]) => [k, v.trim() === '' ? null : parseFloat(v)] as const);
      const unknowns = entries.filter(([, v]) => v === null);
      if (unknowns.length !== 1) throw new Error('Leave exactly 1 field blank');
      const uk = unknowns[0][0];
      const a = parseFloat(vals.a);
      const b = parseFloat(vals.b);
      const c = parseFloat(vals.c);
      const d = parseFloat(vals.d);
      let r = 0;
      if (uk === 'a') r = (b * c) / d;
      if (uk === 'b') r = (a * d) / c;
      if (uk === 'c') r = (a * d) / b;
      if (uk === 'd') r = (b * c) / a;
      if (!Number.isFinite(r)) throw new Error('Math Error');
      setRes(`${uk} = ${parseFloat(r.toPrecision(10))}`);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
      setRes('');
    }
  };

  return (
    <div className="space-y-1 font-mono text-[#142014]">
      <ModeHeader title="RATIO (a : b = c : d)" onSend={res && onSendResult ? () => onSendResult(`Ratio: ${res}`) : undefined} />
      <div className="flex items-center gap-1 text-[10px]">
        <input value={vals.a} placeholder="?" onChange={(e) => setVals({ ...vals, a: e.target.value })} className={`${lcdInp} w-10 text-center`} />:
        <input value={vals.b} placeholder="?" onChange={(e) => setVals({ ...vals, b: e.target.value })} className={`${lcdInp} w-10 text-center`} />=
        <input value={vals.c} placeholder="?" onChange={(e) => setVals({ ...vals, c: e.target.value })} className={`${lcdInp} w-10 text-center`} />:
        <input value={vals.d} placeholder="?" onChange={(e) => setVals({ ...vals, d: e.target.value })} className={`${lcdInp} w-10 text-center`} />
        <button type="button" onClick={solve} className={lcdBtn}>=</button>
      </div>
      <div className="text-[8px] opacity-65">Leave 1 unknown blank</div>
      {err && <div className="text-[10px] font-bold text-[#7c1627]">{err}</div>}
      {res && <div className="text-right text-sm font-bold">{res}</div>}
    </div>
  );
};
