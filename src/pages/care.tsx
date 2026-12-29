import React, { useEffect, useRef, useState } from 'react';
import type { FinderAnswers, Product, Step, T } from '../types';
import { blankFinder, byId, useStore } from '../lib/store';
import { money, priceOf } from '../lib/catalog';
import { BUDGET, recommend, SKIN } from '../lib/finder';
import { askText } from '../lib/messages';
import { AddButton, Crumbs, DemoNote, Head, Icon, Link, Pic, Price, StatusTag } from '../ui';
import { Missing } from './catalog';

/* ---------- Option Labels ---------- */

const STEP_NAME: Record<Step, T> = {
  cleanser: { ar: 'المنظفات', en: 'Cleansers' },
  treatment: { ar: 'العناية الموجهة', en: 'Targeted treatments' },
  moisturizer: { ar: 'المرطبات', en: 'Moisturizers' },
  sunscreen: { ar: 'واقيات الشمس', en: 'Sunscreens' },
  extra: { ar: 'عناية إضافية', en: 'Additional care' },
  none: { ar: '', en: '' },
};

const SENS: Record<string, T> = {
  none: { ar: 'غير حساسة', en: 'Not sensitive' },
  slight: { ar: 'حساسة قليلًا', en: 'Slightly sensitive' },
  very: { ar: 'شديدة الحساسية', en: 'Very sensitive' },
  unsure: { ar: 'لست متأكدة', en: 'Not sure' },
};

const USING: Record<string, T> = {
  cleanser: { ar: 'غسول', en: 'Cleanser' },
  moisturizer: { ar: 'مرطب', en: 'Moisturizer' },
  sunscreen: { ar: 'واقي شمس', en: 'Sunscreen' },
  retinoid: { ar: 'ريتينول أو ريتينويد', en: 'Retinol or retinoid' },
  exfoliant: { ar: 'مقشر AHA أو BHA', en: 'AHA or BHA exfoliant' },
  'vitamin-c': { ar: 'فيتامين C', en: 'Vitamin C' },
  'acne-treatment': { ar: 'علاج للحبوب', en: 'Acne treatment' },
};

const PRE: Record<string, T> = {
  pregnant: { ar: 'حمل', en: 'Pregnant' },
  breastfeeding: { ar: 'رضاعة', en: 'Breastfeeding' },
  allergy: { ar: 'حساسية من مكونات', en: 'Ingredient allergies' },
  treatment: { ar: 'علاج حالي للبشرة أو أدوية منتظمة', en: 'Current skin treatment or regular medicines' },
  severe: {
    ar: 'حبوب عميقة أو مؤلمة أو مستمرة أو تترك ندبات',
    en: 'Acne that is deep, painful, persistent or scarring',
  },
};

/* ---------- Skin Routine Finder ---------- */

export function Finder() {
  const { t, tx, db, finder, setFinder } = useStore();
  const [a, setA] = useState<FinderAnswers>(finder ?? blankFinder);
  const [i, setI] = useState(finder?.skin ? 1 : 0);
  const [done, setDone] = useState(!!finder?.budget);
  const [err, setErr] = useState('');
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    top.current?.focus();
  }, [i, done]);

  const multi = (k: 'concerns' | 'using' | 'pre', v: string) => {
    setErr('');
    setA((o) => ({
      ...o,
      [k]: o[k].includes(v) ? o[k].filter((x) => x !== v) : [...o[k], v],
    }));
  };

  const one = (k: 'skin' | 'sens' | 'budget', v: string) => {
    setErr('');
    setA((o) => ({ ...o, [k]: v }));
  };

  const Radio = ({ k, opts }: { k: 'skin' | 'sens' | 'budget'; opts: Record<string, T> }) => (
    <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
      {Object.entries(opts).map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={a[k] === v}
          className="chip !min-h-14 justify-between !rounded-2xl text-lg"
          onClick={() => one(k, v)}
        >
          {tx(l)}
          {a[k] === v && <Icon n="check" s={20} />}
        </button>
      ))}
    </div>
  );

  const Multi = ({ k, opts }: { k: 'concerns' | 'using' | 'pre'; opts: [string, T][] }) => (
    <div className="flex flex-wrap gap-2.5">
      {opts.map(([v, l]) => (
        <button
          key={v}
          type="button"
          aria-pressed={a[k].includes(v)}
          className="chip text-start"
          onClick={() => multi(k, v)}
        >
          {tx(l)}
        </button>
      ))}
    </div>
  );

  const steps: { q: string; h: string; body: React.ReactNode; need?: () => string }[] = [
    {
      q: t('ما نوع بشرتك؟', 'What is your skin type?'),
      h: t(
        'فكري في شعور بشرتك بعد الغسل بساعة.',
        'Think about how your skin feels an hour after washing.'
      ),
      body: Radio({ k: 'skin', opts: SKIN }),
      need: () => (a.skin ? '' : t('اختاري إجابة للمتابعة', 'Choose an answer to continue')),
    },
    {
      q: t('ما أهم اهتمامات بشرتك؟', 'What are your main skin concerns?'),
      h: t('يمكنك اختيار أكثر من إجابة.', 'Choose as many as you like.'),
      body: Multi({ k: 'concerns', opts: db.concerns.map((c) => [c.id, c.name]) }),
      need: () =>
        a.concerns.length ? '' : t('اختاري اهتمامًا واحدًا على الأقل', 'Choose at least one concern'),
    },
    {
      q: t('ما درجة حساسية بشرتك؟', 'How sensitive is your skin?'),
      h: t('هل تحمر أو تلسع مع المنتجات الجديدة؟', 'Does it redden or sting with new products?'),
      body: Radio({ k: 'sens', opts: SENS }),
      need: () => (a.sens ? '' : t('اختاري إجابة للمتابعة', 'Choose an answer to continue')),
    },
    {
      q: t('ما ميزانيتك للروتين كله؟', 'What is your budget for the whole routine?'),
      h: t('سنبقي المجموع ضمنها قدر الإمكان.', 'We keep the total within it where we can.'),
      body: Radio({
        k: 'budget',
        opts: Object.fromEntries(Object.entries(BUDGET).map(([k, v]) => [k, v.t])),
      }),
      need: () => (a.budget ? '' : t('اختاري إجابة للمتابعة', 'Choose an answer to continue')),
    },
    {
      q: t('ماذا تستخدمين حاليًا؟', 'What are you using now?'),
      h: t(
        'اختياري. يساعدنا على تجنب الجمع بين المواد الفعالة.',
        'Optional. It helps us avoid doubling up on actives.'
      ),
      body: (
        <>
          {Multi({ k: 'using', opts: Object.entries(USING) })}
          <label className="mt-5 block">
            <span className="mb-1.5 block font-medium">{t('منتجات أخرى', 'Anything else')}</span>
            <input
              id="q-using"
              className="field"
              value={a.usingText}
              onChange={(e) => setA({ ...a, usingText: e.target.value })}
            />
          </label>
        </>
      ),
    },
    {
      q: t('هل هناك ما يجب مراعاته؟', 'Anything we should take into account?'),
      h: t(
        'اختياري. تبقى الإجابات في هذه الصفحة ولا تُحفظ ولا تُرسل.',
        'Optional. These answers stay on this page: they are not saved or sent.'
      ),
      body: Multi({ k: 'pre', opts: Object.entries(PRE) }),
    },
  ];

  if (done) {
    return (
      <Results
        a={a}
        restart={() => {
          setA(blankFinder);
          setFinder(null);
          setI(0);
          setDone(false);
        }}
        edit={() => {
          setDone(false);
          setI(0);
        }}
      />
    );
  }

  const s = steps[i];
  const next = () => {
    const m = s.need?.();
    if (m) return setErr(m);
    if (i < steps.length - 1) setI(i + 1);
    else {
      setFinder(a);
      setDone(true);
    }
  };

  return (
    <div className="bg-beige">
      <div className="wrap grid gap-8 py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] md:py-14 lg:gap-16">
        <div>
          <h1 className="!text-[clamp(1.6rem,1.2rem+1.8vw,2.7rem)]">
            {t('اكتشفي روتين العناية المناسب لك', 'Find your perfect skincare routine')}
          </h1>
          <p className="mt-3 hidden text-soft md:block">
            {t(
              'يقترح المكتشف منتجات من الكتالوج وفق قواعد ثابتة. لا يشخص الأمراض ولا يصف أدوية.',
              'The finder suggests catalogue products using fixed rules. It does not diagnose conditions or prescribe medicines.'
            )}
          </p>
          <Pic src="img/cat-serums.webp" className="mt-8 !hidden aspect-square rounded-3xl md:!block" />
        </div>

        <div
          className="panel flex min-h-[480px] flex-col"
          ref={top}
          tabIndex={-1}
          style={{ outline: 'none' }}
        >
          <div className="mb-6">
            <p className="mb-2 text-sm text-soft">
              {t(`سؤال ${i + 1} من ${steps.length}`, `Question ${i + 1} of ${steps.length}`)}
            </p>
            <div
              role="progressbar"
              aria-valuenow={i + 1}
              aria-valuemin={1}
              aria-valuemax={steps.length}
              aria-label={t('التقدم', 'Progress')}
              className="flex gap-1.5"
            >
              {steps.map((_, k) => (
                <i
                  key={k}
                  className={`h-1.5 flex-1 rounded-full ${k <= i ? 'bg-sage' : 'bg-sand'}`}
                />
              ))}
            </div>
          </div>

          <h2>{s.q}</h2>
          <p className="mb-6 mt-1.5 text-soft">{s.h}</p>
          {s.body}
          {err && (
            <p role="alert" className="mt-4 text-alert">
              {err}
            </p>
          )}

          <div className="mt-auto flex justify-between gap-3 pt-8">
            {i > 0 ? (
              <button
                type="button"
                className="btn line"
                onClick={() => {
                  setErr('');
                  setI(i - 1);
                }}
              >
                {t('السابق', 'Back')}
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn min-w-36" onClick={next}>
              {i === steps.length - 1 ? t('عرض النتائج', 'Show results') : t('التالي', 'Next')}
            </button>
          </div>
        </div>

        <p className="text-sm text-soft md:hidden">
          {t(
            'يقترح المكتشف منتجات من الكتالوج وفق قواعد ثابتة. لا يشخص الأمراض ولا يصف أدوية.',
            'The finder suggests catalogue products using fixed rules. It does not diagnose conditions or prescribe medicines.'
          )}
        </p>
      </div>
    </div>
  );
}

/* ---------- Finder Results ---------- */

function Results({
  a,
  restart,
  edit,
}: {
  a: FinderAnswers;
  restart: () => void;
  edit: () => void;
}) {
  const { t, tx, db, lang, add, saveRoutine, openWa, say, link } = useStore();
  const r = recommend(db, a);
  const [sel, setSel] = useState<string[]>(() =>
    r.groups.flatMap((g) => g.picks.filter((p) => p.chosen).map((p) => p.product.id))
  );

  const items = sel.map((id) => byId(db.products, id)).filter(Boolean) as Product[];
  const total = items.reduce((s, p) => s + priceOf(db, p).now, 0);
  const treatments = items.filter((p) => p.step === 'treatment').length;
  const toggle = (id: string) =>
    setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const Note = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => (
    <div className={`rounded-2xl p-5 ${strong ? 'bg-[#f3dcd2]' : 'bg-mist'}`}>{children}</div>
  );

  const ask = () =>
    openWa({
      title: { ar: 'اسألي الصيدلي عن الاقتراحات', en: 'Ask the pharmacist about these' },
      note: {
        ar: 'لم نضف إجاباتك الصحية إلى الرسالة. أضيفي ما تودين مشاركته.',
        en: 'We left your health answers out of this message. Add anything you want to share.',
      },
      text: t(
        `مرحبًا، هل يناسبني هذا الروتين؟\nنوع البشرة: ${SKIN[a.skin].ar}\nالاهتمامات: ${a.concerns
          .map((c) => byId(db.concerns, c)?.name.ar)
          .join('، ')}\n\n${items.map((p) => `- ${p.name.ar}`).join('\n')}`,
        `Hello, is this routine right for me?\nSkin type: ${SKIN[a.skin].en}\nConcerns: ${a.concerns
          .map((c) => byId(db.concerns, c)?.name.en)
          .join(', ')}\n\n${items.map((p) => `- ${p.name.en}`).join('\n')}`
      ),
    });

  return (
    <div className="wrap pb-40 pt-8">
      <h1>{t('منتجات تناسب إجاباتك', 'Products that match your answers')}</h1>
      <p className="mt-3 max-w-[70ch] text-lg text-soft">
        {t(
          `بشرة ${SKIN[a.skin].ar}، مع اهتمام بـ: ${a.concerns
            .map((c) => byId(db.concerns, c)?.name.ar)
            .join('، ')}.`,
          `${
            SKIN[a.skin].en === 'Not sure'
              ? 'Skin type not sure'
              : `${SKIN[a.skin].en} skin`
          }, with a focus on ${a.concerns
            .map((c) => byId(db.concerns, c)?.name.en.toLowerCase())
            .join(', ')}.`
        )}{' '}
        <button type="button" className="txt" onClick={edit}>
          {t('تعديل الإجابات', 'Edit answers')}
        </button>
      </p>

      <div className="mt-6 grid gap-3">
        {r.severe && (
          <Note strong>
            <strong>{t('ننصح بتقييم مختص أولًا.', 'See a professional first.')}</strong>{' '}
            {t(
              'الحبوب العميقة أو المؤلمة أو المستمرة أو التي تترك ندبات تحتاج طبيب جلدية. نعرض هنا عناية لطيفة فقط.',
              'Acne that is deep, painful, persistent or scarring needs a dermatologist. We’re showing gentle care only.'
            )}
          </Note>
        )}
        {r.askFirst && (
          <Note strong>
            <strong>
              {t(
                'اسألي الصيدلي أو الطبيب قبل البدء.',
                'Check with a pharmacist or doctor before you start.'
              )}
            </strong>{' '}
            {t(
              'بناءً على إجابتك، استبعدنا المواد الفعالة والمنتجات التي تحتاج استشارة.',
              'Because of your answer, we left out active ingredients and anything that needs advice first.'
            )}
          </Note>
        )}
        {r.allergy && (
          <Note strong>
            <strong>
              {t('راجعي قائمة المكونات على العبوة.', 'Check the ingredient list on the pack.')}
            </strong>{' '}
            {t(
              'لا يستطيع المكتشف استبعاد المواد التي تسبب لك حساسية.',
              'The finder can’t screen out your allergens.'
            )}
          </Note>
        )}
        {!r.askFirst && !r.severe && r.noActives && (
          <Note>
            {t(
              'بسبب حساسية بشرتك أو ما تستخدمينه حاليًا، لم نقترح أي مادة فعالة إضافية.',
              'Because of your skin’s sensitivity or what you already use, we haven’t suggested any extra active.'
            )}
          </Note>
        )}
        {r.acne && !r.severe && (
          <Note>
            {t(
              'إذا كانت الحبوب عميقة أو مؤلمة أو مستمرة أو تترك ندبات، راجعي طبيب الجلدية.',
              'If your acne is deep, painful, persistent or scarring, see a dermatologist.'
            )}
          </Note>
        )}
      </div>

      {r.groups.map((g) => (
        <section key={g.step} className="mt-12">
          <Head
            title={tx(STEP_NAME[g.step])}
            sub={
              g.later
                ? t(
                    'خارج ميزانيتك الآن. أضيفيه لاحقًا إن أردتِ.',
                    'Outside your budget for now. Add it later if you like.'
                  )
                : g.step === 'treatment' && g.picks.length > 1
                  ? t('اختاري واحدًا فقط من هذه المجموعة.', 'Pick only one from this group.')
                  : a.using.includes(g.step)
                    ? t('لديك واحد بالفعل؟ يمكنك الاستمرار عليه.', 'Already have one? You can keep using it.')
                    : undefined
            }
          />

          <div className="grid gap-4 lg:grid-cols-2">
            {g.picks.map(({ product: p, why }) => {
              const on = sel.includes(p.id);
              return (
                <article
                  key={p.id}
                  className={`grid grid-cols-[104px_minmax(0,1fr)] gap-4 rounded-3xl border-2 bg-white p-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:p-5 ${
                    on ? 'border-sage' : 'border-transparent'
                  }`}
                >
                  <Link to="product" slug={p.id} tabIndex={-1} aria-hidden="true">
                    <Pic src={p.images[0]} className="aspect-[4/5] rounded-2xl" />
                  </Link>
                  <div className="grid content-start gap-2">
                    <h3 className="!font-body !font-medium !text-ink">
                      <Link to="product" slug={p.id} className="hover:underline">
                        {tx(p.name)}
                      </Link>
                    </h3>
                    <Price {...priceOf(db, p)} />
                    <StatusTag s={p.status} />
                  </div>
                  <div className="col-span-2 grid gap-3">
                    <div>
                      <p className="font-medium">{t('لماذا يظهر هنا', 'Why it’s here')}</p>
                      <ul className="lines text-soft">
                        {why.map((w) => (
                          <li key={w.en}>{tx(w)}</li>
                        ))}
                      </ul>
                    </div>
                    <p className="text-soft">
                      <span className="font-medium text-ink">
                        {t('مكونات مرتبطة: ', 'Relevant ingredients: ')}
                      </span>
                      {p.ingredients.map((x) => tx(byId(db.ingredients, x)?.name)).join(t('، ', ', '))}
                    </p>
                    <p className="text-soft">
                      <span className="font-medium text-ink">
                        {t('الاستخدام: ', 'How to use: ')}
                      </span>
                      {tx(p.howto).split('\n').join(' ')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={on}
                        className={`btn small ${on ? '' : 'line'}`}
                        onClick={() => toggle(p.id)}
                      >
                        {on ? (
                          <>
                            <Icon n="check" s={16} />
                            {t('ضمن روتيني', 'In my routine')}
                          </>
                        ) : (
                          t('أضيفي لروتيني', 'Add to my routine')
                        )}
                      </button>
                      <Link to="product" slug={p.id} className="txt px-2 py-2.5">
                        {t('التفاصيل', 'Details')}
                      </Link>
                      <button
                        type="button"
                        className="txt min-h-11 px-2"
                        onClick={() =>
                          openWa({
                            title: { ar: 'اسألي عن المنتج', en: 'Ask about this product' },
                            text: askText(t, tx(p.name), link('product', p.id)),
                          })
                        }
                      >
                        {t('اسألي عبر واتساب', 'Ask on WhatsApp')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}

      {treatments > 1 && (
        <p role="alert" className="mt-8 rounded-2xl bg-[#f3dcd2] p-5">
          <strong>
            {t('اخترتِ أكثر من عناية موجهة.', 'You’ve picked more than one targeted treatment.')}
          </strong>{' '}
          {t(
            'استخدامها معًا قد يسبب تهيجًا. ابقي على واحدة أو اسألي الصيدلي.',
            'Using them together can irritate skin. Keep one, or ask the pharmacist.'
          )}
        </p>
      )}

      <div className="mt-10 flex flex-wrap gap-3">
        <button type="button" className="btn line" onClick={ask}>
          <Icon n="chat" s={18} />
          {t('اسألي الصيدلي عن هذه الاقتراحات', 'Ask the pharmacist about these')}
        </button>
        <button type="button" className="btn line" onClick={restart}>
          {t('ابدئي من جديد', 'Restart the questionnaire')}
        </button>
      </div>

      <p className="mt-6 max-w-[75ch] text-sm text-soft">
        {t(
          'هذه اقتراحات تجميلية عامة مبنية على بيانات الكتالوج، وليست تشخيصًا طبيًا. يجب أن يراجع صيدلي بيانات المنتجات قبل تشغيل المتجر فعليًا.',
          'These are general cosmetic suggestions based on catalogue data, not a medical diagnosis. A pharmacist should review the product data before the store goes live.'
        )}
      </p>
      <DemoNote />

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-sand bg-ivory">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
          <p>
            <strong className="font-semibold text-olive">
              <bdi>{money(total, lang)}</bdi>
            </strong>{' '}
            <span className="text-soft">
              {t(`لعدد ${items.length} منتجات`, `for ${items.length} products`)}
              {r.max < Infinity &&
                (total <= r.max
                  ? t('، ضمن ميزانيتك', ', within budget')
                  : t('، أعلى من ميزانيتك', ', over budget'))}
            </span>
          </p>
          <div className="flex flex-1 gap-2 sm:flex-none">
            <button
              type="button"
              disabled={!items.length}
              className="btn line small flex-1"
              onClick={() =>
                saveRoutine(
                  t(`روتين البشرة ${SKIN[a.skin].ar}`, `${SKIN[a.skin].en} skin routine`),
                  sel
                )
              }
            >
              {t('حفظ الروتين', 'Save routine')}
            </button>
            <button
              type="button"
              disabled={!items.length}
              className="btn small flex-1"
              onClick={() => {
                items.forEach((p) => add(p.id, 1, 'p', true));
                say(
                  t(
                    `أضيف ${items.length} منتجات إلى السلة`,
                    `${items.length} products added to cart`
                  )
                );
              }}
            >
              {t('أضيفي الكل للسلة', 'Add all to cart')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Routines Builder & Details ---------- */

export function Routines({ id }: { id?: string }) {
  const { t, tx, db } = useStore();
  if (id) return <RoutinePage id={id} />;

  return (
    <div className="wrap pb-20 pt-6">
      <Crumbs items={[[t('الروتينات', 'Routine builder')]]} />
      <h1>{t('ابني روتينك خطوة بخطوة', 'Build your routine, step by step')}</h1>
      <p className="mb-9 mt-3 max-w-[65ch] text-lg text-soft">
        {t(
          'اختاري نقطة بداية، ثم بدلي المنتجات في كل خطوة. هذه إرشادات تجميلية عامة وليست علاجًا طبيًا.',
          'Pick a starting point, then swap the product at each step. This is general cosmetic guidance, not medical treatment.'
        )}
      </p>
      <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
        {db.routines.map((r) => (
          <Link key={r.id} to="routines" slug={r.id} className="group block">
            <Pic src={r.image} className="aspect-[4/3] rounded-2xl" />
            <h2 className="mt-3 !text-xl group-hover:underline">{tx(r.title)}</h2>
            <p className="text-soft">{tx(r.intro)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

function RoutinePage({ id }: { id: string }) {
  const { t, tx, db, lang, add, say, saveRoutine } = useStore();
  const r = byId(db.routines, id);
  const [pick, setPick] = useState<Record<number, string>>({});

  useEffect(() => setPick({}), [id]);
  if (!r) return <Missing />;

  const chosen = r.steps.map((s, i) => {
    const opts = s.products.map((x) => byId(db.products, x)).filter(Boolean) as Product[];
    const cur =
      pick[i] === ''
        ? undefined
        : opts.find((p) => p.id === pick[i]) ??
          opts.find((p) => p.status !== 'unavailable') ??
          opts[0];
    return { s, opts, cur, i };
  });

  const items = chosen.map((c) => c.cur).filter((p) => p && p.status !== 'unavailable') as Product[];
  const total = items.reduce((n, p) => n + priceOf(db, p).now, 0);

  return (
    <div className="wrap pb-20 pt-6">
      <Crumbs items={[[t('الروتينات', 'Routine builder'), 'routines'], [tx(r.title)]]} />
      <div className="mb-10 grid items-center gap-6 md:grid-cols-[1fr_1.1fr] md:gap-12">
        <div>
          <h1>{tx(r.title)}</h1>
          <p className="mt-3 text-lg text-soft">{tx(r.intro)}</p>
          <p className="mt-2">
            {t('وقت الاستخدام: ', 'When: ')}
            {tx(r.when)}
          </p>
        </div>
        <Pic src={r.image} eager className="aspect-[16/9] rounded-3xl" />
      </div>

      <ol className="grid gap-4">
        {chosen.map(({ s, opts, cur, i }) => (
          <li key={i} className="panel grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            <div className="flex gap-4">
              <span className="display text-4xl leading-none text-sage">{i + 1}</span>
              <div>
                <h2 className="!text-xl">{tx(s.title)}</h2>
                <p className="mt-1 text-soft">{tx(s.text)}</p>
                {opts.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('بدائل', 'Options')}>
                    {opts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="chip !px-4 text-start text-[.95rem] leading-tight"
                        aria-pressed={cur?.id === p.id}
                        onClick={() => setPick({ ...pick, [i]: p.id })}
                      >
                        {tx(p.name)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {cur && (
              <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[120px_minmax(0,1fr)_auto]">
                <Pic src={cur.images[0]} className="aspect-square rounded-2xl" />
                <div className="grid gap-1.5">
                  <Link to="product" slug={cur.id} className="font-medium leading-snug hover:underline">
                    {tx(cur.name)}
                  </Link>
                  <Price {...priceOf(db, cur)} />
                  <StatusTag s={cur.status} />
                </div>
                <AddButton p={cur} small className="col-span-2 sm:col-span-1" />
              </div>
            )}
          </li>
        ))}
      </ol>

      <p className="mt-6 rounded-2xl bg-mist p-5">{tx(r.note)}</p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <p className="me-auto text-lg">
          {t('إجمالي الروتين: ', 'Routine total: ')}
          <strong className="font-semibold text-olive">
            <bdi>{money(total, lang)}</bdi>
          </strong>
        </p>
        <button
          type="button"
          className="btn line"
          onClick={() =>
            saveRoutine(
              tx(r.title),
              items.map((p) => p.id)
            )
          }
        >
          {t('حفظ الروتين', 'Save routine')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            items.forEach((p) => add(p.id, 1, 'p', true));
            say(t('أضيف الروتين إلى السلة', 'Routine added to cart'));
          }}
        >
          {t('أضيفي الروتين للسلة', 'Add routine to cart')}
        </button>
      </div>

      <p className="mt-6 text-sm text-soft">
        {t('إرشادات تجميلية عامة، وليست علاجًا طبيًا.', 'General cosmetic guidance, not medical treatment.')}
      </p>
      <DemoNote />
    </div>
  );
}