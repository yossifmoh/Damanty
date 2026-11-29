import jsQRImport from 'jsqr';
import { requestGeminiVisionOcr } from './cloudSync';

const jsQR = jsQRImport?.default || jsQRImport;

export const BRAND_CATALOG = [
  {
    keys: ['lg', 'إل جي', 'ال جي', 'ال جى', 'lg electronics'],
    brand: 'LG',
    brandAr: 'إل جي',
    hotline: '19960',
    groupEn: 'LG Electronics Egypt',
    groupAr: 'إل جي إلكترونيكس مصر',
  },
  {
    keys: ['tornado', 'تورنيدو'],
    brand: 'Tornado',
    brandAr: 'تورنيدو',
    hotline: '19319',
    groupEn: 'El Araby Group',
    groupAr: 'مجموعة العربي',
  },
  {
    keys: ['sharp', 'شارب'],
    brand: 'Sharp',
    brandAr: 'شارب',
    hotline: '19319',
    groupEn: 'El Araby Group',
    groupAr: 'مجموعة العربي',
  },
  {
    keys: ['toshiba', 'توشيبا'],
    brand: 'Toshiba',
    brandAr: 'توشيبا',
    hotline: '19319',
    groupEn: 'El Araby Group',
    groupAr: 'مجموعة العربي',
  },
  {
    keys: ['el araby', 'elaraby', 'العربي', 'العربى'],
    brand: 'El Araby',
    brandAr: 'العربي',
    hotline: '19319',
    groupEn: 'El Araby Group',
    groupAr: 'مجموعة العربي',
  },
  {
    keys: ['samsung', 'سامسونج'],
    brand: 'Samsung',
    brandAr: 'سامسونج',
    hotline: '16580',
    groupEn: 'Samsung Egypt',
    groupAr: 'سامسونج مصر',
  },
  {
    keys: ['fresh', 'فريش'],
    brand: 'Fresh',
    brandAr: 'فريش',
    hotline: '19059',
    groupEn: 'Fresh Electric Egypt',
    groupAr: 'فريش إلكتريك مصر',
  },
  {
    keys: ['beko', 'بيكو'],
    brand: 'Beko',
    brandAr: 'بيكو',
    hotline: '16165',
    groupEn: 'Beko Egypt',
    groupAr: 'بيكو مصر',
  },
  {
    keys: ['zanussi', 'زانوسي', 'زانوسى'],
    brand: 'Zanussi',
    brandAr: 'زانوسي',
    hotline: '19999',
    groupEn: 'Electrolux / Zanussi Egypt',
    groupAr: 'زانوسي مصر',
  },
  {
    keys: ['carrier', 'كاريير'],
    brand: 'Carrier',
    brandAr: 'كاريير',
    hotline: '19111',
    groupEn: 'Miraco Carrier Egypt',
    groupAr: 'ميراكو كاريير مصر',
  },
];

// Egyptian appliance model code prefix dictionary (0-token instant lookup)
const MODEL_PREFIX_CATALOG = [
  { prefix: /^F[24]V|^FH|^WM|^RH90/i, brand: 'LG', category: 'washer', labelEn: 'LG AI DD Front-Load Washer', labelAr: 'غسالة إل جي أوتوماتيك AI DD' },
  { prefix: /^GR-|^GN-|^GC-/i, brand: 'LG', category: 'fridge', labelEn: 'LG Inverter Linear Refrigerator', labelAr: 'ثلاجة إل جي إنفرتر' },
  { prefix: /^OLED|^QNED|^UR|^UT/i, brand: 'LG', category: 'tv', labelEn: 'LG 4K Smart TV', labelAr: 'شاشة إل جي 4K سمارت' },
  { prefix: /^TH-C|^TH-H|^TH-V/i, brand: 'Tornado', category: 'ac', labelEn: 'Tornado Inverter Split AC', labelAr: 'تكييف تورنيدو إنفرتر سبليت' },
  { prefix: /^TWV|^TWE|^TW-/i, brand: 'Tornado', category: 'washer', labelEn: 'Tornado Automatic Washer', labelAr: 'غسالة تورنيدو أوتوماتيك' },
  { prefix: /^4T-C|^2T-C/i, brand: 'Sharp', category: 'tv', labelEn: 'Sharp 4K Google TV', labelAr: 'شاشة شارب 4K جوجل تي في' },
  { prefix: /^SJ-/i, brand: 'Sharp', category: 'fridge', labelEn: 'Sharp Digital No-Frost Fridge', labelAr: 'ثلاجة شارب ديجيتال نوفروست' },
  { prefix: /^R-78|^R-34|^R-25/i, brand: 'Sharp', category: 'kitchen', labelEn: 'Sharp Inverter Microwave', labelAr: 'ميكروويف شارب إنفرتر' },
  { prefix: /^RT|^RB|^RS/i, brand: 'Samsung', category: 'fridge', labelEn: 'Samsung Twin Cooling Refrigerator', labelAr: 'ثلاجة سامسونج توين كولينج' },
  { prefix: /^WW|^WD/i, brand: 'Samsung', category: 'washer', labelEn: 'Samsung EcoBubble Washer', labelAr: 'غسالة سامسونج إيكو بابل' },
  { prefix: /^UA|^QA/i, brand: 'Samsung', category: 'tv', labelEn: 'Samsung Crystal / QLED 4K TV', labelAr: 'شاشة سامسونج 4K سمارت' },
];

const RETAILER_CATALOG = [
  { keys: ['b.tech', 'btech', 'بي تك', 'بيتك'], en: 'B.Tech Egypt', ar: 'بي تك مصر' },
  { keys: ['el araby', 'العربي', 'العربى'], en: 'El Araby Official Store', ar: 'معرض العربي الرسمي' },
  { keys: ['carrefour', 'كارفور'], en: 'Carrefour Egypt', ar: 'كارفور مصر' },
  { keys: ['raya', 'راية'], en: 'Raya Shop', ar: 'راية شوب' },
  { keys: ['2b', 'تو بي'], en: '2B Egypt', ar: 'تو بي مصر' },
  { keys: ['amazon', 'أمازون'], en: 'Amazon Egypt', ar: 'أمازون مصر' },
];

export function detectQrFromCanvas(canvas) {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert',
    });
    return code?.data || null;
  } catch {
    return null;
  }
}

export async function detectQrFromDataUrl(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(detectQrFromCanvas(canvas));
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Local 0-token image enhancement: upscales small receipts, converts to grayscale,
 * and boosts contrast to improve local Tesseract accuracy on faded/thermal paper.
 */
export function preprocessImageForOcr(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) {
      resolve(dataUrl);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const targetMax = 1600;
      const maxDim = Math.max(img.width, img.height);
      const scale = maxDim < 900 ? Math.min(2, targetMax / maxDim) : Math.min(1, targetMax / maxDim);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);

      try {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const contrast = 1.38;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          let enhanced = (lum - 128) * contrast + 128;
          enhanced = enhanced < 0 ? 0 : enhanced > 255 ? 255 : enhanced;
          data[i] = enhanced;
          data[i + 1] = enhanced;
          data[i + 2] = enhanced;
        }
        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function runTesseractDetailed(imageSource, onProgress) {
  const tesseractMod = await import('tesseract.js');
  const createWorker = tesseractMod.createWorker || tesseractMod.default?.createWorker;
  let worker;
  const logger = (m) => {
    if (m.status === 'recognizing text' && typeof m.progress === 'number') {
      onProgress?.(Math.min(95, Math.max(20, Math.round(20 + m.progress * 75))));
    }
  };

  try {
    worker = await createWorker(['eng', 'ara'], 1, { logger });
  } catch {
    worker = await createWorker('eng', 1, { logger });
  }

  try {
    const enhancedSource = await preprocessImageForOcr(imageSource);
    const {
      data: { text, confidence },
    } = await worker.recognize(enhancedSource);
    return {
      text: (text || '').trim(),
      confidence: Number.isFinite(confidence) ? confidence : 0,
    };
  } finally {
    await worker.terminate();
  }
}

export async function runTesseractOcr(imageSource, onProgress) {
  const res = await runTesseractDetailed(imageSource, onProgress);
  return res.text;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function resolveBrandInfo(brandInput = '') {
  const clean = String(brandInput || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  return (
    BRAND_CATALOG.find(
      (b) => b.brand.toLowerCase() === lower || b.keys.some((k) => lower.includes(k))
    ) || null
  );
}

/**
 * Fast 0-token client image clarity & blank-frame check.
 * Rejects solid white/black or near-uniform images locally without calling Cloud Vision.
 */
export function analyzeImageQuality(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) {
      resolve({ usable: false, reason: 'invalid' });
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const w = Math.max(16, Math.min(120, img.width || 120));
        const h = Math.max(16, Math.min(120, img.height || 120));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;
        let sum = 0;
        let sumSq = 0;
        const count = w * h;
        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          sum += lum;
          sumSq += lum * lum;
        }
        const mean = sum / count;
        const variance = Math.max(0, sumSq / count - mean * mean);
        const stdDev = Math.sqrt(variance);
        if (stdDev < 3.5) {
          resolve({ usable: false, reason: 'blank_or_uniform', stdDev });
          return;
        }
        resolve({ usable: true, mean, stdDev });
      } catch {
        resolve({ usable: true });
      }
    };
    img.onerror = () => resolve({ usable: false, reason: 'decode_error' });
    img.src = dataUrl;
  });
}

function isConfidentLocalParse(parsed) {
  if (!parsed || parsed.unreadable) return false;
  const hasBrand = Boolean(parsed.brand);
  const hasCode = Boolean(parsed.serial || parsed.model);
  const hasWarrantyTiming = Boolean(parsed.purchaseDate && parsed.warrantyYears > 0);
  return hasBrand && hasCode && hasWarrantyTiming;
}

async function processPdfFile(file, onProgress) {
  onProgress?.(10);
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const maxTextPages = Math.min(pdf.numPages, 6);
  let extractedText = '';

  for (let i = 1; i <= maxTextPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item) => item.str).join(' ');
    extractedText += `\n${pageText}`;
  }

  const firstPage = await pdf.getPage(1);
  const viewport = firstPage.getViewport({ scale: 1.8 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  await firstPage.render({ canvasContext: ctx, viewport }).promise;

  const previewUrl = canvas.toDataURL('image/png');
  const qrText = detectQrFromCanvas(canvas);
  onProgress?.(35);

  let finalText = extractedText.trim();
  let visionData = null;
  let ocrSource = 'local';
  let ocrModel = null;
  let pagePreviews = [previewUrl];

  if (finalText.length < 30) {
    const scannedPageCount = Math.min(pdf.numPages, 3);
    const renderedPages = [previewUrl];
    for (let p = 2; p <= scannedPageCount; p++) {
      const nextPage = await pdf.getPage(p);
      const nextVp = nextPage.getViewport({ scale: 1.6 });
      const nextCanvas = document.createElement('canvas');
      nextCanvas.width = nextVp.width;
      nextCanvas.height = nextVp.height;
      const nextCtx = nextCanvas.getContext('2d', { willReadFrequently: true });
      await nextPage.render({ canvasContext: nextCtx, viewport: nextVp }).promise;
      renderedPages.push(nextCanvas.toDataURL('image/jpeg', 0.85));
    }
    const imgExtract = await extractFromImageBatch(renderedPages, onProgress);
    finalText = [finalText, imgExtract.rawText].filter(Boolean).join('\n');
    visionData = imgExtract.visionData || null;
    ocrSource = imgExtract.ocrSource || 'local';
    ocrModel = imgExtract.ocrModel || null;
    pagePreviews = imgExtract.pagePreviews || renderedPages;
  }

  onProgress?.(100);
  return { rawText: finalText, qrText, previewUrl, pagePreviews, visionData, ocrSource, ocrModel };
}

async function processWordFile(file, onProgress) {
  onProgress?.(15);
  const arrayBuffer = await file.arrayBuffer();
  const ext = file.name.toLowerCase();

  if (ext.endsWith('.doc') && !ext.endsWith('.docx')) {
    const bytes = new Uint8Array(arrayBuffer);
    const decoded = new TextDecoder('latin1').decode(bytes);
    const readable = (decoded.match(/[A-Za-z0-9:/.,\- ]{4,}/g) || []).join(' ');
    onProgress?.(100);
    return {
      rawText: readable.slice(0, 2000),
      qrText: null,
      previewUrl: null,
      pagePreviews: [],
      warningType: 'legacy_doc',
      ocrSource: 'local',
    };
  }

  const mammothMod = await import('mammoth');
  const mammoth = mammothMod.default || mammothMod;
  const rawResult = await mammoth.extractRawText({ arrayBuffer });
  let text = (rawResult?.value || '').trim();
  let embeddedPreview = null;

  try {
    await mammoth.convertToHtml(
      { arrayBuffer },
      {
        convertImage: mammoth.images.imgElement(async (image) => {
          if (!embeddedPreview) {
            const base64 = await image.read('base64');
            embeddedPreview = `data:${image.contentType};base64,${base64}`;
          }
          return { src: '' };
        }),
      }
    );
  } catch {
    // Continue even if embedded image parsing fails
  }

  let qrText = null;
  let visionData = null;
  let ocrSource = 'local';
  let ocrModel = null;

  if (embeddedPreview) {
    qrText = await detectQrFromDataUrl(embeddedPreview);
    if (text.length < 30) {
      onProgress?.(35);
      const imgExtract = await extractFromImageSource(embeddedPreview, onProgress);
      text = [text, imgExtract.rawText].filter(Boolean).join('\n');
      visionData = imgExtract.visionData || null;
      ocrSource = imgExtract.ocrSource || 'local';
      ocrModel = imgExtract.ocrModel || null;
    }
  }

  onProgress?.(100);
  return {
    rawText: text,
    qrText,
    previewUrl: embeddedPreview,
    pagePreviews: embeddedPreview ? [embeddedPreview] : [],
    visionData,
    ocrSource,
    ocrModel,
  };
}

/**
 * Downscales and compresses receipt images to a small JPEG so Vision uses minimal tokens.
 */
function compressImageForVision(dataUrl, maxDim = 960, quality = 0.74) {
  return new Promise((resolve) => {
    if (!dataUrl || !dataUrl.startsWith('data:image')) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const largest = Math.max(img.width, img.height);
      const scale = largest > maxDim ? maxDim / largest : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const compressedUrl = canvas.toDataURL('image/jpeg', quality);
      const imageBase64 = compressedUrl.split(',')[1] || '';
      resolve({ imageBase64, mimeType: 'image/jpeg' });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Hybrid local-first & multi-page document scanner:
 * 1) Checks pixel variance locally to reject blank/solid images at 0 token cost.
 * 2) Runs 0-token local QR + preprocessed Tesseract OCR across pages.
 * 3) Escalates to Cloud Vision in ONE multi-page batch ONLY when local scan lacks complete fields.
 */
export async function extractFromImageBatch(dataUrls = [], onProgress) {
  const list = (Array.isArray(dataUrls) ? dataUrls : [dataUrls]).filter(Boolean).slice(0, 4);
  if (!list.length) {
    onProgress?.(100);
    return {
      rawText: '',
      qrText: null,
      previewUrl: null,
      pagePreviews: [],
      visionData: null,
      ocrSource: 'local',
      ocrModel: null,
    };
  }

  onProgress?.(10);
  const qualityChecks = await Promise.all(list.map((url) => analyzeImageQuality(url)));
  const usablePages = list.filter((_, idx) => qualityChecks[idx]?.usable);

  if (!usablePages.length) {
    onProgress?.(100);
    return {
      rawText: '',
      qrText: null,
      previewUrl: list[0] || null,
      pagePreviews: list,
      visionData: null,
      ocrSource: 'local',
      ocrModel: null,
      blankDetected: true,
    };
  }

  onProgress?.(20);
  const qrList = await Promise.all(usablePages.map((url) => detectQrFromDataUrl(url)));
  const combinedQr = qrList.filter(Boolean).join('\n') || null;

  const localResults = [];
  for (let i = 0; i < usablePages.length; i++) {
    const res = await runTesseractDetailed(usablePages[i], (p) =>
      onProgress?.(Math.min(58, 20 + Math.round(((i + p / 100) / usablePages.length) * 38)))
    );
    localResults.push(res);
  }

  const combinedLocalRaw = localResults
    .map((r) => r.text)
    .filter(Boolean)
    .join('\n--- Page ---\n')
    .trim();
  const localParsed = parseEgyptianReceipt(combinedLocalRaw, combinedQr);
  const minConfidence = usablePages.length > 1 ? 88 : 82;
  const everyPageConfident = localResults.every(
    (r) => r.text.length >= 18 && r.confidence >= minConfidence
  );

  if (everyPageConfident && isConfidentLocalParse(localParsed)) {
    onProgress?.(100);
    return {
      rawText: combinedLocalRaw,
      qrText: combinedQr,
      previewUrl: usablePages[0],
      pagePreviews: usablePages,
      visionData: null,
      ocrSource: 'local',
      ocrModel: null,
    };
  }

  onProgress?.(72);
  const compressedPages = (
    await Promise.all(usablePages.map((url) => compressImageForVision(url, 960, 0.74)))
  ).filter((p) => p?.imageBase64);

  if (compressedPages.length) {
    const aiRes = await requestGeminiVisionOcr({ images: compressedPages });
    if (aiRes?.ok && aiRes.extracted) {
      onProgress?.(100);
      return {
        rawText: aiRes.extracted.rawText || combinedLocalRaw || '',
        qrText: combinedQr,
        previewUrl: usablePages[0],
        pagePreviews: usablePages,
        visionData: aiRes.extracted,
        ocrSource: 'gemini',
        ocrModel: aiRes.model || 'gemini-3.1-flash-lite',
      };
    }
  }

  onProgress?.(100);
  return {
    rawText: combinedLocalRaw,
    qrText: combinedQr,
    previewUrl: usablePages[0],
    pagePreviews: usablePages,
    visionData: null,
    ocrSource: 'local',
    ocrModel: null,
  };
}

export async function extractFromImageSource(dataUrl, onProgress) {
  return extractFromImageBatch([dataUrl], onProgress);
}

export async function extractFromFiles(fileList, onProgress) {
  const files = Array.from(fileList || []).filter(Boolean);
  if (!files.length) return null;

  const first = files[0];
  const name = (first.name || '').toLowerCase();
  const type = (first.type || '').toLowerCase();

  if (files.length === 1 && (type === 'application/pdf' || name.endsWith('.pdf'))) {
    return processPdfFile(first, onProgress);
  }

  if (
    files.length === 1 &&
    (name.endsWith('.docx') ||
      name.endsWith('.doc') ||
      type.includes('wordprocessingml') ||
      type.includes('msword'))
  ) {
    return processWordFile(first, onProgress);
  }

  const imageFiles = files.filter((f) => !(f.name || '').toLowerCase().match(/\.(pdf|docx?)$/)).slice(0, 4);
  const dataUrls = await Promise.all(imageFiles.map((f) => readFileAsDataUrl(f)));
  return extractFromImageBatch(dataUrls, onProgress);
}

export async function extractFromFile(file, onProgress) {
  return extractFromFiles(file ? [file] : [], onProgress);
}

function addYearsIso(dateStr, years) {
  const numYears = Number(years || 0);
  if (!dateStr || !numYears || numYears <= 0) return '';
  const base = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setFullYear(base.getFullYear() + numYears);
  return base.toISOString().slice(0, 10);
}

function parseDateFromText(text) {
  const isoMatch = text.match(/\b(20[1-3][0-9])[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const dmyMatch = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](20[1-3][0-9])\b/);
  if (dmyMatch) {
    const [, d, m, y] = dmyMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return '';
}

function computeDaysRemaining(expiryDate) {
  if (!expiryDate) return 0;
  const ms = new Date(`${expiryDate}T00:00:00`).getTime();
  if (Number.isNaN(ms)) return 0;
  return Math.max(1, Math.round((ms - Date.now()) / (1000 * 60 * 60 * 24)));
}

export function parseEgyptianReceipt(rawText = '', qrText = '', _fileName = '') {
  const cleanRaw = String(rawText || '').trim();
  const combined = `${cleanRaw}\n${qrText || ''}`.trim();
  const lower = combined.toLowerCase();

  const serialMatch =
    combined.match(/(?:s\/n|serial|sn|سيريال|التسلسلي)[\s:#-]*([A-Z0-9-]{6,20})/i) ||
    combined.match(/\b([A-Z]{2,5}[-]?[0-9]{4,}[-A-Z0-9]{2,})\b/);
  const modelMatch =
    combined.match(/(?:model|mod|موديل)[\s:#-]*([A-Z0-9-]{4,16})/i) ||
    combined.match(/\b([A-Z]{1,4}[-]?[0-9]{2,}[A-Z0-9-]{1,8})\b/);

  const detectedModel = modelMatch?.[1]?.toUpperCase() || '';
  const modelLookup = detectedModel
    ? MODEL_PREFIX_CATALOG.find((m) => m.prefix.test(detectedModel))
    : null;

  const matchedBrand =
    (modelLookup && BRAND_CATALOG.find((b) => b.brand === modelLookup.brand)) ||
    BRAND_CATALOG.find((b) => b.keys.some((k) => lower.includes(k))) ||
    null;

  const matchedRetailer =
    RETAILER_CATALOG.find((r) => r.keys.some((k) => lower.includes(k))) || null;

  let category = modelLookup?.category || '';
  let nameEn = modelLookup?.labelEn || '';
  let nameAr = modelLookup?.labelAr || '';
  const brandPrefixEn = matchedBrand ? `${matchedBrand.brand} ` : '';
  const brandSuffixAr = matchedBrand ? ` ${matchedBrand.brandAr}` : '';

  if (!modelLookup && combined) {
    if (/(ac|split|air\s?condition|inverter\s?1\.5|2\.25|تكييف|سبليت)/i.test(combined)) {
      category = 'ac';
      nameEn = `${brandPrefixEn}Inverter Split AC`.trim();
      nameAr = `تكييف${brandSuffixAr} إنفرتر سبليت`;
    } else if (/(fridge|refrigerator|freezer|ثلاجة|تلاجة|ديب\s?فريزر)/i.test(combined)) {
      category = 'fridge';
      nameEn = `${brandPrefixEn}Refrigerator`.trim();
      nameAr = `ثلاجة${brandSuffixAr}`;
    } else if (/(tv|oled|qled|uhd|4k|شاشة|تلفزيون)/i.test(combined)) {
      category = 'tv';
      nameEn = `${brandPrefixEn}Smart TV`.trim();
      nameAr = `شاشة${brandSuffixAr}`;
    } else if (/(microwave|ميكروويف)/i.test(combined)) {
      category = 'microwave';
      nameEn = `${brandPrefixEn}Microwave`.trim();
      nameAr = `ميكروويف${brandSuffixAr}`;
    } else if (/(oven|cooker|بوتاجاز|فرن)/i.test(combined)) {
      category = 'stove';
      nameEn = `${brandPrefixEn}Kitchen Cooker`.trim();
      nameAr = `بوتاجاز${brandSuffixAr}`;
    } else if (/(wash|dryer|غسالة|مجفف)/i.test(combined)) {
      category = 'washer';
      nameEn = `${brandPrefixEn}Automatic Washer`.trim();
      nameAr = `غسالة${brandSuffixAr}`;
    }
  }

  const serial = serialMatch?.[1]?.toUpperCase() || '';
  const model = detectedModel || '';

  const purchaseDate = parseDateFromText(combined);
  let warrantyYears = 0;
  if (/(\b5\s*(?:years?|yrs?|سنوات|سنة|اعوام)\b)/i.test(combined)) warrantyYears = 5;
  else if (/(\b3\s*(?:years?|yrs?|سنوات|سنة|اعوام)\b)/i.test(combined)) warrantyYears = 3;
  else if (/(\b2\s*(?:years?|yrs?|سنتين|سنتان)\b)/i.test(combined)) warrantyYears = 2;
  else if (/(\b1\s*(?:year|yr|سنة)\b)/i.test(combined)) warrantyYears = 1;

  const expiryDate = addYearsIso(purchaseDate, warrantyYears);
  const daysLeft = computeDaysRemaining(expiryDate);

  // Detect maintenance receipt clues (cost in EGP, repair keywords)
  const costMatch = combined.match(/(\d{2,6}(?:\.\d{1,2})?)\s*(?:egp|le|l\.e|جنيه|ج\.م)/i);
  const detectedCostEgp = costMatch ? Math.round(Number(costMatch[1])) : 0;
  const isMaintenanceClue =
    /(صيانة|تنظيف|فريون|كارتة|طلمبة|فلتر|تصليح|إصلاح|freon|repair|service|pcb|filter|pump)/i.test(
      combined
    );

  let repairTitleAr = isMaintenanceClue ? 'صيانة دورية وفحص شامل' : '';
  let repairTitleEn = isMaintenanceClue ? 'Preventive Maintenance & Inspection' : '';
  let partAr = isMaintenanceClue ? 'فحص فني معتمد' : '';
  let partEn = isMaintenanceClue ? 'Authorized Technical Check' : '';

  if (/(فريون|freon|r410)/i.test(combined)) {
    repairTitleAr = 'شحن فريون وفحص ضغط التبريد';
    repairTitleEn = 'Refrigerant Top-up & Pressure Check';
    partAr = 'فريون R410A أصلي';
    partEn = 'Genuine R410A Refrigerant';
  } else if (/(كارتة|pcb|board)/i.test(combined)) {
    repairTitleAr = 'إصلاح أو استبدال الكارتة الإلكترونية';
    repairTitleEn = 'Electronic PCB Board Service';
    partAr = 'كارتة PCB أصلية';
    partEn = 'Genuine PCB Module';
  } else if (/(طلمبة|pump|صرف)/i.test(combined)) {
    repairTitleAr = 'صيانة وتغيير طلمبة الصرف';
    repairTitleEn = 'Drain Pump Replacement';
    partAr = 'طلمبة صرف أصلية';
    partEn = 'Genuine Drain Pump';
  } else if (/(فلتر|filter)/i.test(combined)) {
    repairTitleAr = 'تنظيف واستبدال الفلتر';
    repairTitleEn = 'Filter Cleaning & Replacement';
    partAr = 'فلتر أصلي';
    partEn = 'Genuine Filter';
  }

  const hasStructured = Boolean(
    matchedBrand || category || nameEn || nameAr || model || serial || purchaseDate || qrText
  );
  const unreadable = !hasStructured && cleanRaw.length < 6;

  return {
    id: `dev-scan-${Date.now()}`,
    unreadable,
    rawText: cleanRaw,
    brand: matchedBrand?.brand || '',
    brandAr: matchedBrand?.brandAr || '',
    category,
    nameEn,
    nameAr,
    model,
    serial,
    purchaseDate,
    expiryDate,
    remainingPct: expiryDate ? 100 : 0,
    daysLeft,
    warrantyYears,
    hotline: matchedBrand?.hotline || '',
    authorizedGroupEn: matchedBrand?.groupEn || '',
    authorizedGroupAr: matchedBrand?.groupAr || '',
    retailerEn: matchedRetailer?.en || '',
    retailerAr: matchedRetailer?.ar || '',
    accentFrom: '#10b981',
    accentTo: '#059669',
    status: 'active',
    maintenanceLog: [],
    qrDetected: qrText || null,
    suggestedDocKind: isMaintenanceClue ? 'maintenance' : 'warranty',
    detectedCostEgp,
    repairTitleAr,
    repairTitleEn,
    partAr,
    partEn,
  };
}

/**
 * Merges structured vision extraction with verified Egyptian Brand hotlines & date calculation
 * without inventing default fields when absent from the document.
 */
export function mergeVisionWithReceiptParser(visionData, qrText = '', _fileName = '') {
  if (!visionData || typeof visionData !== 'object') {
    return parseEgyptianReceipt('', qrText);
  }

  const rawText = String(visionData.rawText || '').trim();
  const baseFallback = parseEgyptianReceipt(
    [visionData.brand, visionData.model, visionData.nameAr, visionData.nameEn, rawText]
      .filter(Boolean)
      .join(' '),
    qrText
  );

  const brandRaw = String(visionData.brand || '').trim();
  const brandText = brandRaw.toLowerCase();
  const catalogBrand = brandText
    ? BRAND_CATALOG.find(
        (b) =>
          b.brand.toLowerCase() === brandText ||
          b.keys.some((k) => brandText.includes(k))
      ) || null
    : null;

  const hasStructuredVision = Boolean(
    brandRaw ||
      visionData.nameAr?.trim() ||
      visionData.nameEn?.trim() ||
      visionData.model?.trim() ||
      visionData.serial?.trim() ||
      visionData.retailer?.trim() ||
      visionData.purchaseDate?.trim() ||
      qrText
  );
  const unreadable = Boolean(visionData.unreadable) || (!hasStructuredVision && rawText.length < 6);

  if (unreadable) {
    return {
      ...baseFallback,
      unreadable: true,
      rawText,
      brand: '',
      brandAr: '',
      category: '',
      nameAr: '',
      nameEn: '',
      model: '',
      serial: '',
      purchaseDate: '',
      expiryDate: '',
      remainingPct: 0,
      daysLeft: 0,
      warrantyYears: 0,
      hotline: '',
      authorizedGroupEn: '',
      authorizedGroupAr: '',
      retailerEn: '',
      retailerAr: '',
    };
  }

  const purchaseDate = /^\d{4}-\d{2}-\d{2}$/.test(String(visionData.purchaseDate || '').trim())
    ? String(visionData.purchaseDate).trim()
    : baseFallback.purchaseDate;

  const parsedYears = Number(visionData.warrantyYears);
  const warrantyYears =
    Number.isFinite(parsedYears) && parsedYears > 0
      ? Math.min(10, Math.round(parsedYears))
      : baseFallback.warrantyYears || 0;
  const expiryDate = addYearsIso(purchaseDate, warrantyYears);

  const resolvedBrand = catalogBrand?.brand || brandRaw || baseFallback.brand;
  const resolvedBrandAr = catalogBrand?.brandAr || brandRaw || baseFallback.brandAr;

  return {
    ...baseFallback,
    unreadable: false,
    rawText: rawText || baseFallback.rawText,
    brand: resolvedBrand,
    brandAr: resolvedBrandAr,
    category: visionData.category || baseFallback.category,
    nameAr: String(visionData.nameAr || '').trim() || baseFallback.nameAr,
    nameEn: String(visionData.nameEn || '').trim() || baseFallback.nameEn,
    model: String(visionData.model || '').trim() || baseFallback.model,
    serial: String(visionData.serial || '').trim() || baseFallback.serial,
    purchaseDate,
    expiryDate,
    remainingPct: expiryDate ? 100 : 0,
    warrantyYears,
    daysLeft: computeDaysRemaining(expiryDate),
    hotline: catalogBrand?.hotline || baseFallback.hotline,
    authorizedGroupEn: catalogBrand?.groupEn || baseFallback.authorizedGroupEn,
    authorizedGroupAr: catalogBrand?.groupAr || baseFallback.authorizedGroupAr,
    retailerEn: String(visionData.retailer || '').trim() || baseFallback.retailerEn,
    retailerAr: String(visionData.retailer || '').trim() || baseFallback.retailerAr,
    suggestedDocKind:
      visionData.docKind === 'maintenance' ? 'maintenance' : baseFallback.suggestedDocKind,
    detectedCostEgp:
      Number.isFinite(Number(visionData.costEgp)) && Number(visionData.costEgp) > 0
        ? Math.round(Number(visionData.costEgp))
        : baseFallback.detectedCostEgp,
    repairTitleAr: String(visionData.repairTitleAr || '').trim() || baseFallback.repairTitleAr,
    partAr: String(visionData.partAr || '').trim() || baseFallback.partAr,
  };
}
