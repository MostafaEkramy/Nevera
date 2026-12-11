# تطبيق قواعد Firestore على خطة Spark

## تسجيل الصيدلي ورفع المستندات

1. افتح مشروع NEVERA في Firebase Console ثم **Firestore Database → Rules**. احتفظ بنسخة من القواعد المنشورة حاليًا.
2. افتح [ملف firestore.rules الكامل](../firestore.rules) وانسخ محتواه كله. استبدل به محتوى المحرر واضغط **Publish** بالتزامن مع نشر نسخة الموقع التي تستخدم نموذج التسجيل الجديد. يمكنك تجربة الإصدار أولًا في مشروع اختبار.
3. لتقليل مساحة الفهرسة، افتح **Firestore Database → Indexes → Single field** وأضف استثناءً للحقل `data` في مجموعة `verificationChunks` مع إيقاف كل أنواع الفهرسة لهذا الحقل. الإعداد موجود أيضًا في [firestore.indexes.json](../firestore.indexes.json). هذا ملف إعداد منفصل عن محرر Rules.
4. جرّب التسجيل كمستخدم صيدلي بحساب تجريبي وصور وهمية، ثم افتح **لوحة الأدمن → طلبات الصيادلة** ونزّل كل مستند. يلزم للأدمن حساب له الصلاحية `admin: true` في Firebase Auth، أو الحساب المعيّن في القواعد بعد إثبات ملكية بريده.

لا يحتاج رفع المستندات الجديدة إلى إعداد **Storage** أو إلى تفعيل الفوترة. يقبل التسجيل ثلاثة مستندات بصيغة PDF أو JPEG أو PNG أو WebP، حتى ١٠ ميبيبايت لكل ملف قبل الضغط. يحفظ Firestore وصف الملفات في `pharmacistVerificationDocuments/{uid}` والنص في مستندات خاصة داخل `verificationChunks`. كل جزء يصل إلى ٥١٢ كيبيبايت من النص. لوحة الأدمن تقرأ الأجزاء عند طلب الملف فقط. كل المحتوى والقراءات والكتابات تُحسب ضمن [حصة Firestore](https://firebase.google.com/docs/firestore/quotas).

الملفات المحفوظة سابقًا في Cloud Storage تظل في مكانها. فتح سجل قديم يعتمد على إمكانية الوصول إلى الـ bucket القديم. نقل تلك الملفات يحتاج نسخة متاحة من محتواها.

## إعدادات الاستشارات الموجودة في نفس الملف

تحتاج الاستشارات إلى فهارس `consultations` الواردة في [ملف الفهارس](../firestore.indexes.json). أنشئها قبل إطلاق نسخة الموقع وانتظر حتى تصبح جاهزة. تستخدم النسخة الجديدة `queueVersion: 2`. الطلبات القديمة المعلّقة يمكن لصاحبها إلغاؤها وإعادة إنشائها. إعدادات حضور الصيادلة في [قواعد Realtime Database](../database.rules.json) تخص المكالمات.

## إعادة الاختبارات محليًا

شغّل الأوامر من مجلد المشروع. لاختبار الصور في متصفح فعلي، اضبط `VERIFICATION_TEST_BROWSER` على مسار Chrome أو Edge. أمر المحاكي يحتاج Firebase CLI وJava 21 ويستخدم مشروعًا تجريبيًا محليًا.

```powershell
npm.cmd run test:verification
npm.cmd run test:security
firebase emulators:exec --only firestore --project demo-nevera-verification "node --test audit/tests/firestore-verification.emulator.test.mjs"
```
