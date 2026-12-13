# NEVERA — Luxury Cosmetics & Pharmacist Consultation Platform

![NEVERA](src/assets/logo.jpg)

**NEVERA** is a production-grade multi-role luxury cosmetics e-commerce and live certified pharmacist consultation web application. It combines a dermatologist-curated skincare store with real-time peer-to-peer audio consultations and an interactive 3D pharmacist avatar.

---

## 🏛️ Brand & Identity

- **Brand Name**: NEVERA
- **Aesthetic**: Ancient Egyptian Queen (Nefertiti-inspired elegance, high-end luxury, clinical dermatological trust).
- **Official Palette**:
  - Deep Burgundy: `#4A002D`
  - Primary Burgundy: `#760049`
  - Classic Wine: `#8B1E5A`
  - Muted Burgundy: `#A64D79`
  - Dusty Burgundy Rose: `#C58AA5`
  - Soft Blush: `#E8C9D8`
  - Cream: `#FFF9F0`
  - Pure White: `#FFFFFF`
- **Typography**: Playfair Display (Luxury Serif Headings) + Inter & Cairo (Body & Arabic typography).
- **Bilingual**: Full English and Arabic (RTL) localization with zero layout distortion.

---

## 🌐 Website Architecture — Exactly Four Primary Navigation Sections

As specified by the NEVERA architecture, the public navigation bar contains exactly four primary sections:

1. **HOME (`/`)**: Hero branding, Egyptian queen emblem, featured luxury products, popular brands, Why Choose NEVERA, consultation introduction, How It Works, skincare educational content, testimonials, and footer.
2. **STORE (`/store`)**: Filterable product catalog (categories, brands, price range, search, sorting), detailed product views (`/store/:id`), related items, dynamic inventory stock checks, and cart drawer.
3. **CONSULTATION (`/consultation`)**: Live human pharmacist consultation interface with smart automatic queue matching, peer-to-peer WebRTC audio calling, and an interactive 3D pharmacist avatar that animates and syncs mouth movements with live audio.
4. **CONTACT (`/contact`)**: Contact form, boutique location details, customer service hotline, direct WhatsApp link, and social media channels.

*Protected internal dashboards (Customer Account, Pharmacist Clinic, Admin Control Center) exist as authenticated protected routes and do not clutter the primary main navigation.*

---

## 🔒 Multi-Role System & Portals

### 1. Customer (`/profile`, `/orders`, `/orders/:id`, `/checkout`, `/cart`)
- Skin profile setup (skin type, dermatological concerns, allergies).
- Personalized skincare routines assigned directly by certified pharmacists.
- Order placement with full delivery information (Full Name, Phone, Address, City, Notes).
- Real-time order tracking: `Pending` ➔ `Confirmed` ➔ `Processing` ➔ `Shipped` ➔ `Delivered`.
- Direct audio consultations with human pharmacists.

### 2. Pharmacist Portal (`/pharmacist`)
- **Approval flow**: Pharmacists submit their details, national ID, syndicate card and practice license. Administrators review the documents before approving applications. New files are compressed when this saves space and stored as private Base64 parts in Firestore on Spark.
- **Availability Toggle**: Real-time status toggle (`Available`, `Busy`, `Offline`).
- **Consultation Room (`/pharmacist/room`)**: Live incoming call notifications, patient dossier, clinical notes editor, and product recommendations.
- **Skincare Routine Builder (`/pharmacist/routines`)**: Design personalized morning and evening routines with dosage and instructions for patients.
- **Consultation History (`/pharmacist/history`)**: Review past calls and session durations.

### 3. Administrator Control Center (`/admin`)
- **Dashboard Overview**: Key metrics (total customers, active pharmacists, pending applications, inventory value, pending orders).
- **Pharmacist Verifications (`/admin/pharmacists`)**: Review medical credentials and approve, reject, or suspend pharmacists.
- **Catalog Management (`/admin/products`, `/admin/categories`, `/admin/brands`)**: Full CRUD operations for cosmetics, categories, and luxury brands with dynamic Firestore persistence.
- **Inventory & Stock Management (`/admin/inventory`)**: Track stock quantities, low-stock warnings, and restock batches.
- **Order Fulfillment (`/admin/orders`)**: Manage physical orders through operational fulfillment phases without online payment gateways (order-management-only model).
- **User Management (`/admin/users`)**: Search, filter, and manage user accounts and toggle access status.

---

## 📞 Real-Time Audio Calling & 3D Avatar (WebRTC)

- **Peer-to-Peer WebRTC**: Low-latency browser-native audio communication using Google public STUN servers (`stun:stun.l.google.com:19302`).
- **Firestore Signaling**: Real-time exchange of SDP Offers, Answers, and ICE candidates in the `callSignaling` collection.
- **Fair Queue Smart Allocation**: Automatic matchmaking allocates waiting customers to the next approved, available pharmacist without manual customer selection.
- **3D Pharmacist Avatar**: Built with Three.js and `@react-three/fiber`, featuring:
  - The pharmacist selects a male or female GLB portrait in the consultation room. The choice is remembered on this device and shared with the patient over the call.
  - The Web Audio API measures the pharmacist's voice level and drives the model's mouth shape on both sides of the call.
  - Elegant fallback avatar in case WebGL is unavailable.

---

## 📦 Fulfillment Workflow (No Online Payments)

In accordance with NEVERA's specification, this version implements an **Order Management System Only** with zero credit card or payment gateway processing:

1. **Order Receipt**: Customer validates delivery address and phone number at checkout.
2. **Order Verification**: Firestore validates inventory and reserves items atomically.
3. **Operational Fulfillment**:
   - Order received in `Pending` status.
   - Admin verifies and sets status to `Confirmed`.
   - Warehouse prepares batch in `Processing`.
   - Logistics courier dispatched in `Shipped`.
   - Delivered to customer in `Delivered`.

---

## 🛠️ Tech Stack

- **Framework**: React 19 + TypeScript (strict types, zero lint warnings)
- **Build Tool**: Vite 8 with `@tailwindcss/vite`
- **Styling**: Tailwind CSS v4 with custom NEVERA theme tokens and design system variables
- **Backend / Database**: Firebase Authentication, Firestore and Realtime Database. The administrator can also retrieve historical documents from a previously configured Cloud Storage bucket.
- **3D Graphics**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **Audio / WebRTC**: Native WebRTC `RTCPeerConnection` + Web Audio API `AudioContext`
- **Internationalization**: `i18next` + `react-i18next` (English + Arabic)
- **Icons**: Lucide React + Custom SVG Luxury Icons

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18 or higher recommended)
- npm or pnpm

### 2. Installation
```bash
# Clone the repository
git clone <repo-url>
cd cosmatic

# Install dependencies
npm install
```

### 3. Firebase Configuration
Verify that `.env` contains your Firebase credentials:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
# Optional for historical documents saved in Cloud Storage
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
```

### 4. Deploying Security Rules
For manual setup on Spark, see the [Firestore rules and index instructions](audit/FIREBASE_RULES_INSTALL.md). For a CLI release of those same files:
```bash
firebase deploy --only firestore:rules,firestore:indexes
```

### 5. Running the Application
```bash
# Start local development server
npm run dev

# Run TypeScript type check
npx tsc --noEmit

# Build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 🛡️ Production Roadmap & Backend Considerations

For commercial high-volume production deployment, the following enhancements should be introduced:
1. **Cloud Functions for Atomic Matchmaking**: Move client-controlled queue assignment to a server-side Cloud Function or Cloud Run microservice with Firestore transactions to prevent race conditions during high concurrent call volumes.
2. **TURN Server Relay**: Integrate dedicated TURN servers (e.g. Twilio Network Traversal or Xirsys) for users behind restrictive symmetric NATs or corporate firewalls.
3. **SMS Notification Webhook**: Integrate Twilio or Firebase Cloud Messaging (FCM) to notify pharmacists on their mobile devices when a customer enters the queue.

---

## 📄 License

Proprietary © NEVERA Haute Cosmetics. All rights reserved.
