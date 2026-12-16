#!/usr/bin/env node
/* اختبارات تقرير تطوير الدردشة — بيانات اصطناعية فقط، بلا شبكة وبلا أسرار. */
import assert from 'node:assert/strict';
import {
  analyzeTraining, buildIssueBody, classifySuggestion,
  normalizeQuestion, redactPrivate, sampleCustomers
} from './assistant-report.mjs';

const now = Date.parse('2026-12-16T00:00:00Z');
let pass = 0;
function check(name, fn) {
  try { fn(); pass++; console.log('PASS ' + name); }
  catch (e) { console.error('FAIL ' + name + ' :: ' + e.message); process.exitCode = 1; }
}

check('تطبيع العربية وعلامات الترقيم', () => {
  assert.equal(normalizeQuestion('التَّوصيلُ للشُّون بكام؟؟'), 'التوصيل للشون بكام');
});
check('حجب الهاتف والبريد والأرقام الطويلة', () => {
  const out = redactPrivate('كلمني 01273248029 أو a@b.com ورقم 123456789012');
  assert.ok(!out.includes('01273248029') && !out.includes('a@b.com') && !out.includes('123456789012'));
});
check('تجميع الصيغ القريبة وعد العملاء', () => {
  const report = analyzeTraining(sampleCustomers(now), now);
  const delivery = report.items.find(x => x.intent === 'delivery');
  assert.ok(delivery);
  assert.equal(delivery.count, 2);
  assert.equal(report.unknowns, 3);
});
check('جمع الردود غير المفيدة والتصحيحات والتقييم السلبي', () => {
  const report = analyzeTraining(sampleCustomers(now), now);
  assert.equal(report.badReplies, 1);
  assert.equal(report.corrections, 1);
  assert.equal(report.lowRatings, 1);
  assert.equal(report.avgRating, 3);
});
check('الأولوية ترفع المتكرر الحديث المرتبط بالمتجر', () => {
  const report = analyzeTraining(sampleCustomers(now), now);
  assert.ok(report.items[0].score >= report.items.at(-1).score);
  assert.ok(['P0', 'P1', 'P2'].includes(report.items[0].level));
});
check('اقتراح نية ومسودة آمنة للسعر والتوفر', () => {
  const s = classifySuggestion('الكنكة موجودة وبكام؟');
  assert.equal(s.intent, 'price_stock');
  assert.ok(s.draft.includes('كتالوج'));
  assert.ok(!/\d+\s*جنيه/.test(s.draft));
});
check('نص Issue فيه علامة ومسودة واختبار ولا نشر تلقائي', () => {
  const body = buildIssueBody(analyzeTraining(sampleCustomers(now), now), now);
  assert.ok(body.includes('alnoor-assistant-self-dev'));
  assert.ok(body.includes('مسودة رد للمراجعة'));
  assert.ok(body.includes('chat-approved-replies.json'));
  assert.ok(body.includes('لا رد يُنشر'));
});
check('لا نصوص حساسة في التقرير', () => {
  const body = buildIssueBody(analyzeTraining([
    { assistantTraining: [
      { kind: 'sensitive', text: 'كلمة سر سرية جدا', at: now },
      { kind: 'unknown', text: 'رقمي 01273248029 عايز طلب', at: now }
    ]}
  ], now), now);
  assert.ok(!body.includes('كلمة سر سرية جدا'));
  assert.ok(!body.includes('01273248029'));
});

console.log('\nassistant report tests: ' + pass + ' pass');
if (process.exitCode) process.exit(process.exitCode);
