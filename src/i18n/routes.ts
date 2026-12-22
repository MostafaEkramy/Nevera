// Route patterns use React Router syntax. Never include patient or order details.
export const routeCopy = {
  '/': {
    en: ['Cosmetics & skincare', 'Discover beauty products and speak with a pharmacist about your skincare routine.'],
    ar: ['مستحضرات التجميل والعناية بالبشرة', 'اكتشف منتجات العناية والجمال واستشر صيدليًا حول روتين بشرتك.'],
  },
  '/store': {
    en: ['Beauty store', 'Browse skincare and cosmetics by brand, price and category.'],
    ar: ['متجر الجمال', 'تصفّح منتجات العناية والتجميل حسب العلامة التجارية والسعر والفئة.'],
  },
  '/store/:id': {
    en: ['Product details', 'View product images, details, price and availability in the NEVERA store.'],
    ar: ['تفاصيل المنتج', 'شاهد صور المنتج وتفاصيله وسعره وتوفّره في متجر NEVERA.'],
  },
  '/consultation': {
    en: ['Speak to a pharmacist', 'Request a live audio consultation with an interactive 3D pharmacist avatar.'],
    ar: ['استشارة صيدلي', 'اطلب استشارة صوتية مباشرة مع مجسم صيدلي تفاعلي ثلاثي الأبعاد.'],
  },
  '/contact': {
    en: ['Contact us', 'Contact NEVERA by WhatsApp or email and find our social channels.'],
    ar: ['تواصل معنا', 'تواصل مع NEVERA عبر واتساب أو البريد الإلكتروني وتابعنا على مواقع التواصل الاجتماعي.'],
  },
  '/privacy': {
    en: ['Privacy policy', 'Learn how account, order and consultation information is used and how to contact us about it.'],
    ar: ['سياسة الخصوصية', 'تعرّف على استخدام بيانات الحساب والطلبات والاستشارات وكيفية الاستفسار عنها.'],
  },
  '/terms': {
    en: ['Terms of service', 'Read the terms for shopping, using an account and requesting pharmacist guidance.'],
    ar: ['شروط الاستخدام', 'اقرأ شروط التسوّق واستخدام الحساب وطلب الإرشاد الصيدلي.'],
  },
  '/register': {
    en: ['Create an account', 'Register as a customer or request professional verification as a pharmacist.'],
    ar: ['إنشاء حساب', 'أنشئ حساب عميل أو اطلب التحقق من مؤهلاتك كصيدلي.'],
  },
  '/cart': {
    en: ['Shopping cart', 'Check quantities and your subtotal before checkout.'],
    ar: ['سلة التسوق', 'راجع الكميات والمجموع قبل إتمام الطلب.'],
  },
  '/login': {
    en: ['Sign in', 'Sign in to continue shopping and manage your account.'],
    ar: ['تسجيل الدخول', 'سجّل الدخول لمتابعة التسوق وإدارة حسابك.'],
  },
  '/forgot-password': {
    en: ['Reset password', 'Request a password reset email for your account.'],
    ar: ['إعادة تعيين كلمة المرور', 'اطلب رسالة لإعادة تعيين كلمة مرور حسابك.'],
  },
  '/checkout': {
    en: ['Checkout', 'Enter delivery details and review your order before submission.'],
    ar: ['إتمام الطلب', 'أدخل بيانات التوصيل وراجع الطلب قبل إرساله.'],
  },
  '/orders': {
    en: ['My orders', 'Track your current orders and previous purchases.'],
    ar: ['طلباتي', 'تابع طلباتك الحالية ومشترياتك السابقة.'],
  },
  '/orders/:id': {
    en: ['Order details', 'Check the items and delivery status of your order.'],
    ar: ['تفاصيل الطلب', 'راجع منتجات طلبك وحالة التوصيل.'],
  },
  '/profile': {
    en: ['My profile', 'Manage personal details and review your consultation history.'],
    ar: ['ملفي الشخصي', 'أدر بياناتك وراجع سجل استشاراتك.'],
  },
  '/doctor': {
    en: ['Doctor portal', 'Review your patient referrals and appointment requests.'],
    ar: ['لوحة الطبيب', 'مراجعة إحالات المرضى وطلبات الحجز.'],
  },
  '/doctor/prescriptions': {
    en: ['Sent prescriptions', 'Track dispensing of your prescriptions.'],
    ar: ['الروشتات المرسلة', 'متابعة حالة صرف الروشتات.'],
  },
  '/admin/prescriptions': {
    en: ['Prescription inbox', 'Review prescriptions and record dispensing.'],
    ar: ['الروشتات الواردة', 'مراجعة الروشتات وتسجيل الصرف.'],
  },
  '/pharmacist': {
    en: ['Pharmacist dashboard', 'Review consultation activity and availability.'],
    ar: ['لوحة الصيدلي', 'راجع نشاط الاستشارات وحالة التوافر.'],
  },
  '/pharmacist/consultation': {
    en: ['Consultation room', 'Manage the pharmacist queue and audio consultations.'],
    ar: ['غرفة الاستشارة', 'أدر طلبات الانتظار والاستشارات الصوتية.'],
  },
  '/pharmacist/history': {
    en: ['History and Report', 'Review sessions, complete pending reports and edit submitted reports.'],
    ar: ['سجل الجلسات والتقارير', 'راجع تفاصيل الجلسات وأكمل التقارير المطلوبة وعدّل التقارير المرسلة.'],
  },
  '/pharmacist/profile': {
    en: ['Pharmacist profile', 'View and manage professional details.'],
    ar: ['ملف الصيدلي', 'اعرض بياناتك المهنية وأدرها.'],
  },
  '/admin': {
    en: ['Admin dashboard', 'View store and consultation activity.'],
    ar: ['لوحة الإدارة', 'تابع نشاط المتجر والاستشارات.'],
  },
  '/admin/users': {
    en: ['Manage users', 'Review customer accounts and access.'],
    ar: ['إدارة المستخدمين', 'راجع حسابات العملاء وصلاحياتهم.'],
  },
  '/admin/pharmacists': {
    en: ['Manage pharmacists', 'Review pharmacist applications and professional access.'],
    ar: ['إدارة الصيادلة', 'راجع طلبات الصيادلة وصلاحياتهم المهنية.'],
  },
  '/admin/products': {
    en: ['Manage products', 'Manage the store catalogue and product availability.'],
    ar: ['إدارة المنتجات', 'أدر كتالوج المتجر وتوافر المنتجات.'],
  },
  '/admin/brands': {
    en: ['Manage brands', 'Organize beauty brands in the store.'],
    ar: ['إدارة العلامات التجارية', 'نظّم العلامات التجارية المتاحة في المتجر.'],
  },
  '/admin/categories': {
    en: ['Manage categories', 'Organize product categories and filters.'],
    ar: ['إدارة الفئات', 'نظّم فئات المنتجات وعوامل التصفية.'],
  },
  '/admin/orders': {
    en: ['Manage orders', 'Review orders and update fulfilment status.'],
    ar: ['إدارة الطلبات', 'راجع الطلبات وحدّث حالة تنفيذها.'],
  },
  '/admin/inventory': {
    en: ['Inventory', 'Monitor stock and availability.'],
    ar: ['المخزون', 'تابع كميات المخزون وتوافر المنتجات.'],
  },
  '/admin/consultations': {
    en: ['Consultation reports', 'Review session information and pharmacist assessments.'],
    ar: ['تقارير الاستشارات', 'راجع بيانات الجلسات وتقييمات الصيادلة.'],
  },
  '/admin/doctors': {
    en: ['Doctors and referrals', 'Manage doctors and referred appointments.'],
    ar: ['الأطباء والإحالات', 'أدر قائمة الأطباء ومواعيد الإحالات.'],
  },
  '/unauthorized': {
    en: ['Access restricted', 'This page requires additional access.'],
    ar: ['الوصول مقيّد', 'عرض هذه الصفحة يتطلب صلاحيات إضافية.'],
  },
  '*': {
    en: ['Page not found', 'Return to the NEVERA home page or browse the store.'],
    ar: ['الصفحة غير موجودة', 'عُد إلى الصفحة الرئيسية أو تصفّح المتجر.'],
  },
} as const;
