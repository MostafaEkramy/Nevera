import type { OrderStatus, ConsultationStatus, PharmacistStatus } from '@/types';

export const APP_NAME = 'NEVERA';

export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export const CONSULTATION_STATUSES: ConsultationStatus[] = [
  'waiting',
  'ringing',
  'accepted',
  'inCall',
  'rejected',
  'missed',
  'ended',
];

export const PHARMACIST_STATUSES: PharmacistStatus[] = [
  'pending',
  'approved',
  'rejected',
  'suspended',
];

export const SKIN_TYPES = [
  { value: 'normal', labelKey: 'profile.skinTypes.normal' },
  { value: 'dry', labelKey: 'profile.skinTypes.dry' },
  { value: 'oily', labelKey: 'profile.skinTypes.oily' },
  { value: 'combination', labelKey: 'profile.skinTypes.combination' },
  { value: 'sensitive', labelKey: 'profile.skinTypes.sensitive' },
];

export const SKIN_CONCERNS = [
  'Acne & Blemishes',
  'Hyperpigmentation & Dark Spots',
  'Fine Lines & Wrinkles',
  'Dryness & Dehydration',
  'Redness & Sensitivity',
  'Large Pores & Excess Sebum',
  'Uneven Texture',
  'Dark Under-Eye Circles',
];

export const STUN_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
  ],
};

export const DEFAULT_PAGE_SIZE = 12;

// Contact and support details
export const CONTACT_CONFIG = {
  addressEn: 'Egypt',
  addressAr: 'مصر',
  phone: '+20 10 2343 5715',
  email: 'mostafaekramymohamed@gmail.com',
  workingHoursEn: 'Sunday - Thursday: 9:00 AM - 6:00 PM',
  workingHoursAr: 'الأحد - الخميس: 9:00 صباحاً - 6:00 مساءً',
  socialLinks: {
    instagram: 'https://www.instagram.com/nevera.cosmo',
    facebook: 'https://www.facebook.com/share/1FTtYLidcs/',
    tiktok: 'https://www.tiktok.com/@nevera_cosmo',
    whatsapp: 'https://wa.me/201023435715',
  },
};
