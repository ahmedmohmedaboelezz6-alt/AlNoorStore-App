# مرسِل Push الفوري لمتجر النور — FCM + Web Push القياسي (v430)

لوحة الإدارة بتنادي `POST /notify` بـ`{kind:"notification", id, storeId}` بعد حفظ الإشعار، والـWorker بيبعت فورًا:

- **FCM HTTP v1** لتوكنات `fcmTokens` (Chrome/Edge/Firefox).
- **Web Push القياسي** (RFC 8030/8291) لاشتراكات `webPushSubscriptions` — دي الطريقة الوحيدة اللي توصل لمتصفح سامسونج وسفاري (آيفون وماك)، لأن Firebase Cloud Messaging مش بيدعمهم أصلًا.

نفس منطق الاستهداف وتوسيع الهوية بتاع مرسِل GitHub الاحتياطي (`.github/scripts/send-push.mjs`)، ونفس الوسم الفريد، وحقول `pushSentAt`/`pushDeliveredTokenHashes` بتتعلّم عشان الاحتياطي ما يكررش الإرسال. الاشتراكات المنتهية (404/410) والتوكنات الميتة بتتنضف من مستند العميل.

> الكود ده بيحل محل الـWorker المنشور حاليًا باسم `alnoor-push` (اللي مصدره مكانش في المستودع). النشر بنفس الاسم بيخلي رابط لوحة الإدارة زي ما هو من غير أي تعديل فيها.

## النشر

من هذا المجلد: `npx wrangler deploy`، أو من لوحة Cloudflare: Workers & Pages → `alnoor-push` → Edit code والصق `src/index.js`.

## الأسرار في Cloudflare فقط

من Worker → Settings → Variables and Secrets أضف كـSecrets (الأسماء فقط هنا، القيم لا تُرفع إلى GitHub أبدًا):

- `FIREBASE_SERVICE_ACCOUNT_JSON` — JSON حساب خدمة Firebase كاملًا كسر واحد (نفس السر المستخدم في GitHub Actions).
- `WEBPUSH_VAPID_PRIVATE_KEY` — مفتاح VAPID الخاص لـWeb Push القياسي (base64url، نفس قيمة سر GitHub Actions بنفس الاسم). المفتاح العام المقابل موجود في `app-main.js` وفي `src/index.js` هنا، وهو مش سر.

متغيرات غير سرية في `wrangler.toml`: `ALLOWED_ORIGINS`، `STORE_URL`. اختياري: `WEBPUSH_VAPID_SUBJECT` (الافتراضي رابط المتجر).

## ملحوظة

من غير سر `WEBPUSH_VAPID_PRIVATE_KEY` الـWorker بيبعت FCM بس وبيرد بعدد `webPushSkipped`، وإشعارات سامسونج بتستنى مرسِل GitHub الاحتياطي (اللي بيحتاج نفس السر في GitHub Secrets).

## المكتب الذكي (v441)

روابط المكتب محمية بسر `OFFICE_TOKEN` في Cloudflare Secrets فقط (نفس القيمة اللي أحمد بيحطها مرة واحدة في إعدادات برنامج المكتب على اللابتوب وفي خانة التوكن في لوحة الأدمن على جهازه؛ القيمة لا تُكتب في الكود ولا في GitHub أبدًا):

- `POST /office/command` بـ`{employee, text, storeId}` وهيدر `X-Office-Token`: بينفذ الأمر حسب صلاحية الشخصية (يوسف: نشر إعلان وإشعار وفتح/قفل المتجر، محمود: مراجعة الحسابات والطلبات، منى: ملخص العملاء، سارة: مسودة سوشيال محفوظة من غير نشر رسمي، ندى: مهمة امتحانات مسجلة، كريم المدير: الكل وسجل التنفيذ) وبيسجل كل أمر في `officeActions` تحت متجر الأمر نفسه (`stores/{storeId}/officeActions` لغير الرئيسي).
- `POST /office/publish-ad` و`/office/delete-ad` و`/office/orders` و`/office/customers` و`/office/store-state` و`/office/log`: نفس التنفيذ المباشر، وكلها تقبل `storeId` اختياري (الافتراضي `main`) مع عزل بيانات كل متجر.
- `GET /health`: بيقول `configured` و`officeConfigured` من غير أي قيم سرية.

النشر على السوشيال رسميًا لسه محتاج ربط حسابات سارة الرسمية بموافقة أحمد؛ لحد ما ده يحصل المسودة بتتحفظ في `officeDrafts` ومش بتتقدم كأنها اتنشرت.

## سارة تنشر على صفحة فيسبوك رسميًا
النشر التلقائي الرسمي على صفحة متجر النور (مش الحساب الشخصي؛ Meta ألغت publish_actions سنة ٢٠١٨).
حط في Cloudflare Secrets بس: `META_FACEBOOK_TOKEN` (توكن System User من Meta Business بصلاحيات pages_manage_posts, pages_read_engagement, pages_show_list, publish_video وانتهاء Never، وصفحة المتجر متعينة له بإنشاء محتوى)، و`META_FACEBOOK_PAGE_ID` (رقم الصفحة)، و`META_FACEBOOK_TOKEN_TYPE=system`.
بعدها أي منشور سارة يوافق عليه أحمد بيتنشر فورًا عام على الصفحة ويرجع الرابط ويتحدث الطابور، والمعتمد قبل الربط بيتنشر في فحص Cron. `/health` بيقول `facebookConfigured`. الممول يفضل واقف عند الدفع.
