import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe, Loader2, Search, X } from 'lucide-react';
import { Subject } from '../types';
import { svgToDataUrl } from '../lib/inkEngine';

interface WebFormulaResult {
  title: string;
  subj: 'Physics' | 'Chemistry' | 'Math';
  formula: string;
  variables?: string;
  note?: string;
  sources?: Array<{ url: string; title: string }>;
}

interface FormulaEntry {
  subj: 'Physics' | 'Chemistry' | 'Math';
  chapter: string;
  title: string;
  bn?: string;
  formula: string;
  note: string;
}

const FORMULAS: FormulaEntry[] = [
  // PHYSICS
  { subj: 'Physics', chapter: 'Vectors', title: 'Resultant Magnitude', bn: 'লব্ধি মান', formula: 'R = √(P² + Q² + 2PQ cos α)', note: 'α = angle between P and Q' },
  { subj: 'Physics', chapter: 'Vectors', title: 'Dot & Cross Product', bn: 'ডট ও ক্রস গুণন', formula: 'A·B = AB cos θ  |  |A×B| = AB sin θ', note: 'Scalar vs Vector product' },
  { subj: 'Physics', chapter: 'Motion', title: 'Velocity', bn: 'বেগ', formula: 'v = u + at', note: 'u = initial, a = acceleration' },
  { subj: 'Physics', chapter: 'Motion', title: 'Displacement', bn: 'সরণ', formula: 's = ut + ½at²', note: 's = ((u+v)/2)t' },
  { subj: 'Physics', chapter: 'Motion', title: 'Velocity-Distance', bn: 'বেগ-দূরত্ব', formula: 'v² = u² + 2as', note: 'Time-independent equation' },
  { subj: 'Physics', chapter: 'Projectile', title: 'Time of Flight', bn: 'উড্ডয়নকাল', formula: 'T = (2u·sin θ) / g', note: 'Launch angle θ' },
  { subj: 'Physics', chapter: 'Projectile', title: 'Max Height', bn: 'সর্বোচ্চ উচ্চতা', formula: 'H = (u²·sin²θ) / 2g', note: 'Vertical peak' },
  { subj: 'Physics', chapter: 'Projectile', title: 'Horizontal Range', bn: 'আনুভূমিক পাল্লা', formula: 'R = (u²·sin 2θ) / g', note: 'Max range at θ = 45°' },
  { subj: 'Physics', chapter: 'Forces', title: 'Newton 2nd Law', bn: 'নিউটনের ২য় সূত্র', formula: 'F = ma = Δp / Δt', note: 'Force in Newton (N)' },
  { subj: 'Physics', chapter: 'Forces', title: 'Momentum & Impulse', bn: 'ভরবেগ ও ঘাত', formula: 'p = mv  |  J = F·t = Δp', note: 'Conserved in collisions' },
  { subj: 'Physics', chapter: 'Forces', title: 'Centripetal Force', bn: 'কেন্দ্রমুখী বল', formula: 'Fᶜ = mv² / r = mω²r', note: 'ω = 2πf = v/r' },
  { subj: 'Physics', chapter: 'Forces', title: 'Friction', bn: 'ঘর্ষণ বল', formula: 'fₛ ≤ μₛN  |  fₖ = μₖN', note: 'μ = coefficient of friction' },
  { subj: 'Physics', chapter: 'Forces', title: 'Torque & Angular Mom.', bn: 'টর্ক ও কৌণিক ভরবেগ', formula: 'τ = r×F = Iα  |  L = Iω', note: 'Rotational mechanics' },
  { subj: 'Physics', chapter: 'Work & Energy', title: 'Work Done', bn: 'কাজ', formula: 'W = F·s·cos θ', note: 'Unit: Joule (J)' },
  { subj: 'Physics', chapter: 'Work & Energy', title: 'Kinetic Energy', bn: 'গতিশক্তি', formula: 'Eₖ = ½mv² = p² / 2m', note: 'Translational motion' },
  { subj: 'Physics', chapter: 'Work & Energy', title: 'Potential Energy', bn: 'বিভবশক্তি', formula: 'Eₚ = mgh  |  Eₛ = ½kx²', note: 'Gravity & Spring' },
  { subj: 'Physics', chapter: 'Work & Energy', title: 'Power & Efficiency', bn: 'ক্ষমতা ও কর্মদক্ষতা', formula: 'P = W/t = F·v  |  η = (Pₒ/Pᵢ)×100%', note: 'Unit: Watt (W)' },
  { subj: 'Physics', chapter: 'Gravitation', title: 'Universal Law', bn: 'মহাকর্ষ সূত্র', formula: 'F = G·m₁m₂ / r²', note: 'G = 6.674×10⁻¹¹ N·m²/kg²' },
  { subj: 'Physics', chapter: 'Gravitation', title: 'Acceleration g', bn: 'অভিকর্ষজ ত্বরণ', formula: 'g = GM / R²  |  gₕ = g(1−2h/R)', note: 'At height h << R' },
  { subj: 'Physics', chapter: 'Gravitation', title: 'Escape Velocity', bn: 'মুক্তিবেগ', formula: 'vₑ = √(2GM / R) = √(2gR)', note: 'Earth ≈ 11.2 km/s' },
  { subj: 'Physics', chapter: 'Gravitation', title: 'Kepler 3rd Law', bn: 'কেপলারের ৩য় সূত্র', formula: 'T² ∝ R³  (T² = 4π²R³/GM)', note: 'Planetary period' },
  { subj: 'Physics', chapter: 'Properties of Matter', title: 'Young Modulus', bn: 'ইয়ং গুণাঙ্ক', formula: 'Y = (F/A) / (Δl/l) = FL / (Al)', note: 'Stress / Strain (Pa)' },
  { subj: 'Physics', chapter: 'Properties of Matter', title: 'Pressure & Buoyancy', bn: 'চাপ ও প্লবতা', formula: 'P = F/A = hρg  |  Fᵇ = Vρg', note: 'Pascal / Archimedes' },
  { subj: 'Physics', chapter: 'SHM & Waves', title: 'Simple Pendulum', bn: 'সরল দোলক', formula: 'T = 2π√(L / g)', note: 'Small angle approximation' },
  { subj: 'Physics', chapter: 'SHM & Waves', title: 'Spring Period', bn: 'স্প্রিং দোলনকাল', formula: 'T = 2π√(m / k)', note: 'k = spring constant' },
  { subj: 'Physics', chapter: 'SHM & Waves', title: 'Wave Speed', bn: 'তরঙ্গ বেগ', formula: 'v = f·λ = λ / T', note: 'ω = 2πf, k = 2π/λ' },
  { subj: 'Physics', chapter: 'SHM & Waves', title: 'Sound Intensity Level', bn: 'শব্দের তীব্রতা', formula: 'β = 10 log₁₀(I / I₀) dB', note: 'I₀ = 10⁻¹² W/m²' },
  { subj: 'Physics', chapter: 'Thermodynamics', title: 'Heat Transfer', bn: 'তাপ গ্রহণ/বর্জন', formula: 'Q = mcΔθ  |  Q = mL', note: 'Specific & Latent heat' },
  { subj: 'Physics', chapter: 'Thermodynamics', title: '1st Law & Carnot', bn: '১ম সূত্র ও কার্নো ইঞ্জিন', formula: 'dQ = dU + PdV  |  η = 1 − T₂/T₁', note: 'T in Kelvin (K)' },
  { subj: 'Physics', chapter: 'Optics', title: 'Snell Law', bn: 'স্নেলের সূত্র', formula: 'n₁·sin θ₁ = n₂·sin θ₂ = c/v', note: 'Refraction of light' },
  { subj: 'Physics', chapter: 'Optics', title: 'Lens / Mirror Formula', bn: 'লেন্স/দর্পণ সমীকরণ', formula: '1/f = 1/v + 1/u  |  m = −v/u', note: 'P = 1/f (Dioptre)' },
  { subj: 'Physics', chapter: 'Optics', title: 'Young Double Slit', bn: 'ইয়ং দ্বি-চির', formula: 'Δx = λD / d', note: 'Fringe width' },
  { subj: 'Physics', chapter: 'Electricity', title: 'Coulomb Law', bn: 'কুলম্বের সূত্র', formula: 'F = k·q₁q₂ / r²  |  E = F/q', note: 'k = 8.99×10⁹ N·m²/C²' },
  { subj: 'Physics', chapter: 'Electricity', title: 'Capacitance', bn: 'ধারকত্ব', formula: 'C = Q/V = ε₀A/d  |  U = ½CV²', note: 'Parallel: ΣC, Series: Σ(1/C)' },
  { subj: 'Physics', chapter: 'Electricity', title: 'Ohm Law & Power', bn: 'ওহমের সূত্র ও ক্ষমতা', formula: 'V = IR  |  P = VI = I²R = V²/R', note: 'R = ρL/A' },
  { subj: 'Physics', chapter: 'Electricity', title: 'Shunt & Wheatstone', bn: 'শান্ট ও হুইটস্টোন', formula: 'S = G/(n−1)  |  P/Q = R/S', note: 'Ammeter & Bridge balance' },
  { subj: 'Physics', chapter: 'Magnetism', title: 'Lorentz Force', bn: 'লরেন্টজ বল', formula: 'F = qvB sin θ  |  F = BIL sin θ', note: 'Moving charge / Wire' },
  { subj: 'Physics', chapter: 'Magnetism', title: 'Faraday Induction', bn: 'ফ্যারাডের আবেশ', formula: 'ε = −N·(dΦ / dt)', note: 'Φ = B·A·cos θ' },
  { subj: 'Physics', chapter: 'Modern Physics', title: 'Photon & Photoelectric', bn: 'ফোটন ও আলোক-তড়িৎ', formula: 'E = hf = hc/λ  |  Kₘₐₓ = hf − Φ', note: 'h = 6.626×10⁻³⁴ J·s' },
  { subj: 'Physics', chapter: 'Modern Physics', title: 'Mass-Energy & Relativity', bn: 'আপেক্ষিকতা', formula: 'E = mc²  |  m = m₀ / √(1 − v²/c²)', note: 'c = 3×10⁸ m/s' },
  { subj: 'Physics', chapter: 'Modern Physics', title: 'Radioactive Decay', bn: 'তেজস্ক্রিয় ক্ষয়', formula: 'N = N₀e⁻λt  |  T₁/₂ = 0.693 / λ', note: 'Half-life formula' },
  { subj: 'Physics', chapter: 'Modern Physics', title: 'de Broglie Wavelength', bn: 'ডি ব্রগলি তরঙ্গদৈর্ঘ্য', formula: 'λ = h / p = h / mv', note: 'Wave-particle duality' },

  // CHEMISTRY
  { subj: 'Chemistry', chapter: 'Atomic', title: 'Bohr Energy Level', bn: 'বোর শক্তি স্তর', formula: 'Eₙ = −13.6 / n² eV', note: 'Hydrogen atom' },
  { subj: 'Chemistry', chapter: 'Atomic', title: 'Bohr Radius', bn: 'বোর ব্যাসার্ধ', formula: 'rₙ = 0.529 × n² Å', note: 'n = 1, 2, 3…' },
  { subj: 'Chemistry', chapter: 'Atomic', title: 'Rydberg Formula', bn: 'রিডবার্গ সমীকরণ', formula: '1/λ = Rₕ(1/n₁² − 1/n₂²)', note: 'Rₕ = 1.097×10⁷ m⁻¹' },
  { subj: 'Chemistry', chapter: 'Atomic', title: 'Angular Momentum', bn: 'কৌণিক ভরবেগ', formula: 'mvr = nh / 2π', note: 'Quantized orbit' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'Ideal Gas Law', bn: 'আদর্শ গ্যাস সমীকরণ', formula: 'PV = nRT', note: 'R = 0.0821 L·atm/(mol·K) = 8.314 J' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'Combined Gas Law', bn: 'সমন্বিত গ্যাস সূত্র', formula: 'P₁V₁ / T₁ = P₂V₂ / T₂', note: 'T in Kelvin (K)' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'van der Waals (Real)', bn: 'বাস্তব গ্যাস সমীকরণ', formula: '(P + an²/V²)(V − nb) = nRT', note: 'Real gas correction' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'RMS Speed', bn: 'বর্গমূল গড় বর্গবেগ', formula: 'c_rms = √(3RT / M) = √(3PV / M)', note: 'M in kg/mol' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'Graham Diffusion', bn: 'গ্রাহামের ব্যাপন সূত্র', formula: 'r₁ / r₂ = √(M₂ / M₁) = √(d₂ / d₁)', note: 'Rate of diffusion' },
  { subj: 'Chemistry', chapter: 'Gas Laws', title: 'Dalton Partial Pressure', bn: 'ডাল্টনের আংশিক চাপ', formula: 'Pᵢ = Xᵢ · Pₜₒₜₐₗ', note: 'Xᵢ = mole fraction' },
  { subj: 'Chemistry', chapter: 'Mole & Stoich', title: 'Mole Conversions', bn: 'মোল সংখ্যা', formula: 'n = w/M = N/Nₐ = V(STP)/22.4 = SV', note: 'Nₐ = 6.022×10²³' },
  { subj: 'Chemistry', chapter: 'Mole & Stoich', title: 'Percentage Purity / Yield', bn: 'বিশুদ্ধতা / উৎপাদন হার', formula: '% Yield = (Actual / Theoretical) × 100%', note: 'Lab stoichiometry' },
  { subj: 'Chemistry', chapter: 'Solutions', title: 'Molarity & Molality', bn: 'মোলারিটি ও মোলালিটি', formula: 'S = 1000w/(M·V)  |  m = 1000w/(M·W)', note: 'V in mL, W solvent in g' },
  { subj: 'Chemistry', chapter: 'Solutions', title: 'Titration / Dilution', bn: 'টাইট্রেশন / লঘুকরণ', formula: 'V₁S₁ = V₂S₂  |  a·VₐSₐ = b·VᵦSᵦ', note: 'Acid-base equivalence' },
  { subj: 'Chemistry', chapter: 'Solutions', title: 'ppm Concentration', bn: 'ppm ঘনমাত্রা', formula: 'ppm = S × M × 1000 = mg / L', note: 'Parts per million' },
  { subj: 'Chemistry', chapter: 'Solutions', title: 'Colligative Properties', bn: 'সংশ্লিষ্ট ধর্ম', formula: 'ΔTf = i·Kf·m  |  Π = iMRT', note: 'Freezing point & Osmotic' },
  { subj: 'Chemistry', chapter: 'Acid-Base & Ksp', title: 'pH & pOH', bn: 'পিএইচ ও পিওএইচ', formula: 'pH = −log₁₀[H⁺]  |  pH + pOH = 14', note: 'Kw = 10⁻¹⁴ at 25°C' },
  { subj: 'Chemistry', chapter: 'Acid-Base & Ksp', title: 'Weak Acid [H⁺]', bn: 'দুর্বল এসিড', formula: '[H⁺] = α·C = √(Kₐ · C)', note: 'Ostwald: Kₐ = α²C' },
  { subj: 'Chemistry', chapter: 'Acid-Base & Ksp', title: 'Henderson Buffer', bn: 'বাফার দ্রবণ', formula: 'pH = pKₐ + log([Salt] / [Acid])', note: 'pOH = pKᵦ + log([Salt]/[Base])' },
  { subj: 'Chemistry', chapter: 'Acid-Base & Ksp', title: 'Solubility Product', bn: 'দ্রাব্যতা গুণফল', formula: 'Kₛₚ(AₓBᵧ) = xˣ · yʸ · Sˣ⁺ʸ', note: 'Precipitates if Kip > Ksp' },
  { subj: 'Chemistry', chapter: 'Equilibrium', title: 'Kp & Kc Relation', bn: 'Kp ও Kc সম্পর্ক', formula: 'Kₚ = Kc · (RT)^Δn', note: 'Δn = n(gas prod) − n(gas react)' },
  { subj: 'Chemistry', chapter: 'Kinetics', title: 'Arrhenius Equation', bn: 'আরহেনিয়াস সমীকরণ', formula: 'k = A·e^(−Eₐ / RT)', note: 'ln(k₂/k₁) = (Eₐ/R)(1/T₁−1/T₂)' },
  { subj: 'Chemistry', chapter: 'Kinetics', title: '1st Order Half-Life', bn: '১ম ক্রম বিক্রিয়া', formula: 't₁/₂ = 0.693 / k  |  k = (2.303/t)log(a/a−x)', note: 'Independent of [A₀]' },
  { subj: 'Chemistry', chapter: 'Thermochemistry', title: 'Enthalpy & Hess Law', bn: 'এনথালপি ও হেসের সূত্র', formula: 'ΔH = ΔU + ΔnRT = ΣΔH(react)−ΣΔH(prod)', note: 'Bond energy method' },
  { subj: 'Chemistry', chapter: 'Thermochemistry', title: 'Gibbs Free Energy', bn: 'গিবস মুক্ত শক্তি', formula: 'ΔG = ΔH − TΔS', note: 'Spontaneous if ΔG < 0' },
  { subj: 'Chemistry', chapter: 'Electrochemistry', title: 'Faraday 1st Law', bn: 'ফ্যারাডের ১ম সূত্র', formula: 'W = Z·I·t = (M·I·t) / (e·F)', note: 'F = 96,485 C/mol' },
  { subj: 'Chemistry', chapter: 'Electrochemistry', title: 'Standard Cell EMF', bn: 'কোষের তড়িৎচালক বল', formula: 'E°ᶜᵉˡˡ = E°ᶜᵃᵗʰᵒᵈᵉ − E°ᵃⁿᵒᵈᵉ', note: 'ΔG° = −nFE°' },
  { subj: 'Chemistry', chapter: 'Electrochemistry', title: 'Nernst Equation', bn: 'নার্নস্ট সমীকরণ', formula: 'E = E° − (0.0591 / n)·log Q', note: 'At 25°C (298 K)' },
  { subj: 'Chemistry', chapter: 'Organic', title: 'Degree of Unsaturation', bn: 'অসম্পৃক্ততার মাত্রা', formula: 'DU = C + 1 − (H + X − N) / 2', note: 'Rings + π bonds' },
  { subj: 'Chemistry', chapter: 'Organic', title: 'Alkanes / Alkenes / Alkynes', bn: 'হাইড্রোকার্বন', formula: 'CₙH₂ₙ₊₂  |  CₙH₂ₙ  |  CₙH₂ₙ₋₂', note: 'General formulas' },

  // MATH
  { subj: 'Math', chapter: 'Algebra', title: 'Quadratic Formula', bn: 'দ্বিঘাত সমীকরণ', formula: 'x = (−b ± √(b² − 4ac)) / 2a', note: 'Sum: −b/a · Product: c/a' },
  { subj: 'Math', chapter: 'Algebra', title: 'Discriminant Nature', bn: 'নিশ্চায়ক', formula: 'D = b² − 4ac', note: 'D>0 real, D=0 equal, D<0 complex' },
  { subj: 'Math', chapter: 'Algebra', title: 'Algebraic Identities', bn: 'বীজগাণিতিক সূত্র', formula: '(a±b)² = a²±2ab+b²  |  a³±b³ = (a±b)(a²∓ab+b²)', note: 'a²−b² = (a+b)(a−b)' },
  { subj: 'Math', chapter: 'Algebra', title: 'Binomial Theorem', bn: 'দ্বিপদী বিস্তৃতি', formula: '(a + b)ⁿ = Σ ⁿCᵣ · aⁿ⁻ʳ bʳ', note: 'Tᵣ₊₁ = ⁿCᵣ aⁿ⁻ʳ bʳ' },
  { subj: 'Math', chapter: 'Algebra', title: 'Permutation & Comb.', bn: 'বিন্যাস ও সমাবেশ', formula: 'ⁿPᵣ = n!/(n−r)!  |  ⁿCᵣ = n!/[r!(n−r)!]', note: 'ⁿCᵣ = ⁿCₙ₋ᵣ' },
  { subj: 'Math', chapter: 'Algebra', title: 'Logarithm Rules', bn: 'লগারিদম', formula: 'logₐ(xy) = logₐx+logₐy  |  logₐb = ln b / ln a', note: 'logₐ(xⁿ) = n logₐx' },
  { subj: 'Math', chapter: 'Complex No.', title: 'Modulus & Argument', bn: 'মডুলাস ও আর্গুমেন্ট', formula: '|x+iy| = √(x²+y²)  |  z = r(cosθ + i sinθ)', note: 'De Moivre: zⁿ = rⁿ(cos nθ+i sin nθ)' },
  { subj: 'Math', chapter: 'Series', title: 'AP nth Term & Sum', bn: 'সমান্তর ধারা', formula: 'aₙ = a+(n−1)d  |  Sₙ = (n/2)(2a+(n−1)d)', note: 'Arithmetic progression' },
  { subj: 'Math', chapter: 'Series', title: 'GP Sum & Infinite', bn: 'গুণোত্তর ধারা', formula: 'Sₙ = a(rⁿ−1)/(r−1)  |  S∞ = a/(1−r)', note: '|r| < 1 for S∞' },
  { subj: 'Math', chapter: 'Series', title: 'Power Sums', bn: 'স্বাভাবিক সংখ্যার সমষ্টি', formula: 'Σn = n(n+1)/2  |  Σn² = n(n+1)(2n+1)/6', note: 'Σn³ = [n(n+1)/2]²' },
  { subj: 'Math', chapter: 'Matrix', title: '2×2 Inverse & Det', bn: 'ম্যাট্রিক্স নির্ণায়ক ও বিপরীত', formula: 'A⁻¹ = (1/(ad−bc)) [d, −b; −c, a]', note: 'Exists when det(A) ≠ 0' },
  { subj: 'Math', chapter: 'Trigonometry', title: 'Pythagorean Identities', bn: 'ত্রিকোণমিতিক অভেদ', formula: 'sin²θ+cos²θ=1  |  1+tan²θ=sec²θ', note: '1 + cot²θ = cosec²θ' },
  { subj: 'Math', chapter: 'Trigonometry', title: 'Compound Angles', bn: 'যৌগিক কোণ', formula: 'sin(A±B) = sinA cosB ± cosA sinB', note: 'cos(A±B) = cosA cosB ∓ sinA sinB' },
  { subj: 'Math', chapter: 'Trigonometry', title: 'Double Angle', bn: 'দ্বিগুণ কোণ', formula: 'sin 2A = 2sinA cosA  |  cos 2A = cos²A − sin²A', note: 'tan 2A = 2tanA/(1−tan²A)' },
  { subj: 'Math', chapter: 'Trigonometry', title: 'Sine & Cosine Rules', bn: 'সাইন ও কোসাইন সূত্র', formula: 'a/sinA = b/sinB = c/sinC = 2R  |  c²=a²+b²−2ab cosC', note: 'Any triangle' },
  { subj: 'Math', chapter: 'Coordinate', title: 'Distance & Section', bn: 'দূরত্ব ও বিভক্তি', formula: 'd = √((x₂−x₁)²+(y₂−y₁)²)  |  x = (mx₂+nx₁)/(m+n)', note: '2D plane' },
  { subj: 'Math', chapter: 'Coordinate', title: 'Line & Perpendicular', bn: 'সরলরেখা ও লম্ব দূরত্ব', formula: 'y = mx + c  |  d = |ax₁+by₁+c| / √(a²+b²)', note: 'Parallel slopes equal, m₁m₂=−1 perp' },
  { subj: 'Math', chapter: 'Coordinate', title: 'Circle Equation', bn: 'বৃত্তের সমীকরণ', formula: 'x²+y²+2gx+2fy+c = 0  |  r = √(g²+f²−c)', note: 'Center (−g, −f)' },
  { subj: 'Math', chapter: 'Conics', title: 'Parabola / Ellipse / Hyp.', bn: 'কনিকস', formula: 'y²=4ax  |  x²/a²+y²/b²=1  |  x²/a²−y²/b²=1', note: 'Eccentricity: e=1, e<1, e>1' },
  { subj: 'Math', chapter: 'Calculus', title: 'Standard Limits', bn: 'সীমা', formula: 'lim(sin x/x)=1  |  lim(1+1/n)ⁿ=e', note: 'x→0 , n→∞' },
  { subj: 'Math', chapter: 'Calculus', title: 'Derivative Rules', bn: 'অন্তরীকরণ', formula: 'd/dx(xⁿ)=nxⁿ⁻¹  |  d/dx(eˣ)=eˣ  |  d/dx(ln x)=1/x', note: 'Product: uv′+vu′, Chain rule' },
  { subj: 'Math', chapter: 'Calculus', title: 'Trig Derivatives', bn: 'ত্রিকোণমিতিক অন্তরজ', formula: 'd/dx(sin x)=cos x  |  d/dx(tan x)=sec²x', note: 'd/dx(cos x) = −sin x' },
  { subj: 'Math', chapter: 'Calculus', title: 'Integration Rules', bn: 'সমাকলন', formula: '∫xⁿdx = xⁿ⁺¹/(n+1)+C  |  ∫(1/x)dx = ln|x|+C', note: '∫eᵃˣdx = eᵃˣ/a + C' },
  { subj: 'Math', chapter: 'Calculus', title: 'Integration by Parts', bn: 'আংশিক সমাকলন', formula: '∫u dv = uv − ∫v du', note: 'LIATE priority rule' },
  { subj: 'Math', chapter: 'Mensuration', title: 'Sphere & Hemisphere', bn: 'গোলক', formula: 'V = ⁴⁄₃πr³  |  A = 4πr²  |  Hemisphere: 3πr²', note: 'Radius r' },
  { subj: 'Math', chapter: 'Mensuration', title: 'Cylinder & Cone', bn: 'সিলিন্ডার ও কোণক', formula: 'Cyl: πr²h  |  Cone: ⅓πr²h , l = √(r²+h²)', note: 'Curved area: 2πrh & πrl' },
  { subj: 'Math', chapter: 'Mensuration', title: 'Heron Triangle Area', bn: 'ত্রিভুজের ক্ষেত্রফল', formula: 'A = √[s(s−a)(s−b)(s−c)]', note: 's = (a + b + c) / 2' },
  { subj: 'Math', chapter: 'Statistics', title: 'Mean & Std. Deviation', bn: 'গড় ও পরিমিত ব্যবধান', formula: 'x̄ = Σfx/N  |  σ = √[Σf(x−x̄)² / N]', note: 'Variance = σ²' },
  { subj: 'Math', chapter: 'Probability', title: 'Conditional & Bayes', bn: 'সম্ভাবনা', formula: 'P(A|B) = P(A∩B)/P(B)  |  P(A∪B)=P(A)+P(B)−P(A∩B)', note: '0 ≤ P(E) ≤ 1' },
];

interface FormulaLibraryProps {
  initialSubject: Subject;
  onInsertText: (text: string) => void;
  onInsertStamp: (dataUrl: string, w: number, h: number, label: string) => void;
  onClose: () => void;
}

const SAVED_GOOGLE_FORMULAS_KEY = 'mw_saved_google_formulas_v1';

function loadSavedGoogleFormulas(): WebFormulaResult[] {
  try {
    const raw = localStorage.getItem(SAVED_GOOGLE_FORMULAS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const FormulaLibrary: React.FC<FormulaLibraryProps> = ({
  initialSubject,
  onInsertText,
  onInsertStamp,
  onClose,
}) => {
  const defaultTab: 'Physics' | 'Chemistry' | 'Math' =
    initialSubject === 'Chemistry' || initialSubject === 'Math' ? initialSubject : 'Physics';
  const [tab, setTab] = useState<'Physics' | 'Chemistry' | 'Math'>(defaultTab);
  const [chapter, setChapter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [webLoading, setWebLoading] = useState(false);
  const [webError, setWebError] = useState('');
  const [webResult, setWebResult] = useState<WebFormulaResult | null>(null);
  const [savedWeb, setSavedWeb] = useState<WebFormulaResult[]>(() => loadSavedGoogleFormulas());

  const saveWebFormula = (item: WebFormulaResult) => {
    const next = [item, ...savedWeb.filter((f) => f.title.toLowerCase() !== item.title.toLowerCase())].slice(0, 25);
    setSavedWeb(next);
    try {
      localStorage.setItem(SAVED_GOOGLE_FORMULAS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const runWebSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (q.length < 2) return;
    setWebError('');
    setWebResult(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const ql = q.toLowerCase();
      const hit = savedWeb.find(
        (f) => f.title.toLowerCase().includes(ql) || f.formula.toLowerCase().includes(ql)
      );
      if (hit) {
        setWebResult(hit);
        return;
      }
      setWebError('Offline mode: built-in & previously saved Google formulas work offline. Connect online for new Google searches.');
      return;
    }

    setWebLoading(true);
    try {
      const res = await fetch('/api/ai-formula-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, subject: tab }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWebError(data?.error || 'Could not search Google right now.');
      } else {
        const result = data as WebFormulaResult;
        setWebResult(result);
        saveWebFormula(result);
      }
    } catch {
      const ql = q.toLowerCase();
      const hit = savedWeb.find(
        (f) => f.title.toLowerCase().includes(ql) || f.formula.toLowerCase().includes(ql)
      );
      if (hit) {
        setWebResult(hit);
      } else {
        setWebError('Network error while searching Google. Built-in formulas remain available offline.');
      }
    } finally {
      setWebLoading(false);
    }
  };

  const chapters = useMemo(() => {
    const uniq = new Set<string>();
    FORMULAS.filter((f) => f.subj === tab).forEach((f) => uniq.add(f.chapter));
    return ['All', ...Array.from(uniq)];
  }, [tab]);

  const counts = useMemo(
    () => ({
      Physics: FORMULAS.filter((f) => f.subj === 'Physics').length,
      Chemistry: FORMULAS.filter((f) => f.subj === 'Chemistry').length,
      Math: FORMULAS.filter((f) => f.subj === 'Math').length,
    }),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FORMULAS.filter(
      (f) =>
        f.subj === tab &&
        (chapter === 'All' || f.chapter === chapter) &&
        (!q ||
          f.title.toLowerCase().includes(q) ||
          (f.bn && f.bn.toLowerCase().includes(q)) ||
          f.chapter.toLowerCase().includes(q) ||
          f.formula.toLowerCase().includes(q) ||
          f.note.toLowerCase().includes(q))
    );
  }, [tab, chapter, query]);

  const otherSubjectMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || filtered.length > 0) return [];
    return FORMULAS.filter(
      (f) =>
        f.subj !== tab &&
        (f.title.toLowerCase().includes(q) ||
          (f.bn && f.bn.toLowerCase().includes(q)) ||
          f.chapter.toLowerCase().includes(q) ||
          f.formula.toLowerCase().includes(q) ||
          f.note.toLowerCase().includes(q))
    ).slice(0, 6);
  }, [tab, query, filtered.length]);

  const stampFormula = (f: FormulaEntry) => {
    const escXml = (s: string) =>
      s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const safeTitle = escXml(`${f.subj} · ${f.title}${f.bn ? ` (${f.bn})` : ''}`);
    const safeFormula = escXml(f.formula);
    const safeNote = escXml(f.note);
    const w = Math.max(400, Math.min(540, f.formula.length * 11 + 60));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="114" viewBox="0 0 ${w} 114">
      <rect x="2" y="2" width="${w - 4}" height="110" rx="10" fill="#fcf3f5" stroke="#7c1627" stroke-width="2"/>
      <text x="18" y="28" font-size="11.5" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" font-weight="700" fill="#7c1627">${safeTitle}</text>
      <text x="18" y="64" font-size="${f.formula.length > 34 ? '15' : '18.5'}" font-family="IBM Plex Mono,Noto Sans Bengali,monospace" font-weight="700" fill="#14213d">${safeFormula}</text>
      <text x="18" y="94" font-size="11" font-family="Plus Jakarta Sans,Noto Sans Bengali,sans-serif" fill="#475569">${safeNote}</text>
    </svg>`;
    onInsertStamp(svgToDataUrl(svg), w, 114, f.title);
  };

  return (
    <div className="no-print fixed right-4 top-20 z-50 flex max-h-[82vh] w-[440px] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Formula Library ({FORMULAS.length}+ Formulas)
          </h3>
          <p className="text-[11px] text-slate-500">Physics · Chemistry · Math (EN &amp; বাংলা search)</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Subject tabs */}
      <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
        {(['Physics', 'Chemistry', 'Math'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setTab(s);
              setChapter('All');
            }}
            className={`rounded-lg py-1.5 text-xs font-bold transition ${
              tab === s
                ? 'bg-[#7c1627] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            {s} ({counts[s]})
          </button>
        ))}
      </div>

      {/* Search + Google Search button */}
      <div className="mb-2 flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (webError) setWebError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim().length >= 2) {
                e.preventDefault();
                runWebSearch();
              }
            }}
            placeholder="Search formula, বেগ, pH, or any new law…"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-[#7c1627] dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <button
          type="button"
          disabled={webLoading || query.trim().length < 2}
          onClick={() => void runWebSearch()}
          className="flex shrink-0 items-center gap-1 rounded-lg bg-[#7c1627] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#61111e] disabled:opacity-40"
          title="Search Google for any formula not in the built-in list"
        >
          {webLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Globe className="h-3.5 w-3.5" />}
          <span>Google</span>
        </button>
        <a
          href={`https://www.google.com/search?q=${encodeURIComponent((query.trim() || tab) + ' formula')}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center justify-center rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] text-sky-700 hover:border-sky-600 dark:border-slate-700 dark:text-sky-300"
          title="Open Google.com search in new tab"
          aria-label="Open Google.com formula search"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Chapter filter pills */}
      <div className="thin-scroll mb-2.5 flex gap-1 overflow-x-auto pb-1">
        {chapters.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => setChapter(ch)}
            className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
              chapter === ch
                ? 'border-[#7c1627] bg-[#7c1627] text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-[#7c1627]/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {ch}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="thin-scroll flex-1 space-y-2 overflow-y-auto pr-1">
        {/* Live Google Search Result Card */}
        {webLoading && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 py-4 text-xs font-medium text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Searching Google for &ldquo;{query.trim()}&rdquo;…</span>
          </div>
        )}

        {webError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{webError}</span>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent((query.trim() || tab) + ' formula')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 font-bold underline"
            >
              Google
            </a>
          </div>
        )}

        {!webResult && savedWeb.length > 0 && chapter === 'All' && (
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-sky-200/70 bg-sky-50/50 px-2 py-1.5 text-[10px] dark:border-sky-900 dark:bg-sky-950/20">
            <span className="font-bold text-sky-800 dark:text-sky-300">Saved Offline:</span>
            {savedWeb
              .filter((f) => !query.trim() || f.title.toLowerCase().includes(query.trim().toLowerCase()))
              .slice(0, 6)
              .map((f) => (
                <button
                  key={`saved-${f.title}`}
                  type="button"
                  onClick={() => setWebResult(f)}
                  className="rounded border border-sky-200 bg-white px-1.5 py-0.5 font-medium text-sky-800 hover:border-sky-500 dark:border-sky-800 dark:bg-slate-900 dark:text-sky-200"
                >
                  {f.title}
                </button>
              ))}
          </div>
        )}

        {webResult && !webLoading && (
          <div className="rounded-xl border-2 border-sky-400/70 bg-sky-50/75 p-3 dark:border-sky-600/60 dark:bg-sky-950/35">
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-bold text-sky-800 dark:text-sky-300">
                <Globe className="h-3.5 w-3.5" />
                Google Result · {webResult.subj}
              </span>
              <button
                type="button"
                onClick={() => setWebResult(null)}
                className="rounded p-0.5 text-slate-400 hover:bg-white/70 hover:text-slate-700"
                title="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">{webResult.title}</div>
            <div className="my-1 break-words font-mono text-[13.5px] font-bold text-[#7c1627] dark:text-[#f1a7b3]">
              {webResult.formula}
            </div>
            {webResult.variables && (
              <div className="text-[11px] text-slate-700 dark:text-slate-300">
                <span className="font-semibold">Variables:</span> {webResult.variables}
              </div>
            )}
            {webResult.note && (
              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                {webResult.note}
              </div>
            )}
            {webResult.sources && webResult.sources.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {webResult.sources.map((src, i) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 truncate rounded border border-sky-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-sky-700 hover:underline dark:border-sky-800 dark:bg-slate-900 dark:text-sky-300"
                  >
                    <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{src.title || `Source ${i + 1}`}</span>
                  </a>
                ))}
              </div>
            )}
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onInsertText(
                    `${webResult.title}: ${webResult.formula}${webResult.variables ? `\n(${webResult.variables})` : ''}\n`
                  )
                }
                className="flex-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Insert Text
              </button>
              <button
                type="button"
                onClick={() =>
                  stampFormula({
                    subj: webResult.subj,
                    chapter: 'Web',
                    title: webResult.title,
                    formula: webResult.formula,
                    note: webResult.note || webResult.variables || 'Verified via Google Search',
                  })
                }
                className="flex-1 rounded-lg bg-[#7c1627] py-1 text-[11px] font-semibold text-white hover:bg-[#61111e]"
              >
                Stamp Card
              </button>
            </div>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="space-y-2 py-4">
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Not found in built-in {tab} formulas.
              </p>
              {query.trim().length >= 2 && (
                <button
                  type="button"
                  disabled={webLoading}
                  onClick={() => runWebSearch()}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#7c1627] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#61111e] disabled:opacity-50"
                >
                  <Globe className="h-3.5 w-3.5" />
                  Search &ldquo;{query.trim()}&rdquo; on Google
                </button>
              )}
            </div>

            {otherSubjectMatches.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">
                  Found in other subjects:
                </div>
                {otherSubjectMatches.map((f, idx) => (
                  <div
                    key={`other-${f.title}-${idx}`}
                    className="rounded-xl border border-slate-200 bg-slate-50/75 p-2.5 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">
                        {f.subj} · {f.chapter} · <b className="text-slate-700 dark:text-slate-200">{f.title}</b>
                      </span>
                      {f.bn && <span className="shrink-0 text-[10px] font-semibold text-[#7c1627] dark:text-[#f1a7b3]">{f.bn}</span>}
                    </div>
                    <div className="font-mono text-[13px] font-bold text-slate-900 dark:text-white">
                      {f.formula}
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInsertText(`${f.title}: ${f.formula}\n`)}
                        className="flex-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        Insert Text
                      </button>
                      <button
                        type="button"
                        onClick={() => stampFormula(f)}
                        className="flex-1 rounded-lg bg-[#7c1627] py-1 text-[11px] font-semibold text-white hover:bg-[#61111e]"
                      >
                        Stamp Card
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          filtered.map((f, idx) => (
            <div
              key={`${f.title}-${idx}`}
              className="rounded-xl border border-slate-200 bg-slate-50/75 p-2.5 dark:border-slate-700 dark:bg-slate-800/50"
            >
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-medium">
                  {f.chapter} · <b className="text-slate-700 dark:text-slate-200">{f.title}</b>
                </span>
                {f.bn && <span className="shrink-0 text-[10px] font-semibold text-[#7c1627] dark:text-[#f1a7b3]">{f.bn}</span>}
              </div>
              <div className="font-mono text-[13px] font-bold text-slate-900 dark:text-white">
                {f.formula}
              </div>
              <div className="mb-2 text-[11px] text-slate-500 dark:text-slate-400">
                {f.note}
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onInsertText(`${f.title}: ${f.formula}\n`)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white py-1 text-[11px] font-semibold text-slate-700 hover:border-[#7c1627] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Insert Text
                </button>
                <button
                  type="button"
                  onClick={() => stampFormula(f)}
                  className="flex-1 rounded-lg bg-[#7c1627] py-1 text-[11px] font-semibold text-white hover:bg-[#61111e]"
                >
                  Stamp Card
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
