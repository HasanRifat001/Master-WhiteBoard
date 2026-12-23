// fx-991EX ClassWiz — Complete 60-key layout (typed)

export type CalcAppMode =
  | 'CALC'
  | 'CMPLX'
  | 'BASEN'
  | 'MATRIX'
  | 'VECTOR'
  | 'STAT'
  | 'DIST'
  | 'SHEET'
  | 'TABLE'
  | 'EQN'
  | 'INEQ'
  | 'RATIO';

export interface CalcKeyDef {
  id: string;
  label: string;
  color: 'shift' | 'alpha' | 'nav' | 'blue' | 'red' | 'gray' | 'dark' | 'white' | 'orange' | 'equals';
  action: string;
  shiftLabel?: string;
  shiftAction?: string;
  alphaLabel?: string;
  alphaAction?: string;
  span?: number;
}

export const MENU_APPS: Array<{ num: number; name: string; icon: string; mode: CalcAppMode }> = [
  { num: 1, name: 'Calculate', icon: '÷×', mode: 'CALC' },
  { num: 2, name: 'Complex', icon: 'ℂ', mode: 'CMPLX' },
  { num: 3, name: 'Base-N', icon: '01', mode: 'BASEN' },
  { num: 4, name: 'Matrix', icon: '[M]', mode: 'MATRIX' },
  { num: 5, name: 'Vector', icon: 'v⃗', mode: 'VECTOR' },
  { num: 6, name: 'Statistics', icon: 'x̄σ', mode: 'STAT' },
  { num: 7, name: 'Distribtn', icon: '𝒩', mode: 'DIST' },
  { num: 8, name: 'Spreadsh', icon: '⊞', mode: 'SHEET' },
  { num: 9, name: 'Table', icon: 'f(x)', mode: 'TABLE' },
  { num: 10, name: 'Equation', icon: 'x²', mode: 'EQN' },
  { num: 11, name: 'Inequalty', icon: '≥<', mode: 'INEQ' },
  { num: 12, name: 'Ratio', icon: 'a:b', mode: 'RATIO' },
];

export const KEY_ROWS: CalcKeyDef[][] = [
  [
    { id: 'SHIFT', label: 'SHIFT', color: 'shift', action: 'SHIFT' },
    { id: 'ALPHA', label: 'ALPHA', color: 'alpha', action: 'ALPHA' },
    { id: 'LEFT', label: '◄', color: 'nav', action: 'LEFT' },
    { id: 'UP', label: '▲', color: 'nav', action: 'UP' },
    { id: 'DOWN', label: '▼', color: 'nav', action: 'DOWN' },
    { id: 'RIGHT', label: '►', color: 'nav', action: 'RIGHT' },
    { id: 'MENU', label: 'MENU', color: 'blue', action: 'MENU', shiftLabel: 'SETUP', shiftAction: 'SETUP' },
    { id: 'ON', label: 'AC', color: 'red', action: 'CLR', shiftLabel: 'CLR All', shiftAction: 'CLRALL' },
  ],
  [
    { id: 'CALC', label: 'CALC', color: 'gray', action: 'CALC', shiftLabel: 'SOLVE', shiftAction: 'SOLVE' },
    { id: 'INT', label: '∫dx', color: 'gray', action: 'INTEGRAL', shiftLabel: 'd/dx', shiftAction: 'DERIV' },
    { id: 'SIGMA', label: 'Σ', color: 'gray', action: 'SIGMA', shiftLabel: 'CONV+', shiftAction: 'CONVPLUS' },
    { id: 'CONST', label: 'CONST', color: 'gray', action: 'CONST', shiftLabel: 'HIST', shiftAction: 'HISTORY' },
    { id: 'RECIP', label: 'x⁻¹', color: 'gray', action: 'RECIP', shiftLabel: 'x!', shiftAction: 'FACT' },
    { id: 'LOGAX', label: 'logₐb', color: 'gray', action: 'LOGAX', shiftLabel: '10ˣ', shiftAction: '10X' },
  ],
  [
    { id: 'FRAC', label: 'a b/c', color: 'gray', action: 'FRAC', shiftLabel: 'mod', shiftAction: 'MOD' },
    { id: 'SQRT', label: '√x', color: 'gray', action: 'SQRT', shiftLabel: '³√x', shiftAction: 'CBRT' },
    { id: 'SQ', label: 'x²', color: 'gray', action: 'SQ', shiftLabel: 'x³', shiftAction: 'CUBE', alphaLabel: 'x', alphaAction: 'ALPHA_x' },
    { id: 'POW', label: 'xʸ', color: 'gray', action: 'POW', shiftLabel: 'Abs', shiftAction: 'ABS', alphaLabel: 'y', alphaAction: 'ALPHA_y' },
    { id: 'LOG', label: 'log', color: 'gray', action: 'LOG', shiftLabel: '10ˣ', shiftAction: '10X', alphaLabel: 'A', alphaAction: 'ALPHA_A' },
    { id: 'LN', label: 'ln', color: 'gray', action: 'LN', shiftLabel: 'eˣ', shiftAction: 'EXP', alphaLabel: 'B', alphaAction: 'ALPHA_B' },
  ],
  [
    { id: 'NEG', label: '(-)', color: 'gray', action: 'NEG', alphaLabel: 'C', alphaAction: 'ALPHA_C' },
    { id: 'DMS', label: '°\'"', color: 'gray', action: 'DMS', shiftLabel: 'FACT', shiftAction: 'FACTOR', alphaLabel: 'D', alphaAction: 'ALPHA_D' },
    { id: 'HYP', label: 'hyp', color: 'gray', action: 'HYP', shiftLabel: 'nCr', shiftAction: 'NCR', alphaLabel: 'E', alphaAction: 'ALPHA_E' },
    { id: 'SIN', label: 'sin', color: 'gray', action: 'SIN', shiftLabel: 'sin⁻¹', shiftAction: 'ASIN', alphaLabel: 'F', alphaAction: 'ALPHA_F' },
    { id: 'COS', label: 'cos', color: 'gray', action: 'COS', shiftLabel: 'cos⁻¹', shiftAction: 'ACOS', alphaLabel: 'M', alphaAction: 'ALPHA_M' },
    { id: 'TAN', label: 'tan', color: 'gray', action: 'TAN', shiftLabel: 'tan⁻¹', shiftAction: 'ATAN', alphaLabel: 'nPr', alphaAction: 'NPR' },
  ],
  [
    { id: 'RCL', label: 'RCL', color: 'gray', action: 'RCL', shiftLabel: 'STO', shiftAction: 'STO' },
    { id: 'ENG', label: 'ENG', color: 'gray', action: 'ENG', shiftLabel: 'Pol', shiftAction: 'POL' },
    { id: 'LPAR', label: '(', color: 'gray', action: '(', shiftLabel: 'Rec', shiftAction: 'REC' },
    { id: 'RPAR', label: ')', color: 'gray', action: ')', shiftLabel: ',', shiftAction: ',' },
    { id: 'SD', label: 'S⇔D', color: 'blue', action: 'SD', shiftLabel: 'GCD', shiftAction: 'GCD' },
    { id: 'MPLUS', label: 'M+', color: 'gray', action: 'MPLUS', shiftLabel: 'M−', shiftAction: 'MMINUS' },
  ],
  [
    { id: '7', label: '7', color: 'white', action: '7', shiftLabel: 'MATRIX', shiftAction: 'MODE_MATRIX' },
    { id: '8', label: '8', color: 'white', action: '8', shiftLabel: 'VECTOR', shiftAction: 'MODE_VECTOR' },
    { id: '9', label: '9', color: 'white', action: '9', shiftLabel: 'LCM', shiftAction: 'LCM' },
    { id: 'DEL', label: 'DEL', color: 'orange', action: 'DEL' },
    { id: 'AC2', label: 'CONV', color: 'blue', action: 'CONVPLUS' },
  ],
  [
    { id: '4', label: '4', color: 'white', action: '4', shiftLabel: 'STAT', shiftAction: 'MODE_STAT' },
    { id: '5', label: '5', color: 'white', action: '5', shiftLabel: 'CMPLX', shiftAction: 'MODE_CMPLX' },
    { id: '6', label: '6', color: 'white', action: '6', shiftLabel: 'DISTR', shiftAction: 'MODE_DIST' },
    { id: 'MUL', label: '×', color: 'dark', action: '×' },
    { id: 'DIV', label: '÷', color: 'dark', action: '÷' },
  ],
  [
    { id: '1', label: '1', color: 'white', action: '1', shiftLabel: 'BASE-N', shiftAction: 'MODE_BASEN' },
    { id: '2', label: '2', color: 'white', action: '2', shiftLabel: 'EQN', shiftAction: 'MODE_EQN' },
    { id: '3', label: '3', color: 'white', action: '3', shiftLabel: 'TABLE', shiftAction: 'MODE_TABLE' },
    { id: 'PLUS', label: '+', color: 'dark', action: '+', shiftLabel: 'PreAns', shiftAction: 'PREANS' },
    { id: 'MINUS', label: '−', color: 'dark', action: '−', shiftLabel: 'Hist', shiftAction: 'HISTORY' },
  ],
  [
    { id: '0', label: '0', color: 'white', action: '0', shiftLabel: 'Ran#', shiftAction: 'RAN' },
    { id: 'DOT', label: '.', color: 'white', action: '.', shiftLabel: 'RanInt', shiftAction: 'RANINT' },
    { id: 'EXP10', label: '×10ˣ', color: 'white', action: 'EXP10', shiftLabel: 'π', shiftAction: 'PI', alphaLabel: 'e', alphaAction: 'EULER' },
    { id: 'ANS', label: 'Ans', color: 'orange', action: 'ANS', shiftLabel: 'PreAns', shiftAction: 'PREANS' },
    { id: 'EQ', label: '=', color: 'equals', action: '=' },
  ],
];
