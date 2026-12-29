/* ---------- Core Primitives & Domain Unions ---------- */

export type Lang = 'ar' | 'en';
export type T = { ar: string; en: string };
export type Status = 'available' | 'request' | 'unavailable';
export type Skin = 'oily' | 'dry' | 'combination' | 'normal' | 'sensitive';
export type Step = 'cleanser' | 'treatment' | 'moisturizer' | 'sunscreen' | 'extra' | 'none';

/* ---------- Catalog & Merchandising Entities ---------- */

export interface Product {
  id: string;
  name: T;
  brand: string;
  category: string;
  also: string[];
  price: number;
  /** Percent off, 0–90. An active offer can also discount a product; the larger wins. */
  discount: number;
  stock: number;
  status: Status;
  short: T;
  description: T;
  /** One item per line. */
  benefits: T;
  howto: T;
  warnings: T;
  size: string;
  ingredients: string[];
  skins: Skin[];
  concerns: string[];
  /** Where the item sits in a routine. `none` keeps it out of the skin finder. */
  step: Step;
  /** Strong active families. The finder never puts two products with actives in one routine. */
  actives: string[];
  /** Pharmacist marked it as suitable to suggest for very sensitive skin. */
  gentle: boolean;
  /** Ask a pharmacist first during pregnancy, breastfeeding or treatment. */
  ask_first: boolean;
  /** Medicine-like: needs pharmacist review, never suggested automatically. */
  review: boolean;
  is_new: boolean;
  best: number;
  created: string;
  rating: number;
  images: string[];
}

export interface Category {
  id: string;
  name: T;
  grp: 'skin' | 'hair' | 'body' | 'beauty';
  image: string;
  intro: T;
  sort: number;
}

export interface Brand {
  id: string;
  name: string;
  intro: T;
  featured: boolean;
  image: string;
}

export interface Ingredient {
  id: string;
  name: T;
  does: T;
}

export interface Concern {
  id: string;
  name: T;
  sort: number;
}

export interface Offer {
  id: string;
  title: T;
  text: T;
  percent: number;
  products: string[];
  image: string;
  active: boolean;
}

export interface Bundle {
  id: string;
  title: T;
  text: T;
  price: number;
  products: string[];
  image: string;
  active: boolean;
}

export interface RoutineStep {
  title: T;
  text: T;
  products: string[];
}

export interface Routine {
  id: string;
  title: T;
  intro: T;
  image: string;
  when: T;
  steps: RoutineStep[];
  note: T;
}

export interface Article {
  id: string;
  title: T;
  intro: T;
  body: T;
  image: string;
  minutes: number;
  date: string;
  products: string[];
}

export interface Banner {
  id: string;
  kind: 'announcement' | 'hero';
  text: T;
  sub: T;
  image: string;
  active: boolean;
  sort: number;
}

export interface Code {
  id: string;
  percent: number;
  active: boolean;
}

export interface Area {
  name: T;
  fee: number;
}

export interface Settings {
  id: 'main';
  name: T;
  address: T;
  phone: string;
  whatsapp: string;
  email: string;
  hours: T;
  areas: Area[];
  free_over: number;
  facebook: string;
  instagram: string;
  tiktok: string;
  maps: string;
  site_url: string;
  online_checkout: boolean;
  demo: boolean;
  /** Shows the review form on the homepage. */
  allow_reviews?: boolean;
  /** Catalogue sections already copied to Firestore. */
  ready?: string[];
}

/* ---------- Orders, Pharmacy Requests & Reviews ---------- */

export type OrderStatus = 'new' | 'review' | 'confirmed' | 'preparing' | 'completed' | 'cancelled';

export interface OrderLine {
  kind: 'p' | 'b';
  id: string;
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  name: string;
  phone: string;
  address: string;
  area: string;
  notes: string;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  code: string;
  delivery: number;
  total: number;
  status: OrderStatus;
  created: string;
  sample?: boolean;
  customer?: string | null;
}

export interface Message {
  id: string;
  topic: string;
  name: string;
  phone: string;
  text: string;
  product: string;
  created: string;
  done: boolean;
  sample?: boolean;
}

export interface Prescription {
  id: string;
  name: string;
  phone: string;
  notes: string;
  created: string;
  done: boolean;
  sample?: boolean;
}

export interface Review {
  id: string;
  product: string;
  name: string;
  stars: number;
  text: string;
  created: string;
  approved: boolean;
}

/* ---------- Database & Client State Models ---------- */

export interface DB {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  ingredients: Ingredient[];
  concerns: Concern[];
  offers: Offer[];
  bundles: Bundle[];
  routines: Routine[];
  articles: Article[];
  banners: Banner[];
  codes: Code[];
  settings: Settings[];
  orders: Order[];
  messages: Message[];
  prescriptions: Prescription[];
  reviews: Review[];
}

export type Coll = keyof DB;

export interface CartLine {
  kind: 'p' | 'b';
  id: string;
  qty: number;
}

export interface Address {
  id: string;
  label: string;
  area: string;
  text: string;
}

export interface SavedRoutine {
  id: string;
  name: string;
  products: string[];
  created: string;
}

export interface Account {
  id: string;
  name: string;
  email: string;
  phone: string;
  addresses: Address[];
  admin: boolean;
  token?: string;
  refresh?: string;
  expires?: number;
}

export interface FinderAnswers {
  skin: string;
  concerns: string[];
  sens: string;
  budget: string;
  using: string[];
  usingText: string;
  pre: string[];
}