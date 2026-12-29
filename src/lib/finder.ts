import type { DB, FinderAnswers, Product, Step, T } from '../types';
import { byId, priceOf } from './catalog';

/* ---------- Constants & Rules ---------- */

/**
 * Rule-based product discovery over the pharmacy's own catalogue fields. No AI and no diagnosis.
 * - Items marked "needs pharmacist review" never appear.
 * - A routine holds at most one product with active ingredients.
 * - Very sensitive skin, or actives already in use: no actives are suggested.
 * - Pregnancy, breastfeeding or current treatment: no actives, no "ask first" items.
 */
export const STEPS: Step[] = ['cleanser', 'treatment', 'moisturizer', 'sunscreen', 'extra'];

export const SKIN: Record<string, T> = {
  oily: { ar: 'دهنية', en: 'Oily' },
  dry: { ar: 'جافة', en: 'Dry' },
  combination: { ar: 'مختلطة', en: 'Combination' },
  normal: { ar: 'عادية', en: 'Normal' },
  sensitive: { ar: 'حساسة', en: 'Sensitive' },
  unsure: { ar: 'لست متأكدة', en: 'Not sure' },
};

export const BUDGET: Record<string, { t: T; max: number }> = {
  b1: { t: { ar: 'أقل من 500 ج.م', en: 'Under EGP 500' }, max: 500 },
  b2: { t: { ar: '500 – 1000 ج.م', en: 'EGP 500–1000' }, max: 1000 },
  b3: { t: { ar: '1000 – 2000 ج.م', en: 'EGP 1000–2000' }, max: 2000 },
  b4: { t: { ar: 'أكثر من 2000 ج.م', en: 'Above EGP 2000' }, max: Infinity },
  any: { t: { ar: 'بدون ميزانية محددة', en: 'No specific budget' }, max: Infinity },
};

const ACTIVE_USE = ['retinoid', 'exfoliant', 'vitamin-c', 'acne-treatment'];
const NULL_COST: Record<string, number> = {
  cleanser: 34,
  moisturizer: 32,
  sunscreen: 40,
  treatment: 14,
  extra: 0,
};

export interface Pick {
  product: Product;
  why: T[];
  chosen: boolean;
}

export interface Result {
  groups: { step: Step; picks: Pick[]; later: boolean }[];
  total: number;
  max: number;
  noActives: boolean;
  askFirst: boolean;
  allergy: boolean;
  severe: boolean;
  acne: boolean;
}

/* ---------- Recommendation Engine ---------- */

export function recommend(db: DB, a: FinderAnswers): Result {
  const sensitive = a.sens === 'very' || a.skin === 'sensitive';
  const askFirst = a.pre.some((x) => ['pregnant', 'breastfeeding', 'treatment'].includes(x));
  const severe = a.pre.includes('severe');
  const noActives = sensitive || askFirst || severe || a.using.some((x) => ACTIVE_USE.includes(x));
  const max = BUDGET[a.budget]?.max ?? Infinity;
  const skinKnown = a.skin && a.skin !== 'unsure';

  const pool = db.products.filter(
    (p) =>
      p.step !== 'none' &&
      !p.review &&
      p.status !== 'unavailable' &&
      !(noActives && p.actives.length) &&
      !(askFirst && p.ask_first) &&
      !(sensitive && !p.gentle) &&
      (!skinKnown || p.skins.includes(a.skin as never))
  );

  const score = (p: Product) =>
    p.concerns.filter((c) => a.concerns.includes(c)).length * 10 +
    (skinKnown ? 4 : 0) +
    (p.gentle && a.sens !== 'none' ? 4 : 0) -
    (a.sens === 'slight' || a.sens === 'unsure' ? p.actives.length * 5 : 0) +
    p.best / 25 +
    (p.status === 'available' ? 3 : 0);

  const ranked: Record<string, Product[]> = {};
  for (const s of STEPS) {
    let list = pool.filter((p) => p.step === s).sort((x, y) => score(y) - score(x));
    // Only the treatment step may carry an active, so nothing is doubled up.
    if (s !== 'treatment') list = list.filter((p) => !p.actives.length);
    if (s === 'extra') list = list.filter((p) => p.concerns.some((c) => a.concerns.includes(c)));
    ranked[s] = list;
  }

  const cost = (p: Product) => priceOf(db, p).now;
  const options = STEPS.map((s) => {
    const top = ranked[s].slice(0, 4);
    const cheap = [...ranked[s]].sort((x, y) => cost(x) - cost(y))[0];
    return [null, ...new Set(cheap ? [...top, cheap] : top)] as (Product | null)[];
  });

  let best: { v: number; set: (Product | null)[]; sum: number } = {
    v: -1e9,
    set: STEPS.map(() => null),
    sum: 0,
  };

  const walk = (i: number, v: number, sum: number, set: (Product | null)[]) => {
    if (sum > max) return;
    if (i === STEPS.length) {
      if (v > best.v) best = { v, set, sum };
      return;
    }
    for (const o of options[i]) {
      walk(
        i + 1,
        v + (o ? score(o) + 1 : -NULL_COST[STEPS[i]]),
        sum + (o ? cost(o) : 0),
        [...set, o]
      );
    }
  };

  walk(0, 0, 0, []);

  const why = (p: Product): T[] => {
    const out: T[] = [];
    const cs = p.concerns
      .filter((c) => a.concerns.includes(c))
      .map((c) => byId(db.concerns, c)!.name)
      .filter(Boolean);

    if (cs.length) {
      out.push({
        ar: `يرتبط بما اخترتِه: ${cs.map((c) => c.ar).join('، ')}`,
        en: `Relates to what you chose: ${cs.map((c) => c.en.toLowerCase()).join(', ')}`,
      });
    }
    if (skinKnown) {
      out.push({
        ar: `مدرج للبشرة ${SKIN[a.skin].ar}`,
        en: `Listed for ${SKIN[a.skin].en.toLowerCase()} skin`,
      });
    }
    if (p.gentle && a.sens !== 'none') {
      out.push({
        ar: 'بلا مكونات فعالة قوية',
        en: 'No strong active ingredients',
      });
    }
    if (!out.length) {
      out.push({
        ar: 'خطوة أساسية في أي روتين',
        en: 'A basic step in any routine',
      });
    }
    return out;
  };

  const groups = STEPS.map((step, i) => {
    const pick = best.set[i];
    const others = ranked[step].filter((p) => p !== pick).slice(0, step === 'extra' ? 1 : 2);
    return {
      step,
      later: !pick && step !== 'extra',
      picks: [...(pick ? [pick] : []), ...others].map((product) => ({
        product,
        why: why(product),
        chosen: product === pick,
      })),
    };
  }).filter((g) => g.picks.length);

  return {
    groups,
    total: best.sum,
    max,
    noActives,
    askFirst,
    allergy: a.pre.includes('allergy'),
    severe,
    acne: a.concerns.some((c) => ['acne', 'blackheads', 'whiteheads'].includes(c)),
  };
}