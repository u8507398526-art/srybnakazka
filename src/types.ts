import type { Timestamp } from 'firebase/firestore';

export type Lang = 'uk' | 'ru';

export type OrderStatus =
  | 'new'
  | 'confirmed'
  | 'paid'
  | 'in_progress'
  | 'done'
  | 'cancelled';

export interface SiteSettings {
  baseScenarioPrice: number;
  extraHeroPrice: number;
  baseScenarioPricePln: number;
  extraHeroPricePln: number;
  maxHeroes: number;
  currency: string;
  contactEmail: string;
  telegramHandle: string;
  telegramUrl: string;
  paymentLink: string;
  paymentLinkPl: string;
  privatCardUa: string;
  blikPhonePl: string;
  bankAccountPl: string;
  paymentNoteUa: string;
  paymentNotePl: string;
  formspreeEndpoint: string;
  promoCode: string;
  promoDiscountPercent: number;
  musicUrl: string;
  catalogSeeded: boolean;
  updatedAt?: Timestamp;
}

export interface ScenarioItem {
  id: string;
  titleUk: string;
  titleRu: string;
  descUk: string;
  descRu: string;
  durationUk: string;
  durationRu: string;
  priceOverride: number; // 0 = inherit SiteSettings.baseScenarioPrice
  iconKey: string;
  imageUrl: string;
  videoPreviewUrl: string;
  active: boolean;
  sortOrder: number;
  updatedAt?: Timestamp;
}

export interface HeroItem {
  id: string;
  nameUk: string;
  nameRu: string;
  descUk: string;
  descRu: string;
  svgKey: string;
  imageUrl: string;
  active: boolean;
  sortOrder: number;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  language: Lang;
  scenarioId: string;
  scenarioTitle: string;
  heroesNames: string[];
  basePrice: number;
  extraCost: number;
  discountAmount: number;
  promoCodeUsed: string;
  totalPrice: number;
  currency: string;
  childName: string;
  childVocative: string;
  childAge: number;
  goodDeed: string;
  dreamGift: string;
  wishes: string;
  hasPhoto: boolean;
  photoFileName: string;
  customerEmail: string;
  customerContact: string;
  parentConsent: boolean;
  adminNotes: string;
  deliveryVideoUrl: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderPhotoRecord {
  id?: string;
  dataUrl: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  createdAt?: Timestamp;
}
