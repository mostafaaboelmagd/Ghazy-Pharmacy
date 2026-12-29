import type { DB, Ingredient, T } from '../types';
import { buildProducts } from './products';

const t = (ar: string, en: string): T => ({ ar, en });

/* ---------- Ingredients & Products ---------- */

const ingredients: Ingredient[] = (
  [
    ['ceramides', 'سيراميدات', 'Ceramides', 'السيراميدات تدعم حاجز البشرة.', 'Ceramides support the skin barrier.'],
    ['niacinamide', 'نياسيناميد', 'Niacinamide', 'النياسيناميد يحسن مظهر اللمعان وتفاوت اللون.', 'Niacinamide improves the look of shine and uneven tone.'],
    ['hyaluronic-acid', 'حمض الهيالورونيك', 'Hyaluronic acid', 'حمض الهيالورونيك يجذب الماء إلى سطح البشرة.', 'Hyaluronic acid draws water to the skin’s surface.'],
    ['glycerin', 'جليسرين', 'Glycerin', 'الجليسرين يرطب ويقلل الإحساس بالشد.', 'Glycerin hydrates and eases tightness.'],
    ['zinc', 'زنك', 'Zinc', 'الزنك يساعد على ضبط مظهر الدهون.', 'Zinc helps keep visible oil in check.'],
    ['micelles', 'ميسيلات', 'Micelles', 'الميسيلات تلتقط المكياج والأوساخ دون فرك.', 'Micelles pick up makeup and dirt without rubbing.'],
    ['panthenol', 'بانثينول (B5)', 'Panthenol (B5)', 'البانثينول يهدئ ويلطف.', 'Panthenol soothes and softens.'],
    ['vitamin-e', 'فيتامين E', 'Vitamin E', 'فيتامين E مضاد أكسدة ومطرٍ.', 'Vitamin E is an antioxidant that also softens.'],
    ['tea-tree', 'زيت شجرة الشاي', 'Tea tree oil', 'زيت شجرة الشاي منقٍ للبشرة الدهنية.', 'Tea tree oil helps purify oily skin.'],
    ['bha', 'حمض الساليسيليك (BHA)', 'Salicylic acid (BHA)', 'أحماض BHA تقشر بلطف داخل المسام.', 'BHA exfoliates gently inside the pore.'],
    ['alpha-arbutin', 'ألفا أربوتين', 'Alpha arbutin', 'ألفا أربوتين يقلل مظهر البقع الداكنة.', 'Alpha arbutin reduces the look of dark spots.'],
    ['mineral-water', 'مياه معدنية', 'Mineral water', 'المياه المعدنية تنعش وتلطف.', 'Mineral water refreshes and softens.'],
    ['vitamin-c', 'فيتامين C', 'Vitamin C', 'فيتامين C مضاد أكسدة يمنح البشرة إشراقًا.', 'Vitamin C is an antioxidant that brightens the look of skin.'],
    ['thiamidol', 'ثياميدول', 'Thiamidol', 'الثياميدول يستهدف مظهر التصبغات.', 'Thiamidol targets the look of pigmentation.'],
    ['snail-mucin', 'ميوسين الحلزون', 'Snail mucin', 'ميوسين الحلزون يرطب ويترك ملمسًا ناعمًا.', 'Snail mucin hydrates and leaves skin smooth.'],
    ['madecassoside', 'ماديكاسوسيد', 'Madecassoside', 'الماديكاسوسيد يهدئ الإحساس بعدم الراحة.', 'Madecassoside calms uncomfortable skin.'],
    ['shea', 'زبدة الشيا', 'Shea butter', 'زبدة الشيا تغذي وتنعم.', 'Shea butter nourishes and softens.'],
    ['uv-filters', 'مرشحات UV', 'UV filters', 'مرشحات الأشعة تحمي من UVA وUVB.', 'UV filters protect against UVA and UVB.'],
    ['benzoyl-peroxide', 'بنزويل بيروكسيد', 'Benzoyl peroxide', 'مادة علاجية للحبوب تستخدم بإرشاد الصيدلي.', 'An acne active used under pharmacist guidance.'],
    ['sulfur', 'كبريت', 'Sulfur', 'الكبريت مادة موضعية للحبوب تستخدم بإرشاد الصيدلي.', 'Sulfur is a topical acne active used under pharmacist guidance.'],
    ['caffeine', 'كافيين', 'Caffeine', 'الكافيين يقلل مظهر الانتفاخ مؤقتًا.', 'Caffeine briefly reduces the look of puffiness.'],
    ['petrolatum', 'فازلين طبي', 'Petrolatum', 'الفازلين يحبس الرطوبة داخل الجلد.', 'Petrolatum locks moisture in.'],
    ['antidandruff', 'مادة مضادة للقشرة', 'Anti-dandruff active', 'مادة تساعد على تقليل القشرة الظاهرة.', 'Helps reduce visible flakes.'],
    ['plant-oils', 'زيوت نباتية', 'Plant oils', 'الزيوت النباتية تمنح اللمعان وتقلل الهيشان.', 'Plant oils add shine and tame frizz.'],
    ['plant-waxes', 'شموع نباتية', 'Plant waxes', 'الشموع النباتية تمنح الكثافة والثبات.', 'Plant waxes give body and hold.'],
  ] as const
).map(([id, a, e, da, de]) => ({ id, name: t(a, e), does: t(da, de) }));

const products = buildProducts(Object.fromEntries(ingredients.map((i) => [i.id, i.does])));


/* ---------- Seed Database ---------- */

export const seed: DB = {
  products,
  ingredients,
  categories: [
    {
      id: 'cleansers',
      grp: 'skin',
      sort: 1,
      image: 'img/cat-cleansers.webp',
      name: t('منظفات الوجه', 'Face Cleansers'),
      intro: t('الخطوة الأولى صباحًا ومساءً.', 'The first step, morning and evening.'),
    },
    {
      id: 'serums',
      grp: 'skin',
      sort: 2,
      image: 'img/cat-serums.webp',
      name: t('السيروم والعلاجات', 'Serums & Treatments'),
      intro: t('مكونات مركزة لهدف واحد في كل مرة.', 'Concentrated care, one goal at a time.'),
    },
    {
      id: 'moisturizers',
      grp: 'skin',
      sort: 3,
      image: 'img/cat-moisturizers.webp',
      name: t('المرطبات', 'Moisturizers'),
      intro: t('جل أو كريم أو بلسم حسب نوع بشرتك.', 'Gel, cream or balm to suit your skin.'),
    },
    {
      id: 'sunscreens',
      grp: 'skin',
      sort: 4,
      image: 'img/cat-sunscreens.webp',
      name: t('واقيات الشمس', 'Sunscreens'),
      intro: t('أهم خطوة في الصباح.', 'The step that matters most each morning.'),
    },
    {
      id: 'acne-care',
      grp: 'skin',
      sort: 5,
      image: 'img/cat-acne.webp',
      name: t('العناية بالحبوب', 'Acne Care'),
      intro: t(
        'عناية تجميلية للبشرة المعرضة للحبوب. المنتجات الدوائية تخضع لمراجعة الصيدلي.',
        'Cosmetic care for acne-prone skin. Medicine-like items need pharmacist review.'
      ),
    },
    {
      id: 'dark-spots',
      grp: 'skin',
      sort: 6,
      image: 'img/cat-darkspots.webp',
      name: t('البقع الداكنة والتصبغات', 'Dark Spots & Pigmentation'),
      intro: t('عناية لتوحيد مظهر البشرة، مع واقي الشمس دائمًا.', 'Care for a more even look, always with sunscreen.'),
    },
    {
      id: 'eye-care',
      grp: 'skin',
      sort: 7,
      image: 'img/cat-eye.webp',
      name: t('العناية بالعين', 'Eye Care'),
      intro: t('قوام خفيف لمنطقة رقيقة.', 'Light textures for a delicate area.'),
    },
    {
      id: 'hair-care',
      grp: 'hair',
      sort: 8,
      image: 'img/cat-hair.webp',
      name: t('العناية بالشعر', 'Hair Care'),
      intro: t('فروة رأس مرتاحة وأطراف ناعمة.', 'Comfortable scalp, softer ends.'),
    },
    {
      id: 'body-care',
      grp: 'body',
      sort: 9,
      image: 'img/cat-body.webp',
      name: t('العناية بالجسم', 'Body Care'),
      intro: t('للاستحمام وما بعده.', 'For the shower and right after.'),
    },
    {
      id: 'lip-care',
      grp: 'beauty',
      sort: 10,
      image: 'img/cat-lips.webp',
      name: t('العناية بالشفاه', 'Lip Care'),
      intro: t('ترطيب وحماية طوال اليوم.', 'Moisture and protection all day.'),
    },
    {
      id: 'makeup',
      grp: 'beauty',
      sort: 11,
      image: 'img/cat-makeup.webp',
      name: t('المكياج والجمال', 'Makeup & Beauty'),
      intro: t('أساسيات خفيفة لكل يوم.', 'Light everyday essentials.'),
    },
    {
      id: 'personal-care',
      grp: 'body',
      sort: 12,
      image: 'img/cat-personal.webp',
      name: t('العناية الشخصية', 'Personal Care'),
      intro: t('أساسيات صغيرة تحتاجينها دائمًا.', 'The small things you always need.'),
    },
  ],
  brands: (
    [
      ['cerave', 'CeraVe', 1, 'منظفات ومرطبات يومية تعتمد على السيراميدات.', 'Everyday cleansers and moisturizers built around ceramides.'],
      ['la-roche-posay', 'La Roche-Posay', 1, 'عناية للبشرة الحساسة وواقيات شمس.', 'Care for sensitive skin, and sunscreens.'],
      ['the-ordinary', 'The Ordinary', 1, 'سيرومات بمكونات واضحة وتركيبات بسيطة.', 'Serums with clearly named ingredients and simple formulas.'],
      ['bioderma', 'Bioderma', 1, 'منتجات للبشرة الحساسة والدهنية والجافة.', 'Lines for sensitive, oily and dry skin.'],
      ['vichy', 'Vichy', 1, 'عناية بالبشرة والشعر مع مياه معدنية.', 'Skin and hair care made with mineral water.'],
      ['eucerin', 'Eucerin', 1, 'واقيات شمس وعناية بالتصبغات.', 'Sun protection and pigmentation care.'],
      ['neutrogena', 'Neutrogena', 1, 'ترطيب خفيف للاستخدام اليومي.', 'Light, everyday hydration.'],
      ['garnier', 'Garnier', 1, 'أساسيات بأسعار مناسبة.', 'Easy-to-afford essentials.'],
      ['nivea', 'Nivea', 1, 'كلاسيكيات العناية بالجسم والشمس.', 'Body and sun care classics.'],
      ['cosrx', 'COSRX', 1, 'عناية كورية بخطوات بسيطة.', 'Korean skincare in simple steps.'],
      ['loreal', 'L’Oréal', 0, 'سيرومات للبشرة وزيوت للشعر.', 'Skin serums and hair oils.'],
      ['simple', 'Simple', 0, 'منتجات خفيفة لروتين بسيط.', 'Light products for an uncomplicated routine.'],
      ['vaseline', 'Vaseline', 0, 'ترطيب للجسم والشفاه.', 'Moisture for body and lips.'],
      ['dove', 'Dove', 0, 'استحمام بملمس كريمي.', 'Creamy everyday washes.'],
      ['head-shoulders', 'Head & Shoulders', 0, 'شامبو ضد القشرة.', 'Anti-dandruff shampoo.'],
      ['ghazy-select', 'Ghazy Select', 0, 'منتجات عامة ضمن اختيارات الصيدلية.', 'Generic items picked by the pharmacy.'],
    ] as const
  ).map(([id, name, f, a, e]) => ({ id, name, featured: !!f, intro: t(a, e), image: '' })),
  concerns: (
    [
      ['acne', 'حبوب', 'Acne'],
      ['blackheads', 'رؤوس سوداء', 'Blackheads'],
      ['whiteheads', 'رؤوس بيضاء', 'Whiteheads'],
      ['dark-spots', 'بقع داكنة', 'Dark spots'],
      ['acne-marks', 'آثار الحبوب', 'Acne marks'],
      ['uneven-tone', 'تفاوت لون البشرة', 'Uneven skin tone'],
      ['dryness', 'جفاف', 'Dryness'],
      ['dehydration', 'نقص الترطيب', 'Dehydration'],
      ['pores', 'مسام واسعة', 'Large pores'],
      ['fine-lines', 'خطوط دقيقة', 'Fine lines'],
      ['redness', 'احمرار', 'Redness'],
    ] as const
  ).map(([id, a, e], i) => ({ id, name: t(a, e), sort: i })),
  offers: [
    {
      id: 'daily-essentials',
      active: true,
      percent: 10,
      image: 'img/cat-cleansers.webp',
      title: t('أساسيات العناية اليومية', 'Daily Skincare Essentials'),
      text: t('غسول منعش ومرطب خفيف وسيروم ترطيب.', 'A fresh wash, a light moisturizer and a hydrating serum.'),
      products: ['simple-facial-wash', 'simple-light-moisturizer', 'loreal-revitalift-serum'],
    },
    {
      id: 'acne-collection',
      active: true,
      percent: 15,
      image: 'img/cat-acne.webp',
      title: t('مجموعة العناية بالحبوب', 'Acne Care Collection'),
      text: t('عناية تجميلية للبشرة الدهنية.', 'Cosmetic care for oily, breakout-prone skin.'),
      products: ['lrp-effaclar-gel', 'cosrx-low-ph-cleanser'],
    },
    {
      id: 'hydration-routine',
      active: true,
      percent: 20,
      image: 'img/bundle-hydration.webp',
      title: t('روتين الترطيب', 'Hydration Routine'),
      text: t('للبشرة التي تشعر بالشد.', 'For skin that feels tight by noon.'),
      products: ['vichy-mineral-89', 'bioderma-atoderm-cream', 'hydrating-eye-cream'],
    },
    {
      id: 'sun-picks',
      active: true,
      percent: 25,
      image: 'img/cat-sunscreens.webp',
      title: t('اختيارات الحماية من الشمس', 'Sun Protection Picks'),
      text: t('حماية يومية للوجه والشفاه.', 'Daily protection for face and lips.'),
      products: ['eucerin-sun-spf50', 'spf-lip-balm'],
    },
  ],
  bundles: [
    {
      id: 'basic-routine',
      active: true,
      price: 1450,
      image: 'img/bundle-basic.webp',
      title: t('روتين العناية الأساسي', 'Basic Skincare Routine'),
      text: t('تنظيف وترطيب وحماية في ثلاث خطوات.', 'Cleanse, moisturize and protect in three steps.'),
      products: ['cerave-foaming-cleanser', 'neutrogena-hydro-boost', 'nivea-sun-spf50'],
    },
    {
      id: 'oily-essentials',
      active: true,
      price: 1650,
      image: 'img/bundle-oily.webp',
      title: t('أساسيات البشرة الدهنية', 'Oily Skin Essentials'),
      text: t('توازن دون تجفيف.', 'Balance without stripping.'),
      products: ['bioderma-sebium-gel', 'ordinary-niacinamide', 'oil-free-moisturizer'],
    },
    {
      id: 'hydration-bundle',
      active: true,
      price: 1800,
      image: 'img/bundle-hydration.webp',
      title: t('مجموعة الترطيب', 'Hydration Bundle'),
      text: t('طبقات ترطيب للبشرة الجافة.', 'Layered moisture for dry skin.'),
      products: ['cerave-hydrating-cleanser', 'ordinary-hyaluronic-acid', 'cerave-moisturizing-cream'],
    },
    {
      id: 'sun-bundle',
      active: true,
      price: 1250,
      image: 'img/bundle-sun.webp',
      title: t('مجموعة الحماية من الشمس', 'Sun Protection Bundle'),
      text: t('واحد للمنزل وواحد للحقيبة.', 'One for home, one for your bag.'),
      products: ['lrp-anthelios-spf50', 'garnier-super-uv'],
    },
    {
      id: 'acne-essentials',
      active: true,
      price: 1950,
      image: 'img/bundle-acne.webp',
      title: t('أساسيات البشرة المعرضة للحبوب', 'Acne-Prone Skin Essentials'),
      text: t('منتج فعال واحد فقط، والباقي لطيف.', 'One active only; everything else is gentle.'),
      products: ['gentle-acne-cleanser', 'salicylic-acid-serum', 'oil-free-moisturizer', 'bioderma-photoderm-spf50'],
    },
  ],
  routines: (
    [
      [
        'morning',
        'روتين الصباح',
        'Morning Routine',
        'تنظيف خفيف ثم ترطيب وحماية.',
        'A light cleanse, then moisture and protection.',
        'art-routine',
        'صباحًا',
        'Morning',
        [
          ['c', 'simple-facial-wash,cerave-foaming-cleanser'],
          ['h', 'ordinary-hyaluronic-acid,vichy-mineral-89'],
          ['m', 'simple-light-moisturizer,neutrogena-hydro-boost'],
          ['s', 'lrp-anthelios-spf50,garnier-super-uv'],
        ],
      ],
      [
        'evening',
        'روتين المساء',
        'Evening Routine',
        'أزيلي اليوم عن بشرتك ثم دعيها ترتاح.',
        'Take the day off, then let skin rest.',
        'art-mistakes',
        'مساءً',
        'Evening',
        [
          ['r', 'garnier-micellar-water,bioderma-sensibio-h2o'],
          ['c', 'cerave-hydrating-cleanser,cerave-foaming-cleanser'],
          ['h', 'ordinary-hyaluronic-acid,cosrx-snail-essence'],
          ['m', 'cerave-moisturizing-cream,bioderma-atoderm-cream'],
        ],
      ],
      [
        'oily',
        'روتين البشرة الدهنية',
        'Oily Skin Routine',
        'خففي اللمعان دون تجفيف البشرة.',
        'Less shine, without stripping.',
        'art-oily',
        'صباحًا ومساءً',
        'Morning and evening',
        [
          ['c', 'bioderma-sebium-gel,cerave-foaming-cleanser'],
          ['n', 'ordinary-niacinamide'],
          ['m', 'oil-free-moisturizer,neutrogena-hydro-boost'],
          ['s', 'eucerin-sun-spf50,bioderma-photoderm-spf50'],
        ],
      ],
      [
        'dry',
        'روتين البشرة الجافة',
        'Dry Skin Routine',
        'طبقات ترطيب تحت كريم غني.',
        'Layers of water under a rich cream.',
        'bundle-hydration',
        'صباحًا ومساءً',
        'Morning and evening',
        [
          ['c', 'cerave-hydrating-cleanser'],
          ['h', 'ordinary-hyaluronic-acid,vichy-mineral-89'],
          ['m', 'cerave-moisturizing-cream,bioderma-atoderm-cream'],
          ['s', 'lrp-anthelios-spf50'],
        ],
      ],
      [
        'sensitive',
        'روتين البشرة الحساسة',
        'Sensitive Skin Routine',
        'خطوات أقل ومكونات أهدأ.',
        'Fewer steps, calmer ingredients.',
        'cat-moisturizers',
        'صباحًا ومساءً',
        'Morning and evening',
        [
          ['r', 'bioderma-sensibio-h2o'],
          ['c', 'cerave-hydrating-cleanser'],
          ['m', 'lrp-cicaplast-baume,cerave-moisturizing-cream'],
          ['s', 'lrp-anthelios-spf50'],
        ],
      ],
      [
        'acne-prone',
        'روتين البشرة المعرضة للحبوب',
        'Acne-Prone Skin Routine',
        'منتج فعال واحد، وصبر من 6 إلى 8 أسابيع.',
        'One active, and six to eight weeks of patience.',
        'cat-acne',
        'صباحًا ومساءً',
        'Morning and evening',
        [
          ['c', 'gentle-acne-cleanser,bioderma-sebium-gel'],
          ['n', 'ordinary-niacinamide'],
          ['m', 'oil-free-moisturizer'],
          ['s', 'eucerin-sun-spf50,bioderma-photoderm-spf50'],
        ],
      ],
      [
        'hydration',
        'روتين الترطيب',
        'Hydration Routine',
        'للبشرة العطشى مهما كان نوعها.',
        'For thirsty skin of any type.',
        'cat-serums',
        'صباحًا ومساءً',
        'Morning and evening',
        [
          ['c', 'simple-facial-wash,cerave-hydrating-cleanser'],
          ['h', 'vichy-mineral-89,ordinary-hyaluronic-acid'],
          ['m', 'neutrogena-hydro-boost,simple-light-moisturizer'],
          ['s', 'garnier-super-uv'],
        ],
      ],
      [
        'brightening',
        'روتين الإشراق',
        'Brightening Routine',
        'واقي الشمس هو نصف العمل هنا.',
        'Sunscreen does half the work here.',
        'cat-darkspots',
        'صباحًا',
        'Morning',
        [
          ['c', 'simple-facial-wash,cerave-foaming-cleanser'],
          ['v', 'vitamin-c-serum'],
          ['m', 'simple-light-moisturizer'],
          ['s', 'lrp-anthelios-spf50,bioderma-photoderm-spf50'],
        ],
      ],
    ] as const
  ).map(([id, a, e, ia, ie, img, wa, we, steps]) => {
    const S: Record<string, [T, T]> = {
      r: [
        t('أزيلي المكياج وواقي الشمس', 'Remove makeup and sunscreen'),
        t('مرري القطنة بلطف حتى تخرج نظيفة.', 'Sweep gently until the cotton comes away clean.'),
      ],
      c: [
        t('نظفي', 'Cleanse'),
        t('بماء فاتر لمدة 30 إلى 60 ثانية، ثم جففي بالتربيت.', 'Lukewarm water, 30–60 seconds, then pat dry.'),
      ],
      h: [
        t('رطبي بسيروم', 'Add a hydrating serum'),
        t('ضعيه والبشرة ما زالت رطبة قليلًا.', 'Apply while skin is still slightly damp.'),
      ],
      n: [
        t('ضعي منتجًا فعالًا واحدًا', 'Apply one active'),
        t('ابدئي بثلاث مرات أسبوعيًا ثم زيدي حسب تحمل بشرتك.', 'Start three times a week and build up as skin allows.'),
      ],
      v: [
        t('ضعي سيروم فيتامين C', 'Apply vitamin C'),
        t('مرة واحدة صباحًا. أوقفيه إذا شعرتِ بحرقان مستمر.', 'Once, in the morning. Stop if stinging continues.'),
      ],
      m: [
        t('رطبي', 'Moisturize'),
        t('كمية بحجم حبة اللؤلؤ للوجه والرقبة.', 'A pearl-sized amount for face and neck.'),
      ],
      s: [
        t('احمي (صباحًا)', 'Protect (morning)'),
        t('طول إصبعين للوجه والرقبة، وجددي كل ساعتين في الشمس.', 'Two finger-lengths for face and neck; reapply every two hours in the sun.'),
      ],
    };
    return {
      id,
      title: t(a, e),
      intro: t(ia, ie),
      image: `img/${img}.webp`,
      when: t(wa, we),
      steps: (steps as readonly (readonly [string, string])[]).map(([k, ps]) => ({
        title: S[k][0],
        text: S[k][1],
        products: ps.split(','),
      })),
      note:
        id === 'acne-prone'
          ? t(
              'إذا كانت الحبوب عميقة أو مؤلمة أو مستمرة أو تترك ندبات، راجعي طبيب الجلدية قبل تجربة منتجات جديدة.',
              'If breakouts are deep, painful, persistent or scarring, see a dermatologist before trying new products.'
            )
          : t(
              'جربي منتجًا جديدًا واحدًا كل أسبوعين لتعرفي ما يناسب بشرتك.',
              'Add one new product every two weeks so you can tell what suits you.'
            ),
    };
  }),
  articles: [
    {
      id: 'basic-routine',
      minutes: 4,
      date: '2026-12-12',
      image: 'img/art-routine.webp',
      products: ['cerave-foaming-cleanser', 'neutrogena-hydro-boost', 'lrp-anthelios-spf50'],
      title: t('كيف تبنين روتين عناية أساسيًا', 'How to Build a Basic Skincare Routine'),
      intro: t('ثلاث خطوات تكفي للبداية، والباقي اختياري.', 'Three steps are enough to start. Everything else is optional.'),
      body: t(
        '## ابدئي بثلاث خطوات\nغسول لطيف، ومرطب، وواقي شمس في الصباح. التزمي بها أربعة أسابيع قبل إضافة أي شيء.\n## رتبي من الأخف إلى الأثقل\nبعد الغسول يأتي السيروم، ثم المرطب، ثم واقي الشمس كآخر خطوة صباحية.\n## أضيفي منتجًا واحدًا في كل مرة\nانتظري أسبوعين بين كل منتج جديد. إذا ظهر تهيج ستعرفين السبب.\n## مساءً\nأزيلي واقي الشمس والمكياج أولًا، ثم اغسلي ورطبي.',
        '## Start with three steps\nA gentle cleanser, a moisturizer, and sunscreen in the morning. Keep to these for four weeks before adding anything.\n## Go from lightest to heaviest\nSerum follows cleanser, moisturizer follows serum, and sunscreen is the last step each morning.\n## Add one product at a time\nLeave two weeks between new products. If irritation shows up, you will know the cause.\n## In the evening\nTake off sunscreen and makeup first, then wash and moisturize.'
      ),
    },
    {
      id: 'what-is-niacinamide',
      minutes: 3,
      date: '2026-12-08',
      image: 'img/art-niacinamide.webp',
      products: ['ordinary-niacinamide', 'niacinamide-brightening-serum', 'niacinamide-moisturizer'],
      title: t('ما هو النياسيناميد؟', 'What Is Niacinamide?'),
      intro: t('أحد أشكال فيتامين B3، ويناسب أغلب أنواع البشرة.', 'A form of vitamin B3 that most skin types get on with.'),
      body: t(
        '## ماذا يفعل\nيحسن مظهر اللمعان والمسام وتفاوت اللون، ويدعم حاجز البشرة.\n## أي تركيز؟\nالتركيز بين 2% و5% يكفي كثيرات. التركيز الأعلى ليس أفضل دائمًا، وقد يسبب احمرارًا لدى البعض.\n## كيف تستخدمينه\nبعد الغسول وقبل المرطب، مرة أو مرتين يوميًا. لا داعي لاستخدام سيروم ومرطب يحتويان عليه معًا.\n## متى تسألين الصيدلي\nإذا كنتِ تستخدمين علاجًا موصوفًا للبشرة أو ظهر احمرار مستمر.',
        '## What it does\nIt improves the look of shine, pores and uneven tone, and supports the skin barrier.\n## Which strength?\nFor many people 2–5% is enough. Stronger is not always better, and can cause flushing in some.\n## How to use it\nAfter cleansing and before moisturizer, once or twice a day. You don’t need it in both your serum and your moisturizer.\n## When to ask a pharmacist\nIf you use a prescribed skin treatment, or redness doesn’t settle.'
      ),
    },
    {
      id: 'choose-sunscreen',
      minutes: 4,
      date: '2026-12-03',
      image: 'img/art-sunscreen.webp',
      products: ['lrp-anthelios-spf50', 'bioderma-photoderm-spf50', 'eucerin-sun-spf50'],
      title: t('كيف تختارين واقي الشمس المناسب', 'How to Choose the Right Sunscreen'),
      intro: t('أفضل واقٍ هو الذي تستخدمينه كل يوم وبكمية كافية.', 'The best one is the one you will wear daily, in the right amount.'),
      body: t(
        '## اقرئي الملصق\nابحثي عن SPF 30 على الأقل، وعن حماية واسعة الطيف من UVA وUVB.\n## اختاري القوام حسب بشرتك\nالدهنية: جل أو سائل بملمس جاف. الجافة: كريم. الحساسة: تركيبة بلا عطر.\n## الكمية أهم من الرقم\nطول إصبعين للوجه والرقبة. الكمية القليلة تخفض الحماية الفعلية كثيرًا.\n## جددي\nكل ساعتين في الشمس، وبعد السباحة أو التعرق.',
        '## Read the label\nLook for SPF 30 or higher and broad-spectrum protection against UVA and UVB.\n## Match the texture to your skin\nOily: a dry-touch gel or fluid. Dry: a cream. Sensitive: a fragrance-free formula.\n## Amount beats number\nTwo finger-lengths for face and neck. Too little cuts the real protection sharply.\n## Reapply\nEvery two hours in the sun, and after swimming or sweating.'
      ),
    },
    {
      id: 'common-mistakes',
      minutes: 3,
      date: '2026-11-27',
      image: 'img/art-mistakes.webp',
      products: ['cerave-hydrating-cleanser', 'lrp-cicaplast-baume'],
      title: t('أخطاء شائعة في العناية بالبشرة', 'Common Skincare Mistakes'),
      intro: t('أغلب مشاكل الروتين سببها الزيادة لا النقص.', 'Most routine trouble comes from doing too much, not too little.'),
      body: t(
        '## منتجات فعالة كثيرة معًا\nالجمع بين المقشرات والريتينويد وفيتامين C من البداية يزيد احتمال التهيج.\n## الفرك القوي\nلا يفتح المسام ولا يزيل الحبوب، لكنه يضعف حاجز البشرة.\n## ترك المرطب للبشرة الدهنية\nالبشرة الدهنية تحتاج ترطيبًا أيضًا. اختاري قوامًا خفيفًا.\n## الحكم بسرعة\nأعطي المنتج من 4 إلى 8 أسابيع قبل أن تقرري، إلا إذا ظهر تهيج.',
        '## Too many actives at once\nStarting exfoliants, retinoids and vitamin C together makes irritation more likely.\n## Scrubbing hard\nIt doesn’t open pores or clear breakouts, but it does weaken the skin barrier.\n## Skipping moisturizer on oily skin\nOily skin needs moisture too. Pick a light texture.\n## Judging too soon\nGive a product four to eight weeks, unless it irritates.'
      ),
    },
    {
      id: 'oily-acne-prone',
      minutes: 5,
      date: '2026-11-20',
      image: 'img/art-oily.webp',
      products: ['gentle-acne-cleanser', 'ordinary-niacinamide', 'oil-free-moisturizer'],
      title: t('فهم البشرة الدهنية والمعرضة للحبوب', 'Understanding Oily and Acne-Prone Skin'),
      intro: t('اللمعان ليس عيبًا، والتجفيف ليس حلًا.', 'Shine isn’t a flaw, and drying skin out isn’t the fix.'),
      body: t(
        '## لماذا تلمع البشرة؟\nالهرمونات والوراثة والطقس الحار تزيد إفراز الدهون. الغسل المتكرر لا يوقفه.\n## روتين متوازن\nغسول لطيف مرتين يوميًا، ومنتج فعال واحد، ومرطب خفيف، وواقي شمس.\n## امنحيها وقتًا\nتحتاج العناية التجميلية من 6 إلى 8 أسابيع حتى يظهر الفرق.\n## متى تزورين طبيب الجلدية\nإذا كانت الحبوب عميقة أو مؤلمة أو مستمرة أو تترك ندبات. التقييم المبكر يقلل الآثار.',
        '## Why skin shines\nHormones, genetics and hot weather all raise oil production. Washing more often won’t stop it.\n## A balanced routine\nA gentle wash twice a day, one active, a light moisturizer and sunscreen.\n## Give it time\nCosmetic care needs six to eight weeks to show a difference.\n## When to see a dermatologist\nIf breakouts are deep, painful, persistent or scarring. Early assessment means fewer marks.'
      ),
    },
  ],
  banners: [
    {
      id: 'hero',
      kind: 'hero',
      sort: 0,
      active: true,
      image: '',
      text: t('لأن بشرتك تستحق الأفضل.', 'Your Skin Deserves Better.'),
      sub: t(
        'اكتشفي منتجات عناية موثوقة وأساسيات جمال مختارة لتدعم روتينك اليومي.',
        'Discover trusted skincare, beauty essentials, and products selected to support your daily routine.'
      ),
    },
    {
      id: 'a1',
      kind: 'announcement',
      sort: 1,
      active: true,
      image: '',
      text: t('توصيل مجاني على الطلبات المختارة', 'Free delivery on selected orders'),
      sub: t('', ''),
    },
    {
      id: 'a2',
      kind: 'announcement',
      sort: 2,
      active: true,
      image: '',
      text: t('اكتشفي أحدث منتجات العناية بالبشرة', 'Discover our latest skincare arrivals'),
      sub: t('', ''),
    },
    {
      id: 'a3',
      kind: 'announcement',
      sort: 3,
      active: true,
      image: '',
      text: t('عروض جمال حصرية', 'Exclusive beauty offers'),
      sub: t('', ''),
    },
  ],
  codes: [],
  settings: [
    {
      // Blank contact fields stay hidden on the site until they are filled in Store details.
      id: 'main',
      name: t('صيدلية غازي', 'Ghazy Pharmacy'),
      address: t('', ''),
      phone: '',
      whatsapp: '',
      email: '',
      hours: t('', ''),
      areas: [], // no fixed fees: the pharmacy agrees delivery with each customer
      free_over: 0,
      facebook: '',
      instagram: '',
      tiktok: '',
      maps: '',
      site_url: '',
      online_checkout: false,
      demo: false,
      allow_reviews: true,
      ready: [],
    },
  ],
  orders: [],
  messages: [],
  prescriptions: [],
  reviews: [],
};