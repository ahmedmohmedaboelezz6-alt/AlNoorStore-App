# ربط Paymob — فودافون كاش لمتجر النور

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
- `PAYMOB_WALLET_INTEGRATION_ID` (Integration الخاص بالمحفظة/فودافون كاش)
- `FIREBASE_API_KEY` (مفتاح الويب العام لقراءة `orderStatus` والتحقق من الإجمالي)
- `FIREBASE_SERVICE_ACCOUNT_JSON` (JSON حساب خدمة Firebase كاملًا كسر واحد؛ لا يُرفع إلى GitHub أبدًا)

متغيرات غير سرية في `wrangler.toml`: `ALLOWED_ORIGINS`، `STORE_URL`، `FIREBASE_PROJECT_ID`، `PAYMOB_CHECKOUT_URL`.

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
- Fawry غير مربوط في هذه المرحلة؛ Paymob أولًا كما اختار أحمد.

## أموال Paymob والسحب في لوحة الإدارة
قسم «أموال Paymob» في لوحة الإدارة يعرض إجمالي الطلبات المؤكدة تلقائيًا، ومؤكد اليوم، وقيد التأكيد، والفاشل، وأحدث المعاملات من بيانات الطلبات فقط. زر «سحب من Paymob» يفتح لوحة Paymob؛ السحب الفعلي والتسوية والرسوم والرصيد القابل للسحب تتم هناك إلى الحساب/المحفظة المسجلة لدى Paymob. لا توجد واجهة سحب مفعّلة من Worker في هذه المرحلة، لأن تنفيذ سحب برمجي يحتاج صلاحيات/منتج Paymob رسميًا ومراجعة أمان إضافية؛ لا تُخزن بيانات بنكية في المتجر.

طلب السحب من لوحة الإدارة يُسجل أولًا في Firestore مجموعة `paymobWithdrawals` بالمبلغ والحالة والتاريخ، ويظهر في قائمة طلبات السحب، ثم يفتح Paymob لإتمام السحب. تحديث الحالة (`requested`، `in_paymob`، `completed`، `rejected`) يدوي من الإدارة في هذه المرحلة؛ لا توجد واجهة سحب رسمية مفعّلة عبر Worker، ولا يدّعي المتجر تنفيذ تحويل بنكي. يلزم أن تسمح Firestore Rules للإدارة فقط بقراءة/إنشاء/تحديث `paymobWithdrawals`.
