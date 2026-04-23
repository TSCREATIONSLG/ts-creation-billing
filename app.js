const STORAGE_KEY = "ts-creation-billing-draft-v3";
const SALES_KEY = "ts-creation-sales-v2";
const LOGO_FILE = "ChatGPT Image Apr 23, 2026, 08_37_45 PM.png";
const SIGNATURE_FILE = "Signature.png";
const UPI_QR_FILE = "QR.png";
const BANK_DETAILS = {
  bankName: "Bandhan Bank",
  accountName: "Tapas Sikdar",
  accountNumber: "20200086442281",
  ifsc: "BDBL0001251",
};

const state = {
  items: [],
  sales: [],
  editingSaleId: null,
};

const els = {
  shopName: document.getElementById("shopName"),
  shopPhone: document.getElementById("shopPhone"),
  shopAddress: document.getElementById("shopAddress"),
  invoiceNo: document.getElementById("invoiceNo"),
  invoiceDate: document.getElementById("invoiceDate"),
  customerName: document.getElementById("customerName"),
  customerPhone: document.getElementById("customerPhone"),
  itemName: document.getElementById("itemName"),
  itemQty: document.getElementById("itemQty"),
  itemPrice: document.getElementById("itemPrice"),
  discount: document.getElementById("discount"),
  paid: document.getElementById("paid"),
  paymentMethod: document.getElementById("paymentMethod"),
  invoiceNote: document.getElementById("invoiceNote"),
  historySearch: document.getElementById("historySearch"),
  itemsBody: document.getElementById("itemsBody"),
  emptyState: document.getElementById("emptyState"),
  previewText: document.getElementById("previewText"),
  subtotalValue: document.getElementById("subtotalValue"),
  discountValue: document.getElementById("discountValue"),
  grandTotalValue: document.getElementById("grandTotalValue"),
  dueValue: document.getElementById("dueValue"),
  appStatus: document.getElementById("appStatus"),
  salesHistory: document.getElementById("salesHistory"),
  addItemBtn: document.getElementById("addItemBtn"),
  newBillBtn: document.getElementById("newBillBtn"),
  premiumPdfBtn: document.getElementById("premiumPdfBtn"),
  saveDraftBtn: document.getElementById("saveDraftBtn"),
  saveSaleBtn: document.getElementById("saveSaleBtn"),
  downloadHtmlBtn: document.getElementById("downloadHtmlBtn"),
  downloadJsonBtn: document.getElementById("downloadJsonBtn"),
  copyPreviewBtn: document.getElementById("copyPreviewBtn"),
};

function nowLocalValue() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

function makeInvoiceNo() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const serial = String(Math.floor(Math.random() * 9000) + 1000);
  return `INV-${y}${m}${d}-${serial}`;
}

function uid() {
  return `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

function money(value) {
  return `Rs ${Number(value || 0).toFixed(2)}`;
}

function qtyText(value) {
  const n = Number(value || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.00$/, "");
}

function inputNumber(el) {
  return Number.parseFloat(el.value) || 0;
}

function numberToWords(value) {
  const ones = [
    "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
    "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function belowThousand(num) {
    let words = "";
    if (num >= 100) {
      words += `${ones[Math.floor(num / 100)]} Hundred `;
      num %= 100;
    }
    if (num >= 20) {
      words += `${tens[Math.floor(num / 10)]} `;
      num %= 10;
    }
    if (num > 0) {
      words += `${ones[num]} `;
    }
    return words.trim();
  }

  const integerPart = Math.floor(Number(value) || 0);
  const decimalPart = Math.round(((Number(value) || 0) - integerPart) * 100);

  if (integerPart === 0) {
    return decimalPart > 0 ? `Zero Rupees and ${decimalPart}/100 Only` : "Zero Rupees Only";
  }

  const parts = [];
  const crore = Math.floor(integerPart / 10000000);
  const lakh = Math.floor((integerPart % 10000000) / 100000);
  const thousand = Math.floor((integerPart % 100000) / 1000);
  const remainder = integerPart % 1000;

  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowThousand(lakh)} Lakh`);
  if (thousand) parts.push(`${belowThousand(thousand)} Thousand`);
  if (remainder) parts.push(belowThousand(remainder));

  const words = `${parts.join(" ")} Rupees`.replace(/\s+/g, " ").trim();
  return decimalPart > 0 ? `${words} and ${decimalPart}/100 Only` : `${words} Only`;
}

function saveJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function loadJson(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function currentPayload() {
  const subtotal = state.items.reduce((sum, item) => sum + item.total, 0);
  const discount = Math.max(inputNumber(els.discount), 0);
  const paid = Math.max(inputNumber(els.paid), 0);
  const discountAmount = Math.min(discount, subtotal);
  const grandTotal = Math.max(subtotal - discountAmount, 0);
  const due = Math.max(grandTotal - paid, 0);

  return {
    id: state.editingSaleId || uid(),
    shop: {
      name: els.shopName.value.trim(),
      phone: els.shopPhone.value.trim(),
      address: els.shopAddress.value.trim(),
    },
    invoiceNo: els.invoiceNo.value.trim() || makeInvoiceNo(),
    invoiceDate: els.invoiceDate.value || nowLocalValue(),
    customer: {
      name: els.customerName.value.trim(),
      phone: els.customerPhone.value.trim(),
    },
    items: state.items,
    totals: {
      subtotal,
      discount: discountAmount,
      tax: 0,
      grandTotal,
      paid,
      due,
    },
    paymentMethod: els.paymentMethod.value.trim(),
    note: els.invoiceNote.value.trim(),
  };
}

function renderItems() {
  els.itemsBody.innerHTML = "";
  if (!state.items.length) {
    els.emptyState.hidden = false;
    return;
  }

  els.emptyState.hidden = true;
  state.items.forEach((item, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td data-label="Item">${escapeHtml(item.name)}</td>
      <td data-label="Qty">${qtyText(item.qty)}</td>
      <td data-label="Price">${money(item.price)}</td>
      <td data-label="Total">${money(item.total)}</td>
      <td data-label="Action"><button class="delete-btn" type="button" data-item-index="${index}">Remove</button></td>
    `;
    els.itemsBody.appendChild(row);
  });

  document.querySelectorAll("[data-item-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.items.splice(Number(btn.dataset.itemIndex), 1);
      renderAll();
    });
  });
}

function renderSalesHistory() {
  const query = els.historySearch.value.trim().toLowerCase();
  const filteredSales = state.sales
    .slice()
    .sort((a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate))
    .filter((sale) => {
      if (!query) return true;
      return [
        sale.invoiceNo,
        sale.customer.name,
        sale.customer.phone,
        sale.invoiceDate,
      ].some((value) => String(value || "").toLowerCase().includes(query));
    })
    .slice(0, 12);

  if (!filteredSales.length) {
    els.salesHistory.innerHTML = '<div class="history-empty">No saved bill yet.</div>';
    return;
  }

  els.salesHistory.innerHTML = filteredSales
    .map(
      (sale) => `
        <div class="history-row">
          <button class="history-item" type="button" data-sale-load="${sale.id}">
            <strong>${escapeHtml(sale.invoiceNo)}</strong>
            <span>${escapeHtml(sale.customer.name || "Walk-in Customer")}</span>
            <small>${money(sale.totals.grandTotal)} | ${formatDate(sale.invoiceDate)}</small>
          </button>
          <button class="icon-btn small-btn" type="button" data-sale-delete="${sale.id}" aria-label="Delete bill">Del</button>
        </div>
      `,
    )
    .join("");

  document.querySelectorAll("[data-sale-load]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sale = state.sales.find((entry) => entry.id === btn.dataset.saleLoad);
      if (sale) loadSaleIntoDraft(sale);
    });
  });

  document.querySelectorAll("[data-sale-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.sales = state.sales.filter((entry) => entry.id !== btn.dataset.saleDelete);
      saveJson(SALES_KEY, state.sales);
      if (state.editingSaleId === btn.dataset.saleDelete) {
        state.editingSaleId = null;
      }
      els.appStatus.textContent = "Bill history updated.";
      renderAll();
    });
  });
}

function previewText(payload) {
  const lines = [
    payload.shop.name.toUpperCase(),
    payload.shop.address,
    `Phone: ${payload.shop.phone}`,
    "--------------------------------------------",
    `Invoice: ${payload.invoiceNo}`,
    `Date: ${formatDate(payload.invoiceDate)}`,
    `Customer: ${payload.customer.name || "Walk-in Customer"}`,
    `Phone: ${payload.customer.phone || "-"}`,
    "--------------------------------------------",
    "Item                   Qty   Price    Total",
    "--------------------------------------------",
  ];

  payload.items.forEach((item) => {
    const itemName = item.name.slice(0, 20).padEnd(20, " ");
    const qty = qtyText(item.qty).padStart(5, " ");
    const price = Number(item.price).toFixed(2).padStart(8, " ");
    const total = Number(item.total).toFixed(2).padStart(8, " ");
    lines.push(`${itemName}${qty}${price}${total}`);
  });

  lines.push("--------------------------------------------");
  lines.push(`Subtotal:${Number(payload.totals.subtotal).toFixed(2).padStart(31, " ")}`);
  lines.push(`Discount:${Number(payload.totals.discount).toFixed(2).padStart(30, " ")}`);
  lines.push(`Grand Total:${Number(payload.totals.grandTotal).toFixed(2).padStart(27, " ")}`);
  lines.push(`Paid:${Number(payload.totals.paid).toFixed(2).padStart(34, " ")}`);
  lines.push(`Due:${Number(payload.totals.due).toFixed(2).padStart(35, " ")}`);
  lines.push(`Payment:${String(payload.paymentMethod || "-").padStart(31, " ")}`);
  lines.push("--------------------------------------------");
  lines.push(`In Words: ${numberToWords(payload.totals.grandTotal)}`);
  lines.push("--------------------------------------------");
  if (payload.note) {
    lines.push(`Note: ${payload.note}`);
    lines.push("--------------------------------------------");
  }
  lines.push("Thank you for shopping with us!");
  return lines.join("\n");
}

function renderAll() {
  const payload = currentPayload();
  renderItems();
  renderSalesHistory();
  els.subtotalValue.textContent = money(payload.totals.subtotal);
  els.discountValue.textContent = money(payload.totals.discount);
  els.grandTotalValue.textContent = money(payload.totals.grandTotal);
  els.dueValue.textContent = money(payload.totals.due);
  els.previewText.textContent = previewText(payload);
}

function addItem() {
  const name = els.itemName.value.trim();
  const qty = Number.parseFloat(els.itemQty.value);
  const price = Number.parseFloat(els.itemPrice.value);

  if (!name) {
    alert("Item name din.");
    return;
  }
  if (!(qty > 0) || !(price >= 0)) {
    alert("Qty ar price thik moto din.");
    return;
  }

  state.items.push({ name, qty, price, total: qty * price });
  els.itemName.value = "";
  els.itemQty.value = "1";
  els.itemPrice.value = "0";
  els.appStatus.textContent = state.editingSaleId ? "Bill edit mode active." : "Draft updated.";
  renderAll();
}

function saveDraft() {
  saveJson(STORAGE_KEY, {
    ...currentPayload(),
    items: state.items,
    editingSaleId: state.editingSaleId,
  });
  els.appStatus.textContent = "Draft browser e save hoye geche.";
}

function saveBill() {
  const payload = currentPayload();
  if (!payload.items.length) {
    alert("Bill save korar age item add korun.");
    return;
  }

  const existingIndex = state.sales.findIndex((entry) => entry.id === payload.id);
  if (existingIndex >= 0) {
    state.sales[existingIndex] = payload;
    els.appStatus.textContent = "Bill updated.";
  } else {
    state.sales.unshift(payload);
    els.appStatus.textContent = "New bill saved.";
  }

  state.editingSaleId = payload.id;
  saveJson(SALES_KEY, state.sales);
  saveDraft();
  renderAll();
}

function loadSaleIntoDraft(sale) {
  state.editingSaleId = sale.id;
  els.shopName.value = sale.shop.name;
  els.shopPhone.value = sale.shop.phone;
  els.shopAddress.value = sale.shop.address;
  els.invoiceNo.value = sale.invoiceNo;
  els.invoiceDate.value = sale.invoiceDate;
  els.customerName.value = sale.customer.name;
  els.customerPhone.value = sale.customer.phone;
  els.discount.value = sale.totals.discount;
  els.paid.value = sale.totals.paid;
  els.paymentMethod.value = sale.paymentMethod || "Cash / UPI / Bank Transfer";
  els.invoiceNote.value = sale.note || "";
  state.items = sale.items.map((item) => ({ ...item }));
  els.appStatus.textContent = "Old bill loaded. Edit kore Save Bill din.";
  renderAll();
}

function resetBill() {
  state.items = [];
  state.editingSaleId = null;
  els.invoiceNo.value = makeInvoiceNo();
  els.invoiceDate.value = nowLocalValue();
  els.customerName.value = "";
  els.customerPhone.value = "";
  els.discount.value = "0";
  els.paid.value = "0";
  els.paymentMethod.value = "Cash / UPI / Bank Transfer";
  els.invoiceNote.value = "";
  els.itemName.value = "";
  els.itemQty.value = "1";
  els.itemPrice.value = "0";
  els.appStatus.textContent = "New bill created.";
  renderAll();
}

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function invoiceHtml(payload) {
  const rows = payload.items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td class="num">${qtyText(item.qty)}</td>
          <td class="num">${money(item.price)}</td>
          <td class="num">${money(item.total)}</td>
        </tr>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(payload.invoiceNo)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; background: #dce4ee; color: #111827; }
    .sheet { width: 210mm; max-width: 210mm; min-height: 297mm; margin: 0 auto; background: #ffffff; border: 1px solid #d8e0ea; box-shadow: 0 18px 50px rgba(8, 19, 31, 0.12); }
    .topbar { height: 12px; background: linear-gradient(90deg, #47c8da, #f6d30a); }
    .invoice { padding: 14mm 12mm; }
    .brandline { display: flex; justify-content: space-between; gap: 18px; align-items: flex-start; }
    .brandbox { display: flex; align-items: center; gap: 18px; }
    .logo { width: 108px; height: 108px; border-radius: 50%; object-fit: cover; display: block; }
    h1 { margin: 0; font-size: 30px; }
    .subtitle { margin-top: 8px; color: #667085; line-height: 1.6; }
    .invoice-meta { padding: 16px 18px; min-width: 240px; background: #0d1827; color: #fff; border-radius: 8px; line-height: 1.7; }
    .bill-grid { display: grid; grid-template-columns: 1.1fr .9fr; gap: 18px; margin-top: 28px; }
    .card { padding: 18px; border: 1px solid #d8e0ea; border-radius: 8px; background: #f8fafc; }
    .card h3 { margin: 0 0 10px; font-size: 13px; text-transform: uppercase; color: #475467; }
    .payment-grid { display: grid; grid-template-columns: 1.1fr .9fr; gap: 18px; margin-top: 22px; align-items: start; }
    .bank-card, .scan-card { padding: 18px; border: 1px solid #d8e0ea; border-radius: 8px; background: #ffffff; }
    .bank-card h3, .scan-card h3 { margin: 0 0 12px; font-size: 13px; text-transform: uppercase; color: #475467; }
    .bank-lines { line-height: 1.8; color: #344054; }
    .qr { width: 180px; max-width: 100%; border: 1px solid #e5e7eb; border-radius: 8px; display: block; background: #fff; }
    .signature { width: 220px; max-width: 100%; display: block; margin: 14px 0 10px auto; }
    .signature-label { margin-top: 8px; text-align: right; color: #667085; font-size: 13px; }
    .image-fallback { display: none; padding: 18px; border: 1px dashed #cbd5e1; border-radius: 8px; color: #667085; font-size: 13px; text-align: center; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { padding: 12px 10px; border-bottom: 1px solid #e5e7eb; text-align: left; }
    th { background: #0d1827; color: #fff; font-size: 13px; }
    .num { text-align: right; }
    .totals { width: 360px; margin-left: auto; margin-top: 24px; padding: 18px; background: linear-gradient(180deg, #0d1827, #16273e); color: #fff; border-radius: 8px; }
    .totals div { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
    .totals div:last-child { border-bottom: 0; }
    .grand { color: #fff4a8; font-size: 22px; font-weight: 700; }
    .footer { margin-top: 24px; display: flex; justify-content: space-between; gap: 20px; color: #667085; font-size: 13px; }
    .sign { min-width: 180px; text-align: center; padding-top: 32px; border-top: 1px solid #cbd5e1; }
    .note { margin-top: 18px; padding: 14px 16px; background: #f8fafc; border: 1px solid #d8e0ea; border-radius: 8px; color: #344054; }
    .words { margin-top: 18px; padding: 14px 16px; background: #fff9db; border: 1px solid #f4e28a; border-radius: 8px; color: #5b4a00; }
    @page { size: A4; margin: 0; }
    @media print { body { background: #fff; } .sheet { margin: 0; border: 0; box-shadow: none; width: 210mm; max-width: 210mm; min-height: 297mm; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="topbar"></div>
    <main class="invoice">
      <section class="brandline">
        <div class="brandbox">
          <img class="logo" src="${LOGO_FILE}" alt="TS CREATION logo">
          <div>
            <h1>${escapeHtml(payload.shop.name)}</h1>
            <div class="subtitle">${escapeHtml(payload.shop.address)}<br>Phone: ${escapeHtml(payload.shop.phone)}</div>
          </div>
        </div>
        <div class="invoice-meta">
          <strong>INVOICE</strong><br>
          No: ${escapeHtml(payload.invoiceNo)}<br>
          Date: ${escapeHtml(formatDate(payload.invoiceDate))}
        </div>
      </section>

      <section class="bill-grid">
        <div class="card">
          <h3>Bill To</h3>
          <strong>${escapeHtml(payload.customer.name || "Walk-in Customer")}</strong><br>
          ${escapeHtml(payload.customer.phone || "-")}
        </div>
        <div class="card">
          <h3>Payment</h3>
          Method: ${escapeHtml(payload.paymentMethod || "-")}<br>
          Paid: ${money(payload.totals.paid)}<br>
          Due: ${money(payload.totals.due)}<br>
          Tax: Rs 0.00
        </div>
      </section>

      <table>
        <thead>
          <tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Total</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <section class="totals">
        <div><span>Subtotal</span><strong>${money(payload.totals.subtotal)}</strong></div>
        <div><span>Discount</span><strong>${money(payload.totals.discount)}</strong></div>
        <div class="grand"><span>Grand Total</span><span>${money(payload.totals.grandTotal)}</span></div>
        <div><span>Paid</span><strong>${money(payload.totals.paid)}</strong></div>
        <div><span>Due</span><strong>${money(payload.totals.due)}</strong></div>
      </section>

      <section class="words"><strong>Rupees In Words:</strong> ${escapeHtml(numberToWords(payload.totals.grandTotal))}</section>

      <section class="payment-grid">
        <div class="bank-card">
          <h3>Bank Details</h3>
          <div class="bank-lines">
            Bank Name: ${escapeHtml(BANK_DETAILS.bankName)}<br>
            Name: ${escapeHtml(BANK_DETAILS.accountName)}<br>
            A/C: ${escapeHtml(BANK_DETAILS.accountNumber)}<br>
            IFSC: ${escapeHtml(BANK_DETAILS.ifsc)}
          </div>
        </div>
        <div class="scan-card">
          <h3>UPI QR</h3>
          <img class="qr" src="${UPI_QR_FILE}" alt="UPI QR Code" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
          <div class="image-fallback">Place <strong>${UPI_QR_FILE}</strong> in this folder to show QR.</div>
          <img class="signature" src="${SIGNATURE_FILE}" alt="Signature" onerror="this.style.display='none'; this.nextElementSibling.style.display='none';">
          <div class="signature-label">Authorized Signature</div>
        </div>
      </section>

      ${payload.note ? `<section class="note"><strong>Note:</strong> ${escapeHtml(payload.note)}</section>` : ""}

      <section class="footer">
        <div>Thanks for choosing ${escapeHtml(payload.shop.name)}.</div>
      </section>
    </main>
  </div>
</body>
</html>`;
}

function openPremiumInvoice() {
  const payload = currentPayload();
  const invoiceWindow = window.open("", "_blank");
  if (!invoiceWindow) {
    alert("Popup blocked. Browser setting e allow korun.");
    return;
  }
  invoiceWindow.document.open();
  invoiceWindow.document.write(invoiceHtml(payload));
  invoiceWindow.document.close();
  invoiceWindow.focus();
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleString();
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function copyPreview() {
  try {
    await navigator.clipboard.writeText(els.previewText.textContent);
    els.appStatus.textContent = "Preview copied.";
  } catch {
    els.appStatus.textContent = "Copy korte parlam na.";
  }
}

function loadLocal() {
  const draft = loadJson(STORAGE_KEY, null);
  state.sales = loadJson(SALES_KEY, []);

  if (!draft) {
    els.invoiceNo.value = makeInvoiceNo();
    els.invoiceDate.value = nowLocalValue();
    return;
  }

  els.shopName.value = draft.shop?.name || "TS CREATION";
  els.shopPhone.value = draft.shop?.phone || "+91 7001306324";
  els.shopAddress.value = draft.shop?.address || "South Shantinagar, Siliguri - 734004";
  els.invoiceNo.value = draft.invoiceNo || makeInvoiceNo();
  els.invoiceDate.value = draft.invoiceDate || nowLocalValue();
  els.customerName.value = draft.customer?.name || "";
  els.customerPhone.value = draft.customer?.phone || "";
  els.discount.value = draft.totals?.discount || 0;
  els.paid.value = draft.totals?.paid || 0;
  els.paymentMethod.value = draft.paymentMethod || "Cash / UPI / Bank Transfer";
  els.invoiceNote.value = draft.note || "";
  state.items = Array.isArray(draft.items) ? draft.items : [];
  state.editingSaleId = draft.editingSaleId || null;
}

function wireEvents() {
  els.addItemBtn.addEventListener("click", addItem);
  els.newBillBtn.addEventListener("click", resetBill);
  els.premiumPdfBtn.addEventListener("click", openPremiumInvoice);
  els.saveDraftBtn.addEventListener("click", saveDraft);
  els.saveSaleBtn.addEventListener("click", saveBill);
  els.downloadJsonBtn.addEventListener("click", () => {
    downloadFile(`${currentPayload().invoiceNo}.json`, JSON.stringify(currentPayload(), null, 2), "application/json");
  });
  els.downloadHtmlBtn.addEventListener("click", () => {
    downloadFile(`${currentPayload().invoiceNo}.html`, invoiceHtml(currentPayload()), "text/html");
  });
  els.copyPreviewBtn.addEventListener("click", copyPreview);

  [
    els.shopName,
    els.shopPhone,
    els.shopAddress,
    els.invoiceNo,
    els.invoiceDate,
    els.customerName,
    els.customerPhone,
    els.discount,
    els.paid,
    els.paymentMethod,
    els.invoiceNote,
    els.historySearch,
  ].forEach((el) => el.addEventListener("input", renderAll));

  [els.itemName, els.itemQty, els.itemPrice].forEach((el) => {
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        addItem();
      }
    });
  });
}

function init() {
  loadLocal();
  wireEvents();
  renderAll();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();
