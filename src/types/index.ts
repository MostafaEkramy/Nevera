// ─── User & Roles ────────────────────────────────────────────────────────────

export type UserRole = 'customer' | 'pharmacist' | 'doctor' | 'admin';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  doctorId?: string;
  phone: string;
  photoURL: string;
  createdAt: string;
  updatedAt: string;
  disabled: boolean;
}

// ─── Customer ────────────────────────────────────────────────────────────────

export interface CustomerProfile {
  userId: string;
  skinType: string;
  skinConcerns: string[];
  allergies: string[];
}

// ─── Pharmacist ──────────────────────────────────────────────────────────────

export type PharmacistStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface PharmacistProfile {
  userId: string;
  verificationMethod?: 'contact';
  universityName?: string;
  licenseNumber?: string;
  specialization: string;
  yearsOfExperience: number;
  status: PharmacistStatus;
  availability?: PharmacistAvailability;
  bio: string;
  approvedAt: string;
  rejectedReason: string;
}

export type PharmacistVerificationKind = 'nationalId' | 'syndicateCard' | 'practiceLicense';

export interface VerificationFileDescriptor {
  contentType: string;
  encoding: 'base64' | 'gzip-base64';
  originalBytes: number;
  partCount: number;
}

export type PharmacistVerificationDocuments = { address?: string } & (
  | ({ formatVersion: 2 } & Record<PharmacistVerificationKind, VerificationFileDescriptor>)
  | ({ formatVersion?: never } & Record<PharmacistVerificationKind, { path: string; contentType: string }>)
);

export type PharmacistAvailability = 'offline' | 'available' | 'busy';

// ─── Product & Catalog ───────────────────────────────────────────────────────

export interface Product {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  price: number;
  originalPrice: number;
  images: string[];
  thumbnail?: string;
  categoryId: string;
  brandId: string;
  stock: number;
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Brand {
  id: string;
  name: string;
  nameAr: string;
  logo: string;
  active: boolean;
}

export interface Category {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  icon: string;
  parentId: string | null;
  order: number;
  active: boolean;
}

// ─── Cart ────────────────────────────────────────────────────────────────────

export interface CartItem {
  product: Product;
  quantity: number;
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  productId: string;
  productName: string;
  productNameAr: string;
  productImage: string;
  price: number;
  quantity: number;
}

export interface DeliveryInfo {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
}

export interface Order {
  id: string;
  userId: string;
  items: OrderItem[];
  status: OrderStatus;
  customerInfo: DeliveryInfo;
  subtotal: number;
  total: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

// ─── Consultations ───────────────────────────────────────────────────────────

export type ConsultationStatus =
  | 'waiting'
  | 'ringing'
  | 'accepted'
  | 'inCall'
  | 'rejected'
  | 'missed'
  | 'ended'
  | 'cancelled';

export interface CustomerSkinSummary {
  skinType: string;
  skinConcerns: string[];
  allergies: string[];
}

export interface ConsultationIntake {
  name: string;
  age: number;
  problem: string;
}

export interface PharmacistConsultationReport {
  problem: string;
  treatment: string;
  updatedAt: string;
}

export interface Doctor {
  id: string;
  hasAccount?: boolean;
  name: string;
  specialty: string;
  clinicAddress: string;
  phone: string;
  active: boolean;
}

export interface Prescription {
  id: string;
  doctorId: string;
  authorUid: string;
  doctorName: string;
  kind: 'referral' | 'external';
  appointmentId: string;
  customerId: string;
  patientName: string;
  phone: string;
  medicines: string;
  notes: string;
  status: 'pending' | 'dispensed';
  createdAt: string;
}

export interface DoctorAppointment {
  id: string;
  consultationId: string;
  customerId: string;
  customerName: string;
  pharmacistId: string;
  pharmacistName: string;
  doctorId: string;
  doctorName: string;
  reason: string;
  appointmentAt: string;
  status: 'requested' | 'confirmed' | 'cancelled';
  createdAt: string;
}

export interface Consultation {
  id: string;
  customerId: string;
  queueVersion?: number;
  customerName: string;
  customerSkinSummary?: CustomerSkinSummary;
  customerIntake?: ConsultationIntake;
  /** Derived from the private intake. Never include in public queue writes. */
  reportConsent?: boolean;
  pharmacistReport?: PharmacistConsultationReport;
  patientRating?: number;
  doctorAppointmentId?: string;
  pharmacistId: string;
  pharmacistName: string;
  status: ConsultationStatus;
  startedAt: string;
  endedAt: string;
  duration: number;
  notes: string;
  recommendations: string[];
  rejectedBy?: string[];
}

// ─── WebRTC Signaling ────────────────────────────────────────────────────────

export interface CallSignaling {
  id: string;
  consultationId: string;
  offer: RTCSessionDescriptionInit | null;
  answer: RTCSessionDescriptionInit | null;
  status: string;
}

// ─── Skincare Routines ───────────────────────────────────────────────────────

export interface RoutineProduct {
  productId: string;
  productName: string;
  productNameAr: string;
  productImage: string;
  instructions: string;
  instructionsAr: string;
  frequency: string;
}

export interface SkincareRoutine {
  id: string;
  customerId: string;
  pharmacistId: string;
  consultationId: string;
  name: string;
  nameAr: string;
  morningProducts: RoutineProduct[];
  eveningProducts: RoutineProduct[];
  notes: string;
  createdAt: string;
}

// ─── Contact & Notifications ─────────────────────────────────────────────────

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
  link: string;
}
