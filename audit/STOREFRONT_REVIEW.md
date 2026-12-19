# NEVERA storefront review

The original measurements below were taken against review base `7d04a34`. The production change applies the storefront commit separately to `acd3c79`, preserving the existing consultation flow, pharmacist routines and deployed Firestore rules. The release adds a separate bilingual title and description for the existing routines page. This review covers the two UI requests on top of the pharmacist ratings branch. It does not include a production deployment, a database migration, or changes to authentication, Firebase configuration, rules or the consultation call flow. All browser tests used a local server and isolated profiles. No order was sent, real account created, verification document collected, or call started.

## Decisions that affect users

* No approved retention period was found. Pharmacist onboarding now requests permission to make contact. The button opens a generic message to the existing NEVERA WhatsApp number. The applicant has to send it there. This does not register a pharmacist account, create a pending application in Firestore or notify the admin panel. Staff must handle follow-up. Customer registration still uses the existing service. The previous service and rules require all three documents and have not been relaxed. Earlier uploads have not been deleted. The policy and terms reflect the implemented behavior and need business review before publication.
* The request to migrate product images conflicts with keeping the product records and images unchanged. [Firebase requires the Blaze plan for Cloud Storage](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024). The project is on Spark. No billing, bucket or stored data was changed. Existing base64 images are still downloaded when the catalogue is first read. Existing image URL values are supported. Dimensions, asynchronous decoding and local filtering reduce layout and repeat-read costs. The offline tool can prepare copies for a future authorized migration. It is outside the public site.
* The router supplies titles, descriptions, hreflang links and indexing directives in the browser. Direct language links use `?lang=ar` and `?lang=en`. The static HTML supplies a default social image and card. A crawler that does not run JavaScript may see the shared default metadata. The SPA still serves the HTML shell for unmatched URLs. Server-side HTTP 404s and search-engine indexing were not verified.
* The image lazy-loading console message describes deferred loading. [Three.js deprecated Clock in r183](https://threejs.org/docs/pages/Clock.html). The installed React Three Fiber renderer constructs it internally. No local Clock instance was found, and no warning was suppressed. A dependency upgrade would need separate 3D and audio regression testing.
* The supplied network log shows a QUIC idle timeout on a Firestore listener and an HTTP 400 on termination. The cause of that particular failure and the recovery of that live connection were not verified. [The Firestore SDK retries interrupted connections](https://firebase.google.com/docs/firestore/real-time_queries_at_scale). No Firebase settings or extra retry loop were introduced. Store failures now offer a manual retry. To investigate a persistent issue, record whether data stops updating, the affected screen, browser and time without sharing session URLs.

## Verification

The browser matrix used Chrome, a production-style Vite test build with the production CSS, five synthetic products, and a local substitute for sign-in and catalogue reads. The real router, protected-route component, cart and forms were exercised. Every column below was checked at 844 CSS pixels high. Product fixtures included a current and previous price. Mocked data never went to Firebase. The second browser was Edge for short carousel lists, two simultaneous login notifications and form consent.

| Check | 390 EN | 390 AR | 1280 EN | 1280 AR |
|---|---|---|---|---|
| Navigation, icon, 44 px controls and keyboard outline | Pass | Pass | Pass | Pass |
| Mobile signup inside menu only | Pass | Pass | Desktop signup visible | Desktop signup visible |
| Localized hero, trust strip, store, cart and heading styles | Pass | Pass | Pass | Pass |
| Product price containment, intrinsic image dimensions, search and price labels | Pass | Pass | Pass | Pass |
| Five products, ten carousel images, arrows and autoplay | Pass | Pass | Pass | Pass |
| One and two products, reduced motion and manual controls in Edge | Pass | Pass | Pass | Pass |
| Empty search, missing item, normal 404 layout and retry after synthetic failures | Pass | Pass | Pass | Pass |
| Consultation panel, audio copy, two disclaimers and contact hours | Pass | Pass | Pass | Pass |
| Policy pages, footer links, consent gating, no upload controls | Pass | Pass | Pass | Pass |
| Password reveal and hide, greeting and login notification bounds | Pass | Pass | Pass | Pass |
| Cart quantity labels, live total change, sign-in explanation and return to checkout | Pass | Pass | Pass | Pass |
| Browser titles and descriptions, product metadata, language URLs and alternates | Pass | Pass | Pass | Pass |

The matrix recorded 48 page visits, including a repeat of home in each configuration. Each configuration had 11 distinct titles and descriptions. The 31 entries in the metadata table were tested for bilingual uniqueness. Private portal content was not tested with real credentials. The tests checked accessible names, live-region markup and changes to the displayed total. A human screen-reader session was not performed.

## Transfer measurements

Chrome Resource Timing `transferSize` in bytes for same-origin resources, using a local gzip server, cache disabled, HTTPS requests blocked, and the same navigation order before and after. Each run started with a fresh browser profile. The first navigation includes a favicon transfer. Later navigations reuse the browser's favicon state. These measurements exclude Google Fonts, Firebase responses and product payloads. They are not full production network totals.

| View | Before | After | Reduction |
|---|---:|---:|---:|
| 390 EN, first visit | 560,177 | 460,670 | 17.8% |
| 390 AR | 535,072 | 453,184 | 15.3% |
| 1280 EN | 535,072 | 453,184 | 15.3% |
| 1280 AR | 535,072 | 453,184 | 15.3% |

The original JPG was 129,640 bytes. The new WebP hero is 49,258 bytes and the icon is 7,186 bytes. The original Firebase group transferred 213,819 compressed body bytes. The new Firebase and app SDK chunks transferred 200,232 and 11,140 compressed body bytes. The app already used modular imports. Admin Storage is now separate. Authentication, Firestore and Realtime Database still load at startup. Vite warns about large Firebase and 3D chunks. The 3D chunk was absent from the home transfer. The old carousel rendered the item count plus ten for multi-item lists. With five products that meant 15 nodes locally. The resulting ten nodes were measured directly.

## Reproducing checks

1. Run `npm.cmd run build` and `npm.cmd run lint`. The build passed. Lint reported 50 warnings and zero errors.
2. With Node 26, run `node --test audit/tests/storefront.test.mjs audit/tests/security-regression.test.mjs audit/tests/avatar-assets.test.mjs`. These 13 tests apply to the storefront release. The original review also ran the two rating tests on the separate ratings branch. With `VERIFICATION_TEST_BROWSER` set to the local Chrome executable, `npm.cmd run test:verification` passed eight tests including the browser codec test.
3. Use a local test project or isolated fixtures. At both widths open home, store, a valid and invalid product, cart, checkout, login, register, consultation, contact, privacy, terms and an unknown path with each language parameter. Repeat the checks in the matrix. For the checkout test start signed out, add an item, increase quantity, proceed to checkout, and sign in with a test account. Stop before order submission.
4. To reproduce the offline conversion test open [the local preparer](tools/prepare-product-images.html) with a synthetic JSON array of objects containing `id` and an `images` array of JPEG, PNG and WebP data URLs. Three synthetic 900 × 450 inputs produced three 600 × 300 WebP copies. One malformed input was rejected and a remote URL was skipped. The tool only offers local downloads.

## File-by-file changes

| File | Change |
|---|---|
| [index.html](../index.html) | Sets the compact favicon, sharing image, Twitter card and base robots metadata. |
| [public/client-init.js](../public/client-init.js) | Resolves a valid language parameter and the saved preference before React starts. |
| [public/nevera-icon.webp](../public/nevera-icon.webp) | Adds a transparent 160 px circular mark derived from the existing queen artwork. |
| [public/nevera.webp](../public/nevera.webp) | Provides the 800 px full lockup for the hero and link previews. |
| [src/App.tsx](../src/App.tsx) | Places the catch-all and both legal routes inside MainLayout, defers non-home pages and translates the loading message. |
| [src/main.tsx](../src/main.tsx) | Mounts the metadata and toast components inside the existing router and providers. |
| [src/index.css](../src/index.css) | Uses Cairo and zero tracking in RTL, increases heading line height, and sets the header focus outline and minimum control sizes. |
| [src/components/RouteMetadata.tsx](../src/components/RouteMetadata.tsx) | Matches route patterns, handles canonical and bilingual alternate URLs and sets indexing defaults. |
| [src/utils/pageMetadata.ts](../src/utils/pageMetadata.ts) | Updates shared head tags in place, avoiding duplicate descriptions on route changes. |
| [src/contexts/LanguageContext.tsx](../src/contexts/LanguageContext.tsx) | Handles explicit language links, toggles and navigation while keeping existing location state. |
| [src/i18n/index.ts](../src/i18n/index.ts) | Detects a supported language from the query before stored preferences. |
| [src/i18n/routes.ts](../src/i18n/routes.ts) | Defines English and Arabic titles and descriptions for public, account, admin, pharmacist and fallback pages. |
| [src/i18n/locales/ar.ts](../src/i18n/locales/ar.ts) | Adds Arabic storefront, legal, contact consent, cart and accessibility text and the neutral greeting. |
| [src/i18n/locales/en.ts](../src/i18n/locales/en.ts) | Adds corresponding English text, removes video claims and describes live audio and the 3D avatar. |
| [src/components/layout/Navbar.tsx](../src/components/layout/Navbar.tsx) | Uses the compact logo, translates controls, centers icons and keeps signup in the drawer on screens up to 480 px. |
| [src/components/layout/Footer.tsx](../src/components/layout/Footer.tsx) | Links both legal pages and expert consultations, removes the inactive shipping item, and adds the disclaimer and icon. |
| [src/layouts/DashboardLayout.tsx](../src/layouts/DashboardLayout.tsx) | Uses the icon and a phone symbol in the consultation navigation. |
| [src/components/home/CTASection.tsx](../src/components/home/CTASection.tsx) | Replaces the video symbol with a phone. |
| [src/components/home/ConsultationIntro.tsx](../src/components/home/ConsultationIntro.tsx) | Localizes consultation highlights and replaces video symbols. |
| [src/components/home/FeaturedProducts.tsx](../src/components/home/FeaturedProducts.tsx) | Localizes the collection label. |
| [src/components/home/HeroSection.tsx](../src/components/home/HeroSection.tsx) | Translates the eyebrow and all trust text, prioritizes the full WebP lockup and uses a phone symbol. |
| [src/components/home/HowItWorks.tsx](../src/components/home/HowItWorks.tsx) | Moves the steps introduction to translations. |
| [src/components/home/ProductCarousel.tsx](../src/components/home/ProductCarousel.tsx) | Caps rendering at two copies and wraps movement before the browser can clamp the reverse direction. Supports short lists, drag, arrows and reduced motion. |
| [src/components/home/SkincareContent.tsx](../src/components/home/SkincareContent.tsx) | Translates the clinical insights label. |
| [src/components/home/TestimonialsSection.tsx](../src/components/home/TestimonialsSection.tsx) | Translates the customer experiences line. |
| [src/components/home/WhyChooseUs.tsx](../src/components/home/WhyChooseUs.tsx) | Translates the standard and skincare introduction. |
| [src/components/store/ProductCard.tsx](../src/components/store/ProductCard.tsx) | Isolates numbers and currency, wraps prices and the action, adds spacing and declares image dimensions. |
| [src/components/store/ProductFilters.tsx](../src/components/store/ProductFilters.tsx) | Adds visible labels to minimum and maximum price controls in both filter panels. |
| [src/components/store/ProductGrid.tsx](../src/components/store/ProductGrid.tsx) | Renders a single no-results message. |
| [src/components/cart/CartItem.tsx](../src/components/cart/CartItem.tsx) | Sizes thumbnails and translates low-stock and remove controls. |
| [src/components/cart/CartSummary.tsx](../src/components/cart/CartSummary.tsx) | Announces total changes and replaces a nested link and button with a single checkout link. |
| [src/components/checkout/CheckoutForm.tsx](../src/components/checkout/CheckoutForm.tsx) | Translates delivery examples and payment guidance. |
| [src/components/contact/ContactInfo.tsx](../src/components/contact/ContactInfo.tsx) | Displays the existing Sunday–Thursday working hours with localized text. |
| [src/components/ui/Input.tsx](../src/components/ui/Input.tsx) | Adds a labeled reveal or hide button inside password inputs. |
| [src/components/ui/QuantitySelector.tsx](../src/components/ui/QuantitySelector.tsx) | Labels increase and decrease controls and enlarges their touch areas. |
| [src/components/ui/SearchInput.tsx](../src/components/ui/SearchInput.tsx) | Connects the input and label via a unique ID and names the clear control. |
| [src/components/ui/SiteToaster.tsx](../src/components/ui/SiteToaster.tsx) | Reserves the login notification stack height above the card while keeping normal positioning elsewhere. |
| [src/pages/CartPage.tsx](../src/pages/CartPage.tsx) | Translates the introduction and clear action, wraps controls and routes the empty-cart action to the store. |
| [src/pages/CheckoutPage.tsx](../src/pages/CheckoutPage.tsx) | Preserves the return destination if the session expires and translates delivery guidance. |
| [src/pages/ConsultationPage.tsx](../src/pages/ConsultationPage.tsx) | Centers the narrower hero, adds the disclaimer under the call button and translates display text. No call handlers changed. |
| [src/pages/ForgotPasswordPage.tsx](../src/pages/ForgotPasswordPage.tsx) | Uses the compact mark and localized email placeholder. |
| [src/pages/LegalPage.tsx](../src/pages/LegalPage.tsx) | Renders the privacy and terms sections and links to contact and the companion policy. |
| [src/pages/LoginPage.tsx](../src/pages/LoginPage.tsx) | Explains the checkout sign-in requirement, uses the existing return state with a local-path guard, and adds descriptive placeholders and autocomplete. |
| [src/pages/NotFoundPage.tsx](../src/pages/NotFoundPage.tsx) | Adds localized home and store links to the branded 404 panel. |
| [src/pages/ProductPage.tsx](../src/pages/ProductPage.tsx) | Separates missing and failed reads, provides one store link for missing items, sizes images and updates product metadata. |
| [src/pages/RegisterPage.tsx](../src/pages/RegisterPage.tsx) | Replaces document collection with the consent-gated WhatsApp follow-up step and updates password hints and branding. |
| [src/pages/StorePage.tsx](../src/pages/StorePage.tsx) | Labels search, reuses the active catalogue for filters and sorting, and provides a manual retry. |
| [src/pages/pharmacist/PharmacistDashboard.tsx](../src/pages/pharmacist/PharmacistDashboard.tsx) | Uses a phone icon and the localized audio description for consultation entry. |
| [src/services/products.ts](../src/services/products.ts) | Separates read errors from empty results for storefront screens and extracts non-mutating local filtering. Existing product writes, records and pricing are unchanged. |
| [vite.config.ts](../vite.config.ts) | Removes forced grouping of all Firebase packages so lazy imports can stay deferred. |
| [audit/tools/prepare-product-images.html](../audit/tools/prepare-product-images.html) | Adds an optional offline WebP copy preparer outside the application. |
| [audit/tests/storefront.test.mjs](../audit/tests/storefront.test.mjs) | Adds regression tests for language coverage, audio copy and metadata. |
| [audit/STOREFRONT_REVIEW.md](../audit/STOREFRONT_REVIEW.md) | Records decisions, browser checks, limitations, measurements and this change list. |
