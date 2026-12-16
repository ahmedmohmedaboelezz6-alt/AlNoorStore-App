#!/usr/bin/env node
/*
 * تنفيذ تلقائي لطلبات شات «التحدث مع المتجر».
 * يقرأ storeRequests ذات executionMode=auto من Firestore، وينشئ/يربط
 * GitHub Issue لكل طلب، ويحدّث الحالة عند إغلاق الـIssue وينبّه الإدارة.
 * لا يعدّل كودًا بنفسه ولا يدّعي التنفيذ: التنفيذ يتم في مسار التطوير
 * المرتبط بالـIssue، والحالة هنا تعكس الحقيقة فقط.
 * يحتاج سر FIREBASE_SERVICE_ACCOUNT_JSON في GitHub Secrets فقط.
 */
import fs from 'node:fs';

const summaryPath = process.env.GITHUB_STEP_SUMMARY;
function summary(line) {
  console.log(line);
  if (summaryPath) fs.appendFileSync(summaryPath, line + '\n');
}
const dryRun = process.argv.includes('--dry-run') || process.env.DRY_RUN === 'true';
const sample = process.argv.includes('--sample-data') || process.env.SAMPLE_DATA === 'true';

if (sample) {
  summary('وضع العينة: طلب تنفيذ تلقائي تجريبي سيُربط بـGitHub Issue عند التفعيل الحقيقي.');
  process.exit(0);
}
const rawSecret = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '';
if (!rawSecret) {
  summary('تنبيه: سر FIREBASE_SERVICE_ACCOUNT_JSON غير موجود في GitHub Secrets، فطلبات التنفيذ التلقائي محفوظة في Firestore وتنتظر تفعيل السر. لم يُدّعَ تنفيذ أي طلب.');
  process.exit(0);
}
const token = process.env.GITHUB_TOKEN || '';
const repo = process.env.GITHUB_REPOSITORY || 'ahmedmohmedaboelezz6-alt/AlNoorStore-App';
if (!token && !dryRun) {
  summary('تنبيه: GITHUB_TOKEN غير متاح، فلم تُنشأ Issues. الطلبات ما زالت قيد التنفيذ التلقائي في Firestore.');
  process.exit(0);
}

let serviceAccount;
try { serviceAccount = JSON.parse(rawSecret); }
catch { summary('سر Firebase ليس JSON صالحًا؛ توقف المسار دون ادعاء تنفيذ.'); process.exit(1); }

const admin = (await import('firebase-admin')).default;
if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();
const FieldValue = admin.firestore.FieldValue;

async function github(path, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) throw new Error(`GitHub ${res.status}: ${String(text).slice(0, 300)}`);
  return data;
}
function clean(value, max = 2000) {
  return String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);
}
async function notifyAdmin(storeId, title, message, taskId) {
  const ref = !storeId || storeId === 'main'
    ? db.collection('notifications').doc()
    : db.collection('stores').doc(String(storeId)).collection('notifications').doc();
  await ref.set({
    target: 'admin', targetId: null, title, message,
    type: 'admin_store_chat_auto', developmentTaskId: taskId || '',
    storeId: storeId || 'main', read: false,
    createdAt: FieldValue.serverTimestamp()
  });
}

const snap = await db.collection('storeRequests')
  .where('executionMode', '==', 'auto')
  .limit(100).get();
let created = 0, synced = 0, done = 0;
for (const doc of snap.docs) {
  const r = doc.data() || {};
  if (r.status === 'done' || r.executionStatus === 'cancelled') continue;
  const title = clean(`[تنفيذ تلقائي] ${r.text || 'طلب من التحدث مع المتجر'}`, 180);
  if (!r.githubIssueNumber) {
    if (dryRun) { summary(`dry-run: سيُنشأ Issue لطلب ${doc.id}: ${title}`); continue; }
    const body = [
      'طلب من شات «التحدث مع المتجر» في لوحة التحكم.',
      '',
      `المتجر: ${clean(r.storeName || r.storeId || 'main', 200)} (${clean(r.storeId || 'main', 200)})`,
      `الأولوية: ${clean(r.priority || 'normal', 50)}`,
      `معرّف الطلب: ${doc.id}`,
      '',
      clean(r.text || '', 4000),
      '',
      'المطلوب: تنفيذ الطلب في كل المتاجر مع عزل البيانات، دون حذف مميزات، واختباره ونشره. إغلاق هذا الـIssue يعني الانتهاء وسيُحدّث حالة الطلب وينبّه الإدارة.',
      '',
      `<!-- noor-admin-store-chat:${doc.id} -->`
    ].join('\n');
    let issue;
    try {
      issue = await github('/issues', { method: 'POST', body: JSON.stringify({ title, body, labels: ['admin-store-chat', 'auto-execution'] }) });
    } catch (e) {
      // الوسوم قد لا تكون موجودة؛ أنشئ الـIssue بدونها بدل تعطيل الطلب.
      issue = await github('/issues', { method: 'POST', body: JSON.stringify({ title, body }) });
    }
    await doc.ref.update({
      githubIssueNumber: issue.number,
      githubIssueUrl: issue.html_url,
      executionStatus: 'in_progress',
      executionUpdatedAt: FieldValue.serverTimestamp()
    });
    if (r.developmentTaskId && r.storeId && r.storeId !== 'main') {
      await db.collection('stores').doc(String(r.storeId)).collection('adminDevelopmentTasks').doc(String(r.developmentTaskId))
        .set({ githubIssueNumber: issue.number, githubIssueUrl: issue.html_url, status: 'in_progress', executionStatus: 'in_progress', updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    } else if (r.developmentTaskId) {
      await db.collection('adminDevelopmentTasks').doc(String(r.developmentTaskId))
        .set({ githubIssueNumber: issue.number, githubIssueUrl: issue.html_url, status: 'in_progress', executionStatus: 'in_progress', updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    }
    created++;
    continue;
  }
  if (dryRun) continue;
  const issue = await github(`/issues/${r.githubIssueNumber}`);
  synced++;
  if (issue.state === 'closed' && r.executionStatus !== 'done') {
    await doc.ref.update({
      status: 'done', executionStatus: 'done',
      doneAt: FieldValue.serverTimestamp(), executionUpdatedAt: FieldValue.serverTimestamp()
    });
    const taskRef = r.developmentTaskId
      ? (r.storeId && r.storeId !== 'main'
          ? db.collection('stores').doc(String(r.storeId)).collection('adminDevelopmentTasks').doc(String(r.developmentTaskId))
          : db.collection('adminDevelopmentTasks').doc(String(r.developmentTaskId)))
      : null;
    if (taskRef) await taskRef.set({ status: 'done', executionStatus: 'done', updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
    await notifyAdmin(r.storeId, 'خلص طلب تنفيذ ✅', `طلب «${clean(r.text || '', 300)}» خلص واتقفل في مسار التنفيذ.`, r.developmentTaskId || doc.id).catch(() => {});
    done++;
  }
}
summary(`طلبات التنفيذ التلقائي: أُنشئ ${created} Issue، وتمت مزامنة ${synced}، واكتمل ${done}.`);
