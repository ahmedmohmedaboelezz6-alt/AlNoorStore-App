# ربط Paymob لمتجر النور — بطاقة أو فودافون كاش

الدفع يتحقق تلقائيًا: العميل يدفع في Paymob، ثم يرسل Paymob webhook موقّعًا بـHMAC-SHA512 إلى Cloudflare Worker، فيتحقق Worker من التوقيع والمبلغ والعملة وIntegration ID ومرجع الطلب، ثم يحدّث `orders/{orderId}` و`orderStatus/{orderId}` في Firestore إلى `paid` أو `failed` أو `pending` دون تدخل يدوي. إعادة نفس webhook لا تكرر التحديث.

## إنشاء Worker
1. أنشئ حساب Cloudflare مجاني، ثم Workers & Pages → Create → Worker باسم `alnoor-paymob`.
2. انشر `src/index.js` أو استخدم Wrangler من هذا المجلد: `npx wrangler deploy`.
3. انسخ رابط Worker مثل `https://alnoor-paymob.<account>.workers.dev`.
4. في Firestore ضع الرابط العام فقط في `settings/store.paymobWorkerUrl`. عندها يظهر خيار «فودافون كاش إلكتروني عبر Paymob» في المتجر. لا تضع أي مفتاح في Firestore أو GitHub.

## الأسرار في Cloudflare فقط
من Worker → Settings → Variables and Secrets أضف كـSecrets (الأسماء فقط هنا):
- `PAYMOB_SECRET_KEY`
- `PAYMOB_PUBLIC_KEY`
- `PAYMOB_HMAC_SECRET`
- `PAYMOB_API_KEY` (اختياري حاليًا للاستعلامات/الاسترداد لاحقًا)
- `PAYMOB_CARD_INTEGRATION_ID` (Integration ID للبطاقات — Test ثم Live)
- `PAYMOB_WALLET_INTEGRATION_ID` (Integration ID للمحفظة/فودافون كاش — اختياري لكنه مطلوب لو أردت المحفظة مع البطاقة)

> الوسيلة تُعرض للعميل لو كان Integration ID الخاص بها مضبوطًا. لو ضبطت الاثنين يظهر في صفحة Paymob خيارا البطاقة والمحفظة معًا، وwebhook يقبل الاثنين. لو ضبطت واحدًا فقط يعمل وحده بدون أخطاء.
- `FIREBASE_API_KEY` (مفتاح الويب العام لقراءة `orderStatus` والتحقق من الإجمالي)
- `FIREBASE_SERVICE_ACCOUNT_JSON` (JSON حساب خدمة Firebase كاملًا كسر واحد؛ لا يُرفع إلى GitHub أبدًا)

متغيرات غير سرية في `wrangler.toml`: `ALLOWED_ORIGINS`، `STORE_URL`، `FIREBASE_PROJECT_ID`، `PAYMOB_CHECKOUT_URL`.

**عنوان صفحة الدفع:** الافتراضي `https://eg.checkout.paymob.com/` وهو المضيف الموثّق في وثائق Paymob. لو اتضح أن حسابك يحتاج المضيف القديم، عدّل `PAYMOB_CHECKOUT_URL` فقط — إعداد لا كود. ولو ضبطت `PAYMOB_CHECKOUT_URL_LEGACY` يرجّع الـAPI رابطًا احتياطيًا في `redirectUrlLegacy` بدون أي تغيير في الكود.

## صلاحيات Firebase اللازمة
أنشئ Service Account مخصصًا لهذا Worker فقط، وامنحه أقل صلاحية ممكنة لقراءة/تحديث مستندات الطلبات. عمليًا في Firebase/Google Cloud قد تحتاج دورًا يسمح بـFirestore read/write مثل `roles/datastore.user` على مشروع `al-amair`، لكنه أوسع من مثالي؛ قيّده إن أمكن بسياسات/مشروع منفصل وراجع الصلاحيات دوريًا. Worker يستخدمه فقط لقراءة `orders/{id}` و`orderStatus/{id}` وتحديث حقول الدفع فيهما. لا يحتاج صلاحيات Auth أو Storage أو Admin SDK كاملة.

## إعداد Paymob
- ابدأ Test mode: Secret/Public/HMAC وWallet Integration ID كلها Test ومتطابقة.
- ضع Webhook/Transaction processed callback على: `https://<worker>/webhooks/paymob`
- جرّب طلبًا صغيرًا: إنشاء الطلب، الدفع، العودة للمتجر، ثم تأكد أن الحالة أصبحت مدفوعة تلقائيًا وأن إعادة webhook لا تغيّر شيئًا.
- بعد نجاح الاختبار بدّل الأسرار وIntegration ID إلى Live معًا، وجرّب مبلغًا صغيرًا حقيقيًا ثم راجع التسوية في Paymob.

## حدود التحقق
- مبلغ العميل لا يُوثق به: Worker يقرأ إجمالي `orderStatus` من Firestore ويقارنه، وwebhook يقارن `amount_cents` بإجمالي الطلب نفسه.
- `orderStatus` مستند عام للتتبع؛ حمايته من التلاعب تعتمد على Firestore Rules الحالية. لا تسمح القواعد للعملاء بتعديل `total` أو حقول الدفع بعد إنشاء الطلب، وراجع القواعد قبل Live.
- نجاح صفحة العودة وحده لا يعني الدفع؛ الحالة المعتمدة تأتي من webhook الموقّع فقط.
- تحديث `orders` و`orderStatus` يتم في طلب `commit` واحد مع شرط `updateTime` لكل مستند: لو تغيّر أي مستند بين القراءة والكتابة يفشل الاثنان معًا ويُعاد التقييم (حتى 3 محاولات)، فلا كتابة فوق تغيير أحدث. ولو استمر التعارض نرد `502` ليعيد Paymob المحاولة بدل ادّعاء النجاح.
- **التسوية (reconciliation):** Cron Trigger كل 15 دقيقة يسأل Paymob عن الطلبات التي بقيت `pending` مع `paymentProvider=paymob`. يأخذ الطلبات الأقدم من 10 دقائق والأحدث من 7 أيام، يجلب طلب Paymob المخزّن في `paymobOrderId`، ويقرأ **أحدث** معاملة فيه، ثم يمرّرها على نفس مسار `applyPaymentState` الذري المستخدم في webhook (مع مقارنة المبلغ)، ويُسجّل `paymentConfirmedBy = paymob_reconcile` لتمييزها عن تأكيد الـwebhook.
  - تحتاج `PAYMOB_API_KEY` (تدفق Auth Token مختلف عن Secret Key). بدونها تتوقف بهدوء ولا تعمل.
  - لا تستخدم `orderBy` في استعلام Firestore حتى لا تحتاج فهرسًا مركّبًا.
  - ⚠️ **غير مُثبتة على دفعة حقيقية.** الكود مغطّى باختبارات وهمية فقط (نجاح، فشل، أحدث معاملة، طلب حديث جدًا، بلا رقم Paymob، بلا معاملات، أقدم من أسبوع، مبلغ مختلف). لا تعتبرها شبكة أمان مؤكدة قبل أن تُجرّب على دفعة Test حقيقية ثم دفعة Live صغيرة.
  - بعد 7 أيام يتوقف عنها الدوران ويتركها للمراجعة اليدوية من لوحة الإدارة؛ لا تخترع حالة جديدة.
- Fawry غير مربوط في هذه المرحلة؛ Paymob أولًا كما اختار أحمد.

## أموال Paymob والسحب في لوحة الإدارة
قسم «أموال Paymob» في لوحة الإدارة يعرض إجمالي الطلبات المؤكدة تلقائيًا، ومؤكد اليوم، وقيد التأكيد، والفاشل، وأحدث المعاملات من بيانات الطلبات فقط. زر «سحب من Paymob» يفتح لوحة Paymob؛ السحب الفعلي والتسوية والرسوم والرصيد القابل للسحب تتم هناك إلى الحساب/المحفظة المسجلة لدى Paymob. لا توجد واجهة سحب مفعّلة من Worker في هذه المرحلة، لأن تنفيذ سحب برمجي يحتاج صلاحيات/منتج Paymob رسميًا ومراجعة أمان إضافية؛ لا تُخزن بيانات بنكية في المتجر.

طلب السحب من لوحة الإدارة يُسجل أولًا في Firestore مجموعة `paymobWithdrawals` بالمبلغ والحالة والتاريخ، ويظهر في قائمة طلبات السحب، ثم يفتح Paymob لإتمام السحب. تحديث الحالة (`requested`، `in_paymob`، `completed`، `rejected`) يدوي من الإدارة في هذه المرحلة؛ لا توجد واجهة سحب رسمية مفعّلة عبر Worker، ولا يدّعي المتجر تنفيذ تحويل بنكي. يلزم أن تسمح Firestore Rules للإدارة فقط بقراءة/إنشاء/تحديث `paymobWithdrawals`.
