import type { Lang, Order } from '../types';
import { money } from './catalog';

type Tr = (ar: string, en: string) => string;

/* ---------- Product & Restock Templates ---------- */

export const reserveText = (t: Tr, name: string, qty: number, link: string) =>
  t(
    `مرحبًا، أرغب في حجز هذا المنتج:\n${name}\nالكمية: ${qty}\n${link}`,
    `Hello, I’d like to reserve this product:\n${name}\nQuantity: ${qty}\n${link}`
  );

export const askText = (t: Tr, name: string, link: string) =>
  t(
    `مرحبًا، لدي سؤال عن هذا المنتج:\n${name}\n${link}\n\nسؤالي: `,
    `Hello, I have a question about this product:\n${name}\n${link}\n\nMy question: `
  );

export const restockText = (t: Tr, name: string, link: string) =>
  t(
    `مرحبًا، متى يتوفر هذا المنتج؟\n${name}\n${link}`,
    `Hello, when will this be available?\n${name}\n${link}`
  );

/* ---------- Prescription & Order Templates ---------- */

export const rxText = (t: Tr, name: string, phone: string, notes: string) =>
  t(
    `مرحبًا، أرغب في إرسال روشتة لمعرفة توفر الأدوية.\nاسم المريض: ${name}\nالهاتف: ${phone}${
      notes ? `\nملاحظات: ${notes}` : ''
    }\n\nسأرفق صورة الروشتة في هذه المحادثة.`,
    `Hello, I’d like to send a prescription to check medicine availability.\nPatient name: ${name}\nPhone: ${phone}${
      notes ? `\nNotes: ${notes}` : ''
    }\n\nI’ll attach the prescription image in this chat.`
  );

export function orderText(
  t: Tr,
  l: Lang,
  o: Order,
  nameOf: (kind: string, id: string, fallback: string) => string,
  area: string,
  feeKnown = true
) {
  const rows = o.lines
    .map((x) => `- ${nameOf(x.kind, x.id, x.name)} × ${x.qty} = ${money(x.price * x.qty, l)}`)
    .join('\n');

  return [
    t(`طلب جديد رقم ${o.id}`, `New order request ${o.id}`),
    '',
    t(`الاسم: ${o.name}`, `Name: ${o.name}`),
    t(`الهاتف: ${o.phone}`, `Phone: ${o.phone}`),
    '',
    rows,
    '',
    t(`المجموع الفرعي: ${money(o.subtotal, l)}`, `Subtotal: ${money(o.subtotal, l)}`),
    ...(o.discount
      ? [t(`الخصم (${o.code}): -${money(o.discount, l)}`, `Discount (${o.code}): -${money(o.discount, l)}`)]
      : []),
    t(
      `التوصيل: ${o.delivery ? money(o.delivery, l) : feeKnown ? 'مجاني' : 'تحدده الصيدلية'}`,
      `Delivery: ${o.delivery ? money(o.delivery, l) : feeKnown ? 'Free' : 'set by the pharmacy'}`
    ),
    t(
      `${feeKnown ? 'الإجمالي' : 'الإجمالي بدون التوصيل'}: ${money(o.total, l)}`,
      `${feeKnown ? 'Total' : 'Total before delivery'}: ${money(o.total, l)}`
    ),
    '',
    t(`العنوان: ${area}، ${o.address}`, `Address: ${area}, ${o.address}`),
    ...(o.notes ? [t(`ملاحظات: ${o.notes}`, `Notes: ${o.notes}`)] : []),
    '',
    t('أنتظر تأكيد الصيدلية.', 'I’ll wait for the pharmacy to confirm.'),
  ].join('\n');
}