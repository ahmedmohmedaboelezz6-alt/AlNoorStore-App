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
