const DPI = 300;
const CM_TO_PX = DPI / 2.54;
function cmToPx(cm) { return Math.round(cm * CM_TO_PX); }

/* Language Switcher (Lang = 'km' | 'en') */
let currentLang = localStorage.getItem('app_lang') || 'km';
const I18N = {
  km: {
    appTitle: 'ស្ទូឌីយោព្រីន និងកែរូបថតឆ្លាតវៃ',
    installBtn: '📲 ដំឡើងកម្មវិធី (Install)',
    tabScan: '១. ស្កេន Magic Pro',
    tabId: '២. កាត់តរូបកាត & អាវធំ Pro',
    tabPrint: '៣. ផ្ទាំងព្រីន 15×10 cm',
    tabIdCard: '៤. ព្រីនអត្តសញ្ញាណប័ណ្ណ A4',
    tabOcr: '៥. OCR អានអក្សរខ្មែរ',
    tabPdf: '៦. ផ្គុំ & បំបែក PDF',
    scanUpload: '+ បញ្ចូលរូបថតឯកសារ',
    scanFilterTitle: 'តម្រងស្កេន (ScanFilter)',
    aspectLockLabel: 'ខ្នាតក្រដាស (AspectLock)'
  },
  en: {
    appTitle: 'Smart AI Print & Photo Studio',
    installBtn: '📲 Install App',
    tabScan: '1. Magic Pro Scanner',
    tabId: '2. ID Photo & Suits Pro',
    tabPrint: '3. 15×10 cm Print Sheet',
    tabIdCard: '4. ID Card A4 Print',
    tabOcr: '5. Khmer/Eng OCR',
    tabPdf: '6. Merge & Split PDF',
    scanUpload: '+ Upload Document Photo',
    scanFilterTitle: 'Scan Filter Mode',
    aspectLockLabel: 'Aspect Ratio Lock'
  }
};

function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('app_lang', lang);
  const dict = I18N[lang] || I18N.km;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
}

document.getElementById('btnLangToggle').addEventListener('click', () => {
  applyLanguage(currentLang === 'km' ? 'en' : 'km');
});
applyLanguage(currentLang);

/* Shared DocumentItem Store */
window.DocumentStore = [];
function createDocumentItem({ name, dataUrl, width, height, source = 'scanner' }) {
  const item = {
    id: 'doc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    name: name || `Scan_${window.DocumentStore.length + 1}`,
    dataUrl, width, height, source, createdAt: Date.now()
  };
  window.DocumentStore.push(item);
  return item;
}

/* PWA Service Worker & Install Prompt */
let deferredInstallPrompt = null;
const btnInstallApp = document.getElementById('btnInstallApp');

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnInstallApp.classList.add('pulse');
  btnInstallApp.textContent = currentLang === 'en' ? '📲 Install App Now!' : '📲 ដំឡើង App ឥឡូវនេះ!';
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  btnInstallApp.classList.remove('pulse');
  btnInstallApp.textContent = currentLang === 'en' ? '✅ Installed' : '✅ បានដំឡើងរួចហើយ';
});

btnInstallApp.addEventListener('click', async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') deferredInstallPrompt = null;
    return;
  }
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const body = document.getElementById('installModalBody');
  body.innerHTML = isIOS
    ? `<p>នៅលើ <strong>iPhone / iPad (Safari)</strong>៖</p>
       <ol><li>ចុច <strong>Share (⬆️)</strong> ខាងក្រោម</li><li>ចុច <strong>"Add to Home Screen"</strong></li><li>ចុច <strong>Add</strong></li></ol>`
    : `<p>របៀបដំឡើង App៖</p>
       <ul>
         <li><strong>លើកុំព្យូទ័រ (Chrome/Edge)៖</strong> ចុចរូប <strong>Install (🖥️⬇️)</strong> នៅខាងស្តាំរបារ Address URL ខាងលើ។</li>
         <li><strong>លើ Android (Chrome)៖</strong> ចុចម៉ឺនុយ <code>⋮</code> -> <strong>Install app / Add to Home screen</strong>។</li>
       </ul>`;
  document.getElementById('installModal').classList.add('show');
});

document.getElementById('btnCloseInstallModal').addEventListener('click', () => {
  document.getElementById('installModal').classList.remove('show');
});

/* Tabs */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

function switchToTab(tabId) {
  const btn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
  if (btn) btn.click();
}

function downloadCanvas(canvas, filename, mime = 'image/png', quality = 0.96) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL(mime, quality);
  link.click();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

/* ============================================================================
   PRINT SETUP MODAL & MOBILE-SAFE PRINTING (ANDROID / iOS / PC)
   ============================================================================ */
const PAPER_SPECS = {
  a4: { wMm: 210, hMm: 297, label: 'A4' },
  '4r': { wMm: 100, hMm: 150, label: '4R (10×15 cm)' },
  a5: { wMm: 148, hMm: 210, label: 'A5' },
  letter: { wMm: 215.9, hMm: 279.4, label: 'Letter' }
};

const pmState = { img: null };

function getPmPaperDimsMm() {
  const paper = document.getElementById('pmPaperSize').value;
  const orient = document.getElementById('pmOrientation').value;
  const spec = PAPER_SPECS[paper] || PAPER_SPECS.a4;
  return orient === 'landscape'
    ? { wMm: spec.hMm, hMm: spec.wMm, label: spec.label }
    : { wMm: spec.wMm, hMm: spec.hMm, label: spec.label };
}

function renderPrintComposedCanvas(targetCanvas, pxPerMm) {
  const { wMm, hMm, label } = getPmPaperDimsMm();
  const marginMm = parseFloat(document.getElementById('pmMargin').value) || 0;
  const fitMode = document.getElementById('pmFitMode').value;
  const isGray = document.getElementById('pmColorMode').value === 'gray';

  const cw = Math.round(wMm * pxPerMm);
  const ch = Math.round(hMm * pxPerMm);
  targetCanvas.width = cw;
  targetCanvas.height = ch;

  const ctx = targetCanvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);

  if (pmState.img) {
    const mPx = Math.round(marginMm * pxPerMm);
    const boxW = Math.max(10, cw - mPx * 2);
    const boxH = Math.max(10, ch - mPx * 2);
    const iw = pmState.img.naturalWidth;
    const ih = pmState.img.naturalHeight;

    const scale = fitMode === 'cover'
      ? Math.max(boxW / iw, boxH / ih)
      : Math.min(boxW / iw, boxH / ih);

    const dw = iw * scale;
    const dh = ih * scale;
    const dx = mPx + (boxW - dw) / 2;
    const dy = mPx + (boxH - dh) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(mPx, mPx, boxW, boxH);
    ctx.clip();
    if (isGray) ctx.filter = 'grayscale(1) contrast(1.08)';
    ctx.drawImage(pmState.img, dx, dy, dw, dh);
    ctx.restore();
  }

  return { wMm, hMm, label, marginMm };
}

function updatePrintModalPreview() {
  const canvas = document.getElementById('pmPreviewCanvas');
  const info = renderPrintComposedCanvas(canvas, 3.0); // crisp preview
  const orientTxt = document.getElementById('pmOrientation').value === 'landscape' ? 'ផ្ដេក' : 'បញ្ឈរ';
  document.getElementById('pmPreviewInfo').textContent =
    `ក្រដាស: ${info.label} (${orientTxt}) | ${info.wMm} × ${info.hMm} mm | គែម: ${info.marginMm} mm`;
}

// Intercepts all Print calls from Tab 1, Tab 3, Tab 4 and opens Print Setup Modal
function printDataUrl(dataUrl, pageSizeHint = 'A4 portrait') {
  const hint = (pageSizeHint || '').toLowerCase();
  const paperEl = document.getElementById('pmPaperSize');
  const orientEl = document.getElementById('pmOrientation');
  const marginEl = document.getElementById('pmMargin');

  if (hint.includes('150mm') || hint.includes('100mm')) {
    paperEl.value = '4r';
    orientEl.value = hint.startsWith('150mm') ? 'landscape' : 'portrait';
    marginEl.value = '0';
  } else {
    paperEl.value = 'a4';
    orientEl.value = hint.includes('landscape') ? 'landscape' : 'portrait';
    marginEl.value = '0';
  }
  document.getElementById('pmFitMode').value = 'contain';
  document.getElementById('pmColorMode').value = 'color';

  const img = new Image();
  img.onload = () => {
    pmState.img = img;
    updatePrintModalPreview();
    document.getElementById('printSetupModal').classList.add('show');
  };
  img.src = dataUrl;
}

['pmPaperSize', 'pmOrientation', 'pmMargin', 'pmFitMode', 'pmColorMode'].forEach(id => {
  document.getElementById(id).addEventListener('change', updatePrintModalPreview);
});

document.getElementById('btnClosePrintModal').addEventListener('click', () => {
  document.getElementById('printSetupModal').classList.remove('show');
});

function buildPrintHighResCanvas() {
  const c = document.createElement('canvas');
  // 10 px/mm (~254 DPI) is fast for mobile RAM while super sharp for photo/doc print
  const info = renderPrintComposedCanvas(c, 10);
  return { canvas: c, info };
}

function buildPrintPdfDoc() {
  if (!window.jspdf) {
    alert('ប្រព័ន្ធ PDF កំពុងផ្ទុក សូមរង់ចាំ ២ វិនាទីរួចចុចម្តងទៀត!');
    return null;
  }
  const { canvas, info } = buildPrintHighResCanvas();
  const { jsPDF } = window.jspdf;
  const orient = info.wMm > info.hMm ? 'landscape' : 'portrait';
  const doc = new jsPDF({
    orientation: orient,
    unit: 'mm',
    format: [info.wMm, info.hMm]
  });
  doc.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, info.wMm, info.hMm);
  return { doc, info };
}

// 1. System Print (Fixed with img.decode() & mobile-safe physical mm sizing)
document.getElementById('pmBtnSystemPrint').addEventListener('click', async () => {
  const { canvas, info } = buildPrintHighResCanvas();
  document.getElementById('dynamicPrintStyle').textContent =
    `@media print { @page { size: ${info.wMm}mm ${info.hMm}mm; margin: 0; } }`;

  const printImg = document.getElementById('printOnlyImg');
  const jpgUrl = canvas.toDataURL('image/jpeg', 0.95);
  printImg.src = jpgUrl;

  try {
    if (typeof printImg.decode === 'function') await printImg.decode();
  } catch {}

  document.getElementById('printSetupModal').classList.remove('show');
  setTimeout(() => window.print(), 120);
});

// 2. Mobile AirPrint / Epson / Canon / HP Share-to-Printer via exact-size PDF
document.getElementById('pmBtnShareMobile').addEventListener('click', async () => {
  const built = buildPrintPdfDoc();
  if (!built) return;
  const pdfBlob = built.doc.output('blob');
  const fileName = `print-${built.info.label.split(' ')[0].toLowerCase()}.pdf`;
  const file = new File([pdfBlob], fileName, { type: 'application/pdf' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Siha Print Pro' });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  // Fallback if browser doesn't support File Share: open PDF directly
  const blobUrl = URL.createObjectURL(pdfBlob);
  window.open(blobUrl, '_blank') || downloadBlob(pdfBlob, fileName);
});

// 3. Save PDF with chosen paper size
document.getElementById('pmBtnSavePdf').addEventListener('click', () => {
  const built = buildPrintPdfDoc();
  if (!built) return;
  built.doc.save(`siha-print-${built.info.wMm}x${built.info.hMm}mm.pdf`);
});

function getCanvasPointerPos(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
}

function markCvReady() {
  window.cvReadyFlag = true;
  const pill = document.getElementById('cvStatusPill');
  pill.classList.add('ready');
  pill.innerHTML = '<span class="dot"></span> <span>OpenCV: រួចរាល់</span>';
}
window.onCvReadyCallback = markCvReady;
const cvPoll = setInterval(() => {
  if (window.cv && window.cv.Mat) { clearInterval(cvPoll); markCvReady(); }
  else if (window.cv && typeof window.cv.then === 'function') {
    clearInterval(cvPoll);
    window.cv.then(r => { window.cv = r; markCvReady(); });
  }
}, 300);
