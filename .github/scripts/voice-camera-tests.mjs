#!/usr/bin/env node
/* فحوص مكالمة الفيديو مع مساعد المتجر — تعمل في CI بلا أسرار وبلا شبكة.
 * تحرس: الشخصية المتحركة، كاميرا العميل بإذنه، لا رسائل صوتية محفوظة،
 * مطابقة بصرية حذرة، ولينك منتج يحفظ المتجر الحالي. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const index = read('index.html');
const app = read('app-main.js');
const chat = read('chat-assistant.js');
const sw = read('sw.js');

let pass = 0, fail = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (ok ? '' : ' :: ' + String(detail).slice(0, 200)));
  ok ? pass++ : fail++;
}

/* واجهة مكالمة فيديو بشخصية، لا مجرد أزرار */
for (const id of ['noorVoiceCameraPanel', 'noorVcStage', 'noorVcVideo', 'noorVcPreview',
  'noorVcTalkBtn', 'noorVcCameraBtn', 'noorVcCaptureBtn', 'noorVcSpeakBtn', 'noorVcTimer',
  'noorVcPresenceLabel', 'noorVcTranscript', 'noorVcStatus'])
  check('عنصر مكالمة موجود: ' + id, index.includes('id="' + id + '"'));
check('شخصية SVG متحركة موجودة', index.includes('noor-vc-avatar') && index.includes('noor-vc-mouth') && index.includes('noor-vc-eye'));
check('حالات حضور: سمع/تفكير/كلام', ['listening', 'thinking', 'speaking'].every(x => index.includes('data-presence="' + x + '"') && app.includes('noorVcPresence("' + x + '"')));
check('كاميرا العميل صورة داخل صورة', index.includes('noor-vc-media') && index.includes('إنت 📷'));
check('زر مكالمة فيديو في قائمة الشات', index.includes('مكالمة فيديو') && index.includes("noorVoiceCameraOpen('voice')"));
check('زر كاميرا في قائمة الشات', index.includes("noorVoiceCameraOpen('camera')"));
/* v331: الزر الأحمر ظاهر بره في شريط الشات، مش داخل قائمة الزائد فقط */
const rowStart = index.indexOf('<div class="chat-input-row">');
const plusMenuStart = index.indexOf('id="noorChatPlusMenu"', rowStart);
const visibleBtn = index.indexOf('id="noorVideoCallBtn"', rowStart);
check('زر فيديو ظاهر بره قبل قائمة الزائد', rowStart >= 0 && visibleBtn > rowStart && visibleBtn < plusMenuStart);
check('زر فيديو الأحمر يفتح المكالمة مباشرة', index.includes('class="noor-video-call-btn" id="noorVideoCallBtn"') && index.includes("noorVoiceCameraOpen('voice')\"><svg"));
check('زر فيديو مش بيختفي بقواعد أدوات الموبايل', index.includes('#chatWindow .noor-video-call-btn{') && index.includes('display:flex!important'));
const headStart = index.indexOf('<div class="chat-header">');
const headBtn = index.indexOf('id="noorVideoCallHeadBtn"', headStart);
const messagesStart = index.indexOf('id="chatMessages"', headStart);
check('زر فيديو ظاهر في الشريط الأحمر أعلى الشات', headStart >= 0 && headBtn > headStart && headBtn < messagesStart && index.includes('class="noor-video-call-head-btn"'));
check('رفض الصلاحيات مش انقطاع نت', app.includes('noorChatSendErrorKind') && app.includes('if(noorChatSendErrorKind(error)==="network") noorChatQueueOffline(text)') && app.includes('رفض الصلاحيات أو تغيّر الجلسة مش انقطاع نت'));
check('لا خطأ إنجليزي تقني للعميل عند الإرسال', !app.includes('Missing or insufficient') && !app.includes('تعذر إرسال الرسالة: "+escapeHTML(detail)') && app.includes('الرسالة ما اتبعتتش لأن المتجر رفض حفظها'));
check('تجهيز مستند العميل وربط uid قبل الرسالة', app.includes('مستند العميل مش موجود أو uid مش مربوط') && app.includes('ownsDoc'));
check('طابور الأوفلاين مش بيحذف رسالة فشلت', app.includes('const sent=await window.sendMessage()') && app.includes('if(!sent) break;'));

/* صوت حي اختياري، بلا رسائل صوتية محفوظة */
check('تعرف صوت عربي', app.includes('SpeechRecognition') && app.includes('rec.lang="ar-EG"'));
check('رد صوتي عربي اختياري', app.includes('speechSynthesis') && app.includes('u.lang=(voice&&voice.lang)||"ar-EG"') && app.includes('noorVoiceCameraToggleSpeak'));
check('أفضل صوت عربي طبيعي متاح', app.includes('noorVcVoiceScore') && app.includes('natural|neural') && app.includes('ar-eg') && app.includes('voiceschanged'));
check('نطق على جمل بمعدل طبيعي', app.includes('noorVcSpeechChunks') && app.includes('u.rate=0.98'));
check('رد فوري بلا تأخير مصطنع', app.includes('setTimeout(r, 40)') && !app.includes('Math.min(900, 300+'));
check('كاش بحث النت وتوازي اللغات', chat.includes('wikiCache') && chat.includes('Promise.any'));
check('لا تسجيل صوتي في كود المكالمة', !/MediaRecorder/.test(app.slice(app.indexOf('محادثة صوتية حية + كاميرا'), app.indexOf('window.noorInlineChatSend'))));
check('لا صوت محفوظ في المساعد (الرد الصوتي الاختياري مسموح)', !/MediaRecorder/.test(chat));
check('الكاميرا بإذن العميل فقط', app.includes('getUserMedia({video:') && index.includes('لا تعمل إلا بإذنك'));
check('إيقاف الكاميرا والميكروفون عند الإنهاء', app.includes('getTracks().forEach') && app.includes('noorVoiceCameraClose'));

/* مطابقة منتج حذرة من المتجر الحالي فقط */
check('بصمة صورة محلية', app.includes('noorImageFingerprintFromCanvas') && app.includes('noorVisualProductMatches'));
check('كتالوج المتجر الحالي فقط', app.includes('noorCatalog()') && app.includes('activeStoreId'));
check('عتبة مطابقة قوية حذرة', chat.includes('top.score >= 0.90'));
check('مطابقة ضعيفة تسأل ولا تؤكد', chat.includes('مش متأكد') && chat.includes('هي واحدة من دول'));
check('وريهاني يبعت بطاقة ولينك', chat.includes('showProductAnswer') && chat.includes('لينك المنتج'));
check('لينك المنتج يحفظ المتجر ويشيل وضع الشات', app.includes('base.searchParams.delete("view")') && app.includes('productUrl:(id)'));

/* إصدارات متسقة */
const build = (index.match(/NOOR_BUILD="([^"]+)"/) || [])[1];
check('إصدار البناء موجود', !!build, build);
check('إصدار service worker مطابق', sw.includes('const VERSION = "' + build + '"'));
check('إصدار app-main في الصفحة', /app-main\.js\?v=\d+/.test(index));

console.log(`\nvoice-camera: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
