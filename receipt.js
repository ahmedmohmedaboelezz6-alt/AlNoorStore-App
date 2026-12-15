/* فاتورة الطلب: بتتفتح من طلبات العميل نفسه بس، ومفيش مستند عام ولا قراءة جديدة. */
(function () {
  'use strict';
  const CSS = `
  #noorReceiptModal{position:fixed;inset:0;z-index:120000;display:none;background:rgba(10,14,24,.72);padding:14px;overflow:auto}
  #noorReceiptModal.open{display:block}
  .noor-receipt{max-width:520px;margin:0 auto;background:#fffdf8;color:#1f2430;border-radius:18px;padding:18px 16px 22px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:inherit}
  .noor-receipt-head{display:flex;align-items:center;gap:12px;border-bottom:2px dashed #d9cdb8;padding-bottom:12px}
  .noor-receipt-logo{width:54px;height:54px;border-radius:14px;object-fit:cover;background:#f3ece0}
  .noor-receipt-head strong{display:block;font-size:17px}
  .noor-receipt-head small{color:#6b7280;font-size:11px}
  .noor-receipt-meta{display:flex;justify-content:space-between;gap:10px;margin:12px 0;font-size:12px;color:#4b5563}
  .noor-receipt-meta b{display:block;color:#111827;font-size:13px}
  .noor-receipt-lines{width:100%;border-collapse:collapse;margin:8px 0 4px;font-size:12.5px}
  .noor-receipt-lines th{text-align:right;color:#6b7280;font-weight:700;padding:6px 4px;border-bottom:1px solid #e5e7eb}
  .noor-receipt-lines td{padding:7px 4px;border-bottom:1px solid #f1f5f9;vertical-align:top}
  .noor-receipt-lines td.num{white-space:nowrap;text-align:left}
  .noor-receipt-variant{color:#6b7280;font-size:11px}
  .noor-receipt-sum{margin-top:10px;font-size:13px}
  .noor-receipt-sum div{display:flex;justify-content:space-between;padding:4px 0}
  .noor-receipt-sum .grand{border-top:2px dashed #d9cdb8;margin-top:6px;padding-top:8px;font-size:16px;font-weight:900}
  .noor-receipt-foot{margin-top:14px;border-top:1px solid #ece3d5;padding-top:10px;font-size:11px;color:#6b7280;line-height:1.9}
  .noor-receipt-actions{max-width:520px;margin:12px auto 0;display:flex;gap:8px;justify-content:center}
  .noor-receipt-actions button{border:0;border-radius:12px;padding:11px 16px;font:inherit;font-weight:800;cursor:pointer}
  .noor-receipt-print{background:#f59e0b;color:#1b1205}
  .noor-receipt-close{background:#1f2937;color:#fff}
  @media print{
    body.noor-printing > *{display:none!important}
    body.noor-printing #noorReceiptModal{display:block!important;position:static;background:#fff;padding:0}
    body.noor-printing .noor-receipt{box-shadow:none;border-radius:0;max-width:none}
    body.noor-printing .noor-receipt-actions{display:none!important}
  }`;
  function inject() {
    if (document.getElementById('noorReceiptStyle')) return;
    const st = document.createElement('style'); st.id = 'noorReceiptStyle'; st.textContent = CSS; document.head.appendChild(st);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function render(order, ctx) {
    ctx = ctx || {};
    const money = ctx.money || (n => String(n));
    const date = ctx.date || (() => '');
    const items = Array.isArray(order.items) ? order.items : [];
    const rows = items.map(it => {
      const qty = Number(it.quantity || it.qty || 1);
      const price = Number(it.price || 0);
      const variant = [it.color ? 'اللون: ' + it.color : '', it.size ? 'المقاس: ' + it.size : ''].filter(Boolean).join(' · ');
      return '<tr><td>' + esc(it.name || 'منتج') + (variant ? '<div class="noor-receipt-variant">' + esc(variant) + '</div>' : '') + '</td>'
        + '<td class="num">' + qty + '</td><td class="num">' + esc(money(price)) + '</td><td class="num">' + esc(money(price * qty)) + '</td></tr>';
    }).join('');
    const shipping = Number(order.shippingFee || 0);
    const discount = Number(order.discount || 0);
    const total = Number(order.total || 0);
    const payLabel = order.paymentMethod === 'vodafone_cash' ? 'تحويل فودافون كاش' : (order.paymentMethod === 'card' ? 'بطاقة' : 'الدفع عند الاستلام');
    const logo = ctx.logo ? '<img class="noor-receipt-logo" src="' + esc(ctx.logo) + '" alt="">' : '';
    return '<div class="noor-receipt" role="document">'
      + '<div class="noor-receipt-head">' + logo + '<div><strong>' + esc(ctx.storeName || 'متجر النور') + '</strong><small>فاتورة طلب</small></div></div>'
      + '<div class="noor-receipt-meta"><div>رقم الطلب<b>' + esc(order.id) + '</b></div><div>التاريخ<b>' + esc(date(order.createdAt)) + '</b></div></div>'
      + '<div class="noor-receipt-meta"><div>العميل<b>' + esc(order.customerName || ctx.customerName || '—') + '</b></div><div>التليفون<b>' + esc(order.customerPhone || '—') + '</b></div></div>'
      + (order.customerAddress ? '<div class="noor-receipt-variant" style="margin-bottom:8px">' + esc(order.customerAddress) + '</div>' : '')
      + '<table class="noor-receipt-lines"><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4">لا توجد أصناف</td></tr>') + '</tbody></table>'
      + '<div class="noor-receipt-sum"><div><span>الشحن</span><span>' + esc(shipping ? money(shipping) : 'مجاني') + '</span></div>'
      + (discount ? '<div><span>خصم</span><span>-' + esc(money(discount)) + '</span></div>' : '')
      + '<div class="grand"><span>الإجمالي</span><span>' + esc(money(total)) + '</span></div></div>'
      + '<div class="noor-receipt-foot">طريقة الدفع: ' + esc(payLabel) + '<br>حالة الطلب: ' + esc(ctx.statusLabel || order.status || '') + '<br>الفاتورة دي متاحة من حسابك اللي عملت بيه الطلب.</div>'
      + '</div>';
  }

  function open(order, ctx) {
    inject();
    let host = document.getElementById('noorReceiptModal');
    if (!host) {
      host = document.createElement('div'); host.id = 'noorReceiptModal';
      document.body.appendChild(host);
      host.addEventListener('click', ev => { if (ev.target === host) close(); });
    }
    host.innerHTML = render(order, ctx)
      + '<div class="noor-receipt-actions"><button type="button" class="noor-receipt-print">طباعة / حفظ PDF</button><button type="button" class="noor-receipt-close">إغلاق</button></div>';
    host.querySelector('.noor-receipt-print').addEventListener('click', () => { document.body.classList.add('noor-printing'); window.print(); setTimeout(() => document.body.classList.remove('noor-printing'), 800); });
    host.querySelector('.noor-receipt-close').addEventListener('click', close);
    host.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    const host = document.getElementById('noorReceiptModal');
    if (host) { host.classList.remove('open'); host.innerHTML = ''; }
    document.body.style.overflow = '';
  }
  window.NoorReceipt = { render, open, close, _css: CSS };
})();
