import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ScanLine,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Plus,
  RefreshCw,
  Camera,
  Image as ImageIcon,
  FileUp,
  SwitchCamera,
  X,
  ChevronDown,
  ChevronUp,
  Pencil,
  Lightbulb,
} from 'lucide-react';
import { OCR_SAMPLE_PRESETS } from '../data/mockData';
import {
  extractFromFiles,
  extractFromImageBatch,
  parseEgyptianReceipt,
  mergeVisionWithReceiptParser,
  detectQrFromCanvas,
  detectQrFromDataUrl,
  resolveBrandInfo,
} from '../utils/receiptScanner';
import { reportFraudOnCloud } from '../utils/cloudSync';
import { getTourBlockClass } from '../utils/tourFocus';

const CATEGORY_OPTIONS = [
  { value: 'washer', ar: 'غسالة / مجفف', en: 'Washer / Dryer' },
  { value: 'ac', ar: 'تكييف هواء', en: 'Air Conditioner' },
  { value: 'fridge', ar: 'ثلاجة / ديب فريزر', en: 'Refrigerator / Freezer' },
  { value: 'tv', ar: 'شاشة تلفزيون', en: 'Smart TV' },
  { value: 'microwave', ar: 'ميكروويف / فرن', en: 'Microwave / Oven' },
  { value: 'stove', ar: 'بوتاجاز', en: 'Kitchen Cooker' },
  { value: 'heater', ar: 'سخان مياه', en: 'Water Heater' },
  { value: 'dishwasher', ar: 'غسالة أطباق', en: 'Dishwasher' },
  { value: 'appliance', ar: 'جهاز منزلي آخر', en: 'Other Appliance' },
];

const MATTE_INPUT_CLS =
  'w-full rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-[#F7F7F9] dark:bg-[#111113] px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white focus:border-[#22C55E] focus:outline-none transition-colors';

const SAVE_TARGET_CAPSULE_CLS =
  'grid grid-cols-2 gap-1.5 rounded-full bg-[#F7F7F9] dark:bg-[#111113] p-1 border border-black/[0.06] dark:border-white/[0.08]';

const getSaveTargetBtnClass = (isActive, isMaint = false) =>
  `rounded-full py-2 px-3 text-[11px] font-extrabold transition-all ${
    isActive
      ? isMaint
        ? 'bg-[#F5C84C] text-[#111113] shadow-sm'
        : 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-sm'
      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
  }`;

function computeExpiryAndDays(purchaseDate, years) {
  const numYears = Number(years || 0);
  if (!purchaseDate || !numYears || numYears <= 0) {
    return { expiryDate: '', daysLeft: 0 };
  }
  const base = new Date(`${purchaseDate}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return { expiryDate: '', daysLeft: 0 };
  }
  const exp = new Date(base);
  exp.setFullYear(exp.getFullYear() + numYears);
  const diffDays = Math.max(
    1,
    Math.round((exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );
  return {
    expiryDate: exp.toISOString().slice(0, 10),
    daysLeft: diffDays,
  };
}

function createEmptyManualForm() {
  const today = new Date().toISOString().slice(0, 10);
  const { expiryDate, daysLeft } = computeExpiryAndDays(today, 3);
  return {
    brand: '',
    brandAr: '',
    category: 'washer',
    nameAr: '',
    nameEn: '',
    model: '',
    serial: '',
    purchaseDate: today,
    warrantyYears: 3,
    expiryDate,
    daysLeft,
    remainingPct: 100,
    hotline: '',
    authorizedGroupEn: '',
    authorizedGroupAr: '',
    retailerEn: '',
    retailerAr: '',
    accentFrom: '#10b981',
    accentTo: '#059669',
    status: 'active',
    maintenanceLog: [],
    detectedCostEgp: 0,
    repairTitleAr: '',
    repairTitleEn: '',
    partAr: '',
    partEn: '',
  };
}

function applyDraftFieldChange(prev, field, value) {
  if (!prev) return prev;
  const updated = { ...prev, [field]: value };
  if (field === 'purchaseDate' || field === 'warrantyYears') {
    const { expiryDate, daysLeft } = computeExpiryAndDays(
      updated.purchaseDate,
      updated.warrantyYears
    );
    updated.expiryDate = expiryDate;
    updated.daysLeft = daysLeft;
    updated.remainingPct = expiryDate ? 100 : 0;
  }
  if (field === 'brand') {
    const brandInfo = resolveBrandInfo(value);
    updated.brandAr = brandInfo?.brandAr || value;
    updated.hotline = brandInfo?.hotline || '';
    updated.authorizedGroupEn = brandInfo?.groupEn || '';
    updated.authorizedGroupAr = brandInfo?.groupAr || '';
  }
  if (field === 'retailerEn') {
    updated.retailerAr = value;
  }
  return updated;
}

export default function ScannerScreen({
  devices = [],
  lang,
  t,
  initialMode = 'ocr',
  initialModeNonce = 0,
  onAddDevice,
  onAddMaintenanceRecord,
  tourStepId = null,
}) {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState(initialMode || 'ocr'); // 'ocr' | 'manual' | 'antifake'
  const [selectedPresetId, setSelectedPresetId] = useState(OCR_SAMPLE_PRESETS[0].id);
  const [saveTarget, setSaveTarget] = useState('new'); // 'new' | 'maintenance'
  const [targetDeviceId, setTargetDeviceId] = useState(devices[0]?.id || '');
  const [maintCovered, setMaintCovered] = useState(false);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraPromptOpen, setCameraPromptOpen] = useState(false);
  const [facingMode, setFacingMode] = useState('environment');
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // File input refs
  const galleryInputRef = useRef(null);
  const addPageInputRef = useRef(null);
  const manualPhotosInputRef = useRef(null);
  const nativeCameraInputRef = useRef(null);
  const docInputRef = useRef(null);
  const qrGalleryInputRef = useRef(null);
  const demoInjectedRef = useRef(false);
  const prevTourStepRef = useRef(null);
  const extractedRef = useRef(null);

  // Processing & result state
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [queuedPages, setQueuedPages] = useState([]);
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [ocrResult, setOcrResult] = useState(null);
  const [ocrSource, setOcrSource] = useState(null); // 'gemini' | 'local' | null
  const [ocrError, setOcrError] = useState('');

  // Manual entry state
  const [manualForm, setManualForm] = useState(createEmptyManualForm);
  const [manualPhotos, setManualPhotos] = useState([]);
  const [manualError, setManualError] = useState('');

  // Anti-fake QR state
  const [antiFakeResult, setAntiFakeResult] = useState(null); // { status: 'genuine' | 'counterfeit' | 'not_found', payload?: string }
  const [reported, setReported] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const selectedPreset =
    OCR_SAMPLE_PRESETS.find((p) => p.id === selectedPresetId) || OCR_SAMPLE_PRESETS[0];

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!initialModeNonce) return;
    stopCamera();
    setCameraPromptOpen(false);
    setCameraError('');
    setOcrError('');
    setManualError('');
    setMode(initialMode || 'ocr');
  }, [initialModeNonce, initialMode, stopCamera]);

  // Attach MediaStream cleanly once full-screen video element commits to DOM
  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  // Guided Tour live demo & preview wiring for Smart Scan
  useEffect(() => {
    if (prevTourStepRef.current === tourStepId) return;
    prevTourStepRef.current = tourStepId;

    if (tourStepId === 'scan-overview') {
      stopCamera();
      setCameraPromptOpen(false);
      setOcrError('');
      setMode('ocr');
      if (demoInjectedRef.current) {
        demoInjectedRef.current = false;
        setOcrResult(null);
      }
    } else if (tourStepId === 'scan-demo-preview') {
      stopCamera();
      setCameraPromptOpen(false);
      setOcrError('');
      setMode('ocr');
      setSelectedPresetId(OCR_SAMPLE_PRESETS[0].id);
      demoInjectedRef.current = true;
      setOcrSource(null);
      setSaveTarget('new');
      setOcrResult({
        ...OCR_SAMPLE_PRESETS[0].device,
        id: 'dev-tour-demo',
      });
      setTimeout(() => {
        if (window.innerWidth < 768) {
          extractedRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      }, 220);
    } else if (demoInjectedRef.current) {
      demoInjectedRef.current = false;
      setOcrResult(null);
    }
  }, [tourStepId, stopCamera]);

  const requestLiveCamera = async (targetFacing = facingMode) => {
    setCameraError('');
    setCameraPromptOpen(false);
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.scanner.cameraError);
      return;
    }
    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (constraintErr) {
        if (
          constraintErr?.name === 'NotAllowedError' ||
          constraintErr?.name === 'PermissionDeniedError'
        ) {
          throw constraintErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setCameraActive(true);
      setPreviewUrl(null);
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          isAr
            ? 'تم منع إذن الكاميرا من إعدادات المتصفح — اضغط أيقونة القفل بجانب رابط الموقع لتفعيل الكاميرا أو استخدم كاميرا الجهاز بالزر أدناه.'
            : 'Camera access was blocked in browser settings — allow Camera in the address-bar lock icon or capture directly below.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError(
          isAr
            ? 'لم يتم العثور على كاميرا متصلة حالياً — يمكنك استخدام كاميرا الموبايل مباشرة أو رفع صورة الفاتورة.'
            : 'No live camera detected — use native device camera capture or upload a receipt image.'
        );
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError(
          isAr
            ? 'الكاميرا مستخدمة حالياً في تطبيق آخر — أغلق التطبيق الآخر أو التقط الصورة مباشرة بالزر أدناه.'
            : 'Camera is currently busy in another app — close it or use native capture below.'
        );
      } else {
        setCameraError(t.scanner.cameraError);
      }
      setCameraActive(false);
    }
  };

  const openCameraFlow = async () => {
    setCameraError('');
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    let alreadyAccepted = false;
    try {
      alreadyAccepted = localStorage.getItem('damanty_cam_accepted_v1') === 'true';
    } catch {
      // Ignore storage error
    }

    if (alreadyAccepted) {
      if (isMobileDevice) {
        nativeCameraInputRef.current?.click();
        return;
      }
      await requestLiveCamera(facingMode);
      return;
    }

    if (!isMobileDevice) {
      try {
        const perm = await navigator.permissions?.query?.({ name: 'camera' });
        if (perm?.state === 'granted') {
          try {
            localStorage.setItem('damanty_cam_accepted_v1', 'true');
          } catch {
            // Ignore storage error
          }
          await requestLiveCamera(facingMode);
          return;
        }
      } catch {
        // Safari / browsers without permissions query -> show branded app permission card
      }
    }
    setCameraPromptOpen(true);
  };

  const handleAcceptCameraPermission = () => {
    try {
      localStorage.setItem('damanty_cam_accepted_v1', 'true');
    } catch {
      // Ignore storage error
    }
    setCameraPromptOpen(false);
    const isMobileDevice =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (isMobileDevice) {
      nativeCameraInputRef.current?.click();
      return;
    }
    requestLiveCamera(facingMode);
  };

  const evaluateQrPayload = useCallback((payload) => {
    if (!payload) {
      setAntiFakeResult({ status: 'not_found' });
      return;
    }
    const upper = payload.toUpperCase();
    const isGenuine =
      upper.startsWith('DAMANTY:') ||
      upper.includes('ELARABY') ||
      upper.includes('LG-EG') ||
      upper.includes('GENUINE') ||
      upper.includes('SAMSUNG');
    setAntiFakeResult({
      status: isGenuine ? 'genuine' : 'counterfeit',
      payload,
    });
  }, []);

  // Auto-scan QR codes in live camera when in Anti-Counterfeit mode
  useEffect(() => {
    if (!cameraActive || mode !== 'antifake') return;
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const qr = detectQrFromCanvas(canvas);
      if (qr) {
        stopCamera();
        setPreviewUrl(canvas.toDataURL('image/jpeg', 0.9));
        evaluateQrPayload(qr);
      }
    }, 350);
    return () => clearInterval(interval);
  }, [cameraActive, mode, stopCamera, evaluateQrPayload]);

  const readFilesToUrls = async (fileList) => {
    const list = Array.from(fileList || []).filter(Boolean).slice(0, 4);
    return Promise.all(
      list.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then((urls) => urls.filter(Boolean));
  };

  const applyExtractedReceipt = useCallback(
    (extracted, fileName, explicitPages = null) => {
      if (Array.isArray(extracted?.pagePreviews) && extracted.pagePreviews.length) {
        setQueuedPages(extracted.pagePreviews.slice(0, 4));
        setPreviewUrl(extracted.pagePreviews[0]);
      } else if (Array.isArray(explicitPages) && explicitPages.length) {
        setQueuedPages(explicitPages.slice(0, 4));
        setPreviewUrl(explicitPages[0]);
      } else if (extracted?.previewUrl) {
        setQueuedPages((prev) => (prev.length ? prev : [extracted.previewUrl]));
        setPreviewUrl(extracted.previewUrl);
      }

      const cleanRaw = String(extracted?.rawText || '').trim();
      setRawText(cleanRaw);
      const parsed = extracted?.visionData
        ? mergeVisionWithReceiptParser(extracted.visionData, extracted.qrText, fileName)
        : parseEgyptianReceipt(cleanRaw, extracted?.qrText, fileName);

      if (parsed.unreadable || extracted?.blankDetected) {
        setOcrSource(null);
        setOcrResult(null);
        setShowRawText(Boolean(cleanRaw));
        setOcrError(t.scanner.unreadableTitle);
        return;
      }

      setOcrError('');
      setOcrSource(extracted?.ocrSource || 'local');
      setShowRawText(Boolean(cleanRaw));
      setOcrResult(parsed);
      setSaveTarget(
        parsed.suggestedDocKind === 'maintenance' && devices.length ? 'maintenance' : 'new'
      );
      setMaintCovered(parsed.detectedCostEgp === 0);
    },
    [devices.length, t.scanner.unreadableTitle]
  );

  const runBatchScan = async (pageUrls) => {
    const cleanUrls = (pageUrls || []).filter(Boolean).slice(0, 4);
    if (!cleanUrls.length) return;
    setQueuedPages(cleanUrls);
    setPreviewUrl(cleanUrls[0]);
    setOcrResult(null);
    setOcrSource(null);
    setOcrError('');
    setRawText('');
    setShowRawText(false);
    setScanning(true);
    setProgress(10);
    try {
      const extracted = await extractFromImageBatch(cleanUrls, setProgress);
      applyExtractedReceipt(extracted, 'receipt-pages.jpg', cleanUrls);
    } catch {
      setOcrSource(null);
      setOcrResult(null);
      setOcrError(t.scanner.unreadableTitle);
    } finally {
      setScanning(false);
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCamera();

    if (mode === 'antifake') {
      setPreviewUrl(dataUrl);
      const qr = detectQrFromCanvas(canvas);
      evaluateQrPayload(qr);
      return;
    }

    const nextPages = queuedPages.length > 0 && queuedPages.length < 4
      ? [...queuedPages, dataUrl]
      : [dataUrl];
    await runBatchScan(nextPages);
  };

  const handleFilesUpload = async (fileList, { append = false } = {}) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    stopCamera();
    setCameraError('');

    if (mode === 'antifake') {
      setScanning(true);
      setProgress(40);
      setAntiFakeResult(null);
      const urls = await readFilesToUrls([files[0]]);
      const dataUrl = urls[0];
      setPreviewUrl(dataUrl || null);
      const qr = dataUrl ? await detectQrFromDataUrl(dataUrl) : null;
      setScanning(false);
      setProgress(100);
      evaluateQrPayload(qr);
      return;
    }

    if (append) {
      const extraUrls = await readFilesToUrls(files);
      const merged = [...queuedPages, ...extraUrls].slice(0, 4);
      await runBatchScan(merged);
      return;
    }

    setOcrResult(null);
    setOcrSource(null);
    setOcrError('');
    setRawText('');
    setShowRawText(false);
    setPreviewUrl(null);
    setQueuedPages([]);
    setScanning(true);
    setProgress(5);

    try {
      const extracted = await extractFromFiles(files, setProgress);
      applyExtractedReceipt(extracted, files[0]?.name || 'document');
    } catch {
      setOcrSource(null);
      setOcrResult(null);
      setOcrError(t.scanner.unreadableTitle);
    } finally {
      setScanning(false);
    }
  };

  const handleFileUpload = (fileOrList) => {
    if (!fileOrList) return;
    if (fileOrList instanceof FileList || Array.isArray(fileOrList)) {
      return handleFilesUpload(fileOrList);
    }
    return handleFilesUpload([fileOrList]);
  };

  const handleRemoveQueuedPage = (idx) => {
    const next = queuedPages.filter((_, i) => i !== idx);
    setQueuedPages(next);
    setPreviewUrl(next[0] || null);
    if (!next.length) {
      setOcrResult(null);
      setOcrSource(null);
      setOcrError('');
      setRawText('');
    }
  };

  const handleManualPhotosSelected = async (fileList) => {
    const urls = await readFilesToUrls(fileList);
    if (!urls.length) return;
    setManualPhotos((prev) => [...prev, ...urls].slice(0, 4));
  };

  const handleRunDemoOcr = () => {
    stopCamera();
    setPreviewUrl(null);
    setQueuedPages([]);
    setRawText('');
    setShowRawText(false);
    setOcrError('');
    setOcrResult(null);
    setOcrSource(null);
    setScanning(true);
    setProgress(25);
    setTimeout(() => {
      setProgress(100);
      setScanning(false);
      setOcrResult({
        ...selectedPreset.device,
        id: `dev-scan-${Date.now()}`,
      });
    }, 900);
  };

  const handleFieldChange = (field, value) => {
    if (ocrError) setOcrError('');
    setOcrResult((prev) => applyDraftFieldChange(prev, field, value));
  };

  const handleManualFieldChange = (field, value) => {
    if (manualError) setManualError('');
    setManualForm((prev) => applyDraftFieldChange(prev, field, value));
  };

  const saveEntryToVault = (draft, proofAssets, onErr, onDone) => {
    if (!draft) return;
    if (saveTarget === 'maintenance' && targetDeviceId && onAddMaintenanceRecord) {
      const targetDev = devices.find((d) => d.id === targetDeviceId) || devices[0];
      const logEntry = {
        id: `log-${Date.now()}`,
        date: draft.purchaseDate || new Date().toISOString().slice(0, 10),
        titleEn: draft.repairTitleEn || 'Maintenance Service',
        titleAr: draft.repairTitleAr || 'صيانة دورية',
        partEn: draft.partEn || 'Verified Part / Inspection',
        partAr: draft.partAr || 'فحص فني معتمد',
        costEgp: maintCovered ? 0 : Number(draft.detectedCostEgp || 0),
        coveredByWarranty: maintCovered,
        techCenterEn: targetDev?.authorizedGroupEn || 'Authorized Service Egypt',
        techCenterAr: targetDev?.authorizedGroupAr || 'مركز الصيانة المعتمد',
      };
      onAddMaintenanceRecord(targetDeviceId, logEntry, proofAssets);
      onDone?.();
      return;
    }

    const cleanNameAr = String(draft.nameAr || '').trim();
    const cleanNameEn = String(draft.nameEn || '').trim();
    const cleanBrand = String(draft.brand || '').trim();
    if (!cleanNameAr && !cleanNameEn && !cleanBrand) {
      onErr?.(t.scanner.saveNeedsName);
      return;
    }
    const brandMeta = resolveBrandInfo(cleanBrand);
    const normalizedDevice = {
      ...draft,
      id: draft.id || `dev-manual-${Date.now()}`,
      nameAr: cleanNameAr || cleanNameEn || cleanBrand,
      nameEn: cleanNameEn || cleanNameAr || cleanBrand,
      brand: brandMeta?.brand || cleanBrand || draft.brandAr || 'Generic',
      brandAr: brandMeta?.brandAr || String(draft.brandAr || '').trim() || cleanBrand || 'غير محدد',
      hotline: draft.hotline || brandMeta?.hotline || '',
      authorizedGroupEn: draft.authorizedGroupEn || brandMeta?.groupEn || '',
      authorizedGroupAr: draft.authorizedGroupAr || brandMeta?.groupAr || '',
    };
    onAddDevice(normalizedDevice, proofAssets);
    onDone?.();
  };

  const handleSaveDevice = () => {
    const proofs = queuedPages.length ? queuedPages : previewUrl ? [previewUrl] : [];
    saveEntryToVault(ocrResult, proofs, setOcrError, () => {
      setOcrError('');
      setOcrResult(null);
      setPreviewUrl(null);
      setQueuedPages([]);
      setRawText('');
      setShowRawText(false);
    });
  };

  const handleSaveManual = () => {
    saveEntryToVault(manualForm, manualPhotos, setManualError, () => {
      setManualError('');
      setManualForm(createEmptyManualForm());
      setManualPhotos([]);
    });
  };

  const switchToManual = () => {
    stopCamera();
    setOcrError('');
    setManualError('');
    setMode('manual');
  };

  const isScanTour =
    tourStepId === 'scan-overview' || tourStepId === 'scan-demo-preview';

  return (
    <div className="space-y-4 pb-28 md:pb-10">
      <div className={getTourBlockClass(false, isScanTour)}>
        <h2 className="text-lg md:text-xl font-extrabold text-slate-900 dark:text-white">
          {t.scanner.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.scanner.subtitle}
        </p>
      </div>

      {/* Packsy 3-Step Horizontal Registration Stepper */}
      <div className={`max-w-xl space-y-2 ${getTourBlockClass(false, isScanTour)}`}>
        <div className="flex items-center gap-0" dir={isAr ? 'rtl' : 'ltr'}>
          {[
            { label: t.scanner.stepMethod, stepNum: 1 },
            { label: t.scanner.stepDetails, stepNum: 2 },
            { label: t.scanner.stepSave, stepNum: 3 },
          ].map((s, idx) => {
            const activeStep =
              mode === 'manual'
                ? manualForm.nameAr || manualForm.brand || manualForm.serial
                  ? 3
                  : 2
                : ocrResult
                ? 3
                : scanning
                ? 2
                : 1;
            const isDone = s.stepNum < activeStep;
            const isCurrent = s.stepNum === activeStep;
            return (
              <React.Fragment key={s.stepNum}>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`h-2.5 w-2.5 rounded-full transition-all ${
                      isCurrent
                        ? 'bg-white ring-[3px] ring-[#22C55E] shadow-[0_0_10px_#22C55E]'
                        : isDone
                        ? 'bg-[#22C55E]'
                        : 'bg-slate-300 dark:bg-[#3A3A42]'
                    }`}
                  />
                  <span
                    className={`text-[10px] sm:text-[11px] font-bold whitespace-nowrap ${
                      isCurrent || isDone
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-400 dark:text-[#7C7C85]'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < 2 && (
                  <div
                    className={`flex-1 mx-2 ${
                      isDone
                        ? 'h-0.5 bg-[#22C55E]'
                        : 'border-t-2 border-dashed border-slate-300 dark:border-[#34343B]'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Mode Switcher (Packsy Matte Capsule + Off-White Active Pill) */}
      <div
        className={`grid grid-cols-3 gap-1 rounded-full border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-1 max-w-xl shadow-sm ${getTourBlockClass(
          false,
          isScanTour
        )}`}
      >
        <button
          onClick={() => {
            setMode('ocr');
            setAntiFakeResult(null);
            setManualError('');
            setScanning(false);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2 text-[11px] sm:text-xs font-extrabold transition-all ${
            mode === 'ocr'
              ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-sm'
              : 'text-slate-600 dark:text-[#9898A0]'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.scanner.modeOcr}</span>
        </button>
        <button
          onClick={() => {
            setMode('manual');
            stopCamera();
            setOcrError('');
            setAntiFakeResult(null);
            setScanning(false);
          }}
          data-testid="mode-manual-tab"
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2 text-[11px] sm:text-xs font-extrabold transition-all ${
            mode === 'manual'
              ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-sm'
              : 'text-slate-600 dark:text-[#9898A0]'
          }`}
        >
          <Pencil className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.scanner.modeManual}</span>
        </button>
        <button
          onClick={() => {
            setMode('antifake');
            setOcrResult(null);
            setOcrError('');
            setManualError('');
            setScanning(false);
          }}
          className={`flex items-center justify-center gap-1.5 rounded-full py-2.5 px-2 text-[11px] sm:text-xs font-extrabold transition-all ${
            mode === 'antifake'
              ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-sm'
              : 'text-slate-600 dark:text-[#9898A0]'
          }`}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span className="truncate">{t.scanner.modeAntiFake}</span>
        </button>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={addPageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFilesUpload(e.target.files, { append: true });
          e.target.value = '';
        }}
      />
      <input
        ref={manualPhotosInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleManualPhotosSelected(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFilesUpload(e.target.files, { append: queuedPages.length > 0 });
          e.target.value = '';
        }}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="hidden"
        onChange={(e) => {
          handleFilesUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={qrGalleryInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleFilesUpload(e.target.files);
          e.target.value = '';
        }}
      />

      {mode === 'manual' ? (
        <div className="max-w-2xl rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 sm:p-6 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#22C55E]/15 text-[#22C55E]">
                  <Pencil className="h-3.5 w-3.5" />
                </span>
                {t.scanner.manualTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {t.scanner.manualSubtitle}
              </p>
            </div>
          </div>

          {devices.length > 0 && (
            <div className={SAVE_TARGET_CAPSULE_CLS}>
              <button
                type="button"
                onClick={() => setSaveTarget('new')}
                className={getSaveTargetBtnClass(saveTarget === 'new')}
              >
                {t.scanner.saveTargetNew}
              </button>
              <button
                type="button"
                onClick={() => setSaveTarget('maintenance')}
                className={getSaveTargetBtnClass(saveTarget === 'maintenance', true)}
              >
                {t.scanner.saveTargetMaint}
              </button>
            </div>
          )}

          {manualError && (
            <div className="rounded-2xl border border-[#EE6352]/40 bg-[#EE6352]/10 px-3.5 py-2.5 text-xs font-bold text-[#EE6352]">
              {manualError}
            </div>
          )}

          {saveTarget === 'new' ? (
            <div className="space-y-4 text-xs">
              {/* Live Warranty Card Preview */}
              <div
                style={{
                  background: `linear-gradient(135deg, ${manualForm.accentFrom || '#10B981'}, ${
                    manualForm.accentTo || '#065F46'
                  })`,
                }}
                className="relative overflow-hidden rounded-3xl p-4 sm:p-5 text-white shadow-lg"
              >
                <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#111113] shadow-sm">
                    <Sparkles className="h-3 w-3 text-[#22C55E]" />
                    <span>{manualForm.brand || t.appName}</span>
                  </span>
                  <span className="rounded-full bg-black/25 backdrop-blur-sm px-2.5 py-1 text-[10px] font-bold text-white/95">
                    {t.scanner.liveCardLabel}
                  </span>
                </div>

                <div className="relative z-10 mt-4 space-y-1">
                  <p className="text-sm sm:text-base font-black tracking-tight text-white line-clamp-1">
                    {(isAr ? manualForm.nameAr : manualForm.nameEn) ||
                      (CATEGORY_OPTIONS.find((opt) => opt.value === manualForm.category)?.[
                        isAr ? 'ar' : 'en'
                      ] ??
                        t.appName)}
                  </p>
                  <p className="font-mono text-base sm:text-lg font-black tracking-wider text-white/95">
                    {manualForm.serial || manualForm.model || 'EG-XXXX-2026'}
                  </p>
                </div>

                <div className="relative z-10 mt-4 flex items-center justify-between gap-2 border-t border-white/20 pt-3 text-[11px]">
                  <div className="flex items-center gap-2 font-mono font-bold text-white/90">
                    <span>{manualForm.purchaseDate || '—'}</span>
                    <span>→</span>
                    <span>{manualForm.expiryDate || '—'}</span>
                  </div>
                  <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                    {manualForm.warrantyYears ? `${manualForm.warrantyYears}Y` : '—'}
                  </span>
                </div>
              </div>

              {/* Horizontal Scrollable Packsy Category Pill Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {CATEGORY_OPTIONS.map((opt) => {
                  const isActiveCat = manualForm.category === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleManualFieldChange('category', opt.value)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-all border ${
                        isActiveCat
                          ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] border-transparent shadow-sm'
                          : 'bg-[#F7F7F9] dark:bg-[#111113] text-slate-600 dark:text-slate-300 border-black/[0.06] dark:border-white/[0.08] hover:border-[#22C55E]/50'
                      }`}
                    >
                      {isAr ? opt.ar : opt.en}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldCategory}
                  </label>
                  <select
                    value={manualForm.category}
                    onChange={(e) => handleManualFieldChange('category', e.target.value)}
                    data-testid="manual-category-select"
                    className={MATTE_INPUT_CLS}
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.ar : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldBrand}
                  </label>
                  <input
                    type="text"
                    value={manualForm.brand}
                    placeholder={isAr ? 'مثال: توشيبا / شارب / إل جي' : 'e.g. Toshiba / Sharp / LG'}
                    onChange={(e) => handleManualFieldChange('brand', e.target.value)}
                    data-testid="manual-brand-input"
                    className={MATTE_INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  {t.scanner.fieldName}
                </label>
                <input
                  type="text"
                  value={isAr ? manualForm.nameAr : manualForm.nameEn}
                  placeholder={isAr ? 'مثال: غسالة توشيبا فوق أوتوماتيك 10 كيلو' : 'e.g. Toshiba Top-Load Washer 10kg'}
                  onChange={(e) =>
                    handleManualFieldChange(isAr ? 'nameAr' : 'nameEn', e.target.value)
                  }
                  data-testid="manual-name-input"
                  className={MATTE_INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldModel}
                  </label>
                  <input
                    type="text"
                    value={manualForm.model}
                    placeholder={isAr ? 'مثال: TW-BK100GFE' : 'e.g. TW-BK100GFE'}
                    onChange={(e) => handleManualFieldChange('model', e.target.value)}
                    data-testid="manual-model-input"
                    className={`${MATTE_INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldSerial}
                  </label>
                  <input
                    type="text"
                    value={manualForm.serial}
                    placeholder={isAr ? 'اكتب السيريال / الكود' : 'Enter warranty / serial code'}
                    onChange={(e) => handleManualFieldChange('serial', e.target.value)}
                    data-testid="manual-serial-input"
                    className={`${MATTE_INPUT_CLS} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldRetailer}
                  </label>
                  <input
                    type="text"
                    value={manualForm.retailerEn}
                    placeholder={isAr ? 'بي تك / العربي' : 'B.Tech / El Araby'}
                    onChange={(e) => handleManualFieldChange('retailerEn', e.target.value)}
                    className={MATTE_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldDate}
                  </label>
                  <input
                    type="date"
                    value={manualForm.purchaseDate}
                    onChange={(e) => handleManualFieldChange('purchaseDate', e.target.value)}
                    className={`${MATTE_INPUT_CLS} font-mono`}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.fieldYears}
                  </label>
                  <select
                    value={manualForm.warrantyYears}
                    onChange={(e) =>
                      handleManualFieldChange('warrantyYears', Number(e.target.value))
                    }
                    className={MATTE_INPUT_CLS}
                  >
                    <option value={0}>—</option>
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                    <option value={7}>7</option>
                    <option value={10}>10</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 text-[11px] border-t border-black/[0.06] dark:border-white/[0.08]">
                <span className="text-slate-500 dark:text-slate-400 font-semibold">{t.vault.expires}</span>
                <span className="rounded-full bg-[#22C55E]/15 px-3 py-0.5 font-mono font-extrabold text-[#16A34A] dark:text-[#22C55E]">
                  {manualForm.expiryDate || '—'}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  {t.scanner.chooseTargetDevice}
                </label>
                <select
                  value={targetDeviceId}
                  onChange={(e) => setTargetDeviceId(e.target.value)}
                  className={MATTE_INPUT_CLS}
                >
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {isAr ? d.nameAr : d.nameEn} ({d.model})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-400 block mb-1">
                  {t.scanner.repairTitleLabel}
                </label>
                <input
                  type="text"
                  value={isAr ? manualForm.repairTitleAr : manualForm.repairTitleEn}
                  onChange={(e) =>
                    handleManualFieldChange(
                      isAr ? 'repairTitleAr' : 'repairTitleEn',
                      e.target.value
                    )
                  }
                  className={MATTE_INPUT_CLS}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.partLabel}
                  </label>
                  <input
                    type="text"
                    value={isAr ? manualForm.partAr : manualForm.partEn}
                    onChange={(e) =>
                      handleManualFieldChange(isAr ? 'partAr' : 'partEn', e.target.value)
                    }
                    className={MATTE_INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">
                    {t.scanner.costLabel}
                  </label>
                  <input
                    type="number"
                    disabled={maintCovered}
                    value={maintCovered ? 0 : manualForm.detectedCostEgp || 0}
                    onChange={(e) =>
                      handleManualFieldChange('detectedCostEgp', Number(e.target.value) || 0)
                    }
                    className={`${MATTE_INPUT_CLS} font-mono disabled:opacity-50`}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={maintCovered}
                  onChange={(e) => setMaintCovered(e.target.checked)}
                  className="h-4 w-4 accent-[#22C55E] rounded"
                />
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {t.scanner.coveredToggle}
                </span>
              </label>
            </div>
          )}

          {/* Optional Proof Photos */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => manualPhotosInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F7F7F9] dark:bg-[#111113] px-3.5 py-2 text-xs font-bold text-slate-800 dark:text-white hover:border-[#22C55E]/50 transition-colors"
            >
              <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t.scanner.attachOptionalBtn}</span>
            </button>
            {manualPhotos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {manualPhotos.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative h-14 w-14 rounded-xl overflow-hidden border border-emerald-500/40"
                  >
                    <img src={src} alt={`proof-${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setManualPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-0.5 right-0.5 rounded-full bg-black/70 p-0.5 text-white"
                      aria-label="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={handleSaveManual}
            data-testid="save-manual-btn"
            className="w-full flex items-center justify-center gap-2 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3.5 px-5 text-xs font-extrabold shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>
              {saveTarget === 'maintenance' ? t.scanner.saveMaintBtn : t.scanner.addToVault}
            </span>
          </motion.button>
        </div>
      ) : (
      /* Responsive 2-Column Layout on Desktop */
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* Left Column: Live Camera / AR Viewfinder & Input Actions */}
        <div
          className={`space-y-3 p-1 ${getTourBlockClass(
            tourStepId === 'scan-overview',
            isScanTour,
            true
          )}`}
        >
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer?.files?.length) handleFilesUpload(e.dataTransfer.files);
            }}
            className={`relative h-64 md:h-80 w-full overflow-hidden rounded-3xl border bg-[#111113] shadow-xl transition-colors ${
              dragOver ? 'border-[#22C55E] ring-2 ring-[#22C55E]/40' : 'border-black/[0.08] dark:border-white/[0.08]'
            }`}
          >
            {/* Captured / Uploaded File Preview */}
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="absolute inset-0 h-full w-full object-contain bg-slate-950/95 p-2"
              />
            )}

            {/* Subtle grid background when idle */}
            {!previewUrl && (
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage: 'radial-gradient(#22C55E 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              />
            )}

            {/* AR Corner Brackets */}
            <div className="absolute inset-4 pointer-events-none z-10">
              <div className="absolute top-0 left-0 h-7 w-7 border-t-4 border-l-4 border-[#22C55E] rounded-tl-xl" />
              <div className="absolute top-0 right-0 h-7 w-7 border-t-4 border-r-4 border-[#22C55E] rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 h-7 w-7 border-b-4 border-l-4 border-[#22C55E] rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 h-7 w-7 border-b-4 border-r-4 border-[#22C55E] rounded-br-xl" />
            </div>

            {/* Animated Scanning Laser Beam */}
            {(scanning || !previewUrl) && (
              <motion.div
                animate={{ y: [20, 225, 20] }}
                transition={{
                  duration: scanning ? 1.0 : 2.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute left-6 right-6 z-10 h-0.5 bg-gradient-to-r from-transparent via-[#22C55E] to-transparent shadow-[0_0_16px_4px_rgba(34,197,94,0.65)] pointer-events-none"
              />
            )}

            {/* Center Idle / Scanning Overlay */}
            {(scanning || !previewUrl) && (
              <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center bg-[#0E0E10]/50">
                {scanning ? (
                  <div className="space-y-3 w-full max-w-[230px]">
                    <Sparkles className="mx-auto h-9 w-9 text-[#22C55E] animate-pulse" />
                    <p className="text-xs font-bold text-[#22C55E]">
                      {t.scanner.scanning} ({progress}%)
                    </p>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        style={{ width: `${progress}%` }}
                        className="h-full bg-[#22C55E] transition-all duration-300"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <ScanLine className="mx-auto h-10 w-10 text-[#22C55E]" />
                    <p className="text-xs font-medium text-slate-200 max-w-[260px]">
                      {mode === 'ocr' ? t.scanner.ocrHint : t.scanner.antiFakeHint}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-2xl border border-[#F5C84C]/35 bg-[#F5C84C]/10 p-3.5 text-xs space-y-2 text-amber-800 dark:text-[#F5C84C]">
              <p className="font-medium leading-relaxed">{cameraError}</p>
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C84C] px-3.5 py-1.5 text-[11px] font-extrabold text-[#111113]"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{isAr ? 'فتح كاميرا الجهاز مباشرة' : 'Use Native Device Camera'}</span>
              </button>
            </div>
          )}

          {/* Action Buttons: Camera + Gallery + PDF/Word */}
          {mode === 'ocr' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => (cameraActive ? stopCamera() : openCameraFlow())}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3 px-4 text-xs font-extrabold shadow-md"
                >
                  <Camera className="h-4 w-4" />
                  <span>{cameraActive ? t.scanner.stopCamera : t.scanner.openCamera}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  disabled={scanning}
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#19191C] py-3 px-4 text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                >
                  <ImageIcon className="h-4 w-4 text-[#22C55E]" />
                  <span>{t.scanner.uploadGallery}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  disabled={scanning}
                  onClick={() => docInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#19191C] py-3 px-4 text-xs font-bold text-slate-900 dark:text-white disabled:opacity-50"
                >
                  <FileUp className="h-4 w-4 text-[#F5C84C]" />
                  <span>{t.scanner.uploadDoc}</span>
                </motion.button>
              </div>

              {/* Multi-Page Document Queue Strip */}
              {queuedPages.length > 0 && (
                <div
                  data-testid="multipage-strip"
                  className="rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-3.5 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {t.scanner.pagesSelectedLabel} ({queuedPages.length}/4)
                    </span>
                    <div className="flex items-center gap-2">
                      {queuedPages.length > 1 && !scanning && (
                        <button
                          type="button"
                          onClick={() => runBatchScan(queuedPages)}
                          className="rounded-lg bg-emerald-500/15 px-2 py-1 font-extrabold text-emerald-700 dark:text-emerald-300"
                        >
                          {t.scanner.scanAllPagesBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setQueuedPages([]);
                          setPreviewUrl(null);
                          setOcrResult(null);
                          setOcrError('');
                        }}
                        className="text-slate-400 hover:text-rose-500 font-semibold"
                      >
                        {t.scanner.clearPagesBtn}
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {queuedPages.map((src, idx) => (
                      <div
                        key={idx}
                        onClick={() => setPreviewUrl(src)}
                        className={`relative h-14 w-14 cursor-pointer rounded-2xl overflow-hidden border-2 transition-all ${
                          previewUrl === src ? 'border-[#22C55E]' : 'border-black/[0.08] dark:border-white/10'
                        }`}
                      >
                        <img src={src} alt={`page-${idx + 1}`} className="h-full w-full object-cover" />
                        <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[9px] font-bold text-white text-center py-0.5">
                          {t.scanner.pageLabel} {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveQueuedPage(idx);
                          }}
                          className="absolute top-0.5 right-0.5 rounded-full bg-black/75 p-0.5 text-white"
                          aria-label="Remove page"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                    {queuedPages.length < 4 && (
                      <button
                        type="button"
                        disabled={scanning}
                        onClick={() => addPageInputRef.current?.click()}
                        data-testid="add-extra-page-btn"
                        className="flex h-14 items-center gap-1 rounded-2xl border border-dashed border-[#22C55E]/50 bg-[#22C55E]/10 px-3.5 text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E] hover:bg-[#22C55E]/15"
                      >
                        {t.scanner.addPageBtn}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Photo Clarity Tip Note */}
              <div
                data-testid="photo-clarity-note"
                className="flex items-start gap-2.5 rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-3.5 text-xs shadow-sm"
              >
                <Lightbulb className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-800 dark:text-white">{t.scanner.photoTipsTitle} </strong>
                  {t.scanner.photoTipsDesc}
                </p>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => (cameraActive ? stopCamera() : openCameraFlow())}
                className="flex items-center justify-center gap-2 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3 px-4 text-xs font-extrabold shadow-md"
              >
                <Camera className="h-4 w-4" />
                <span>{cameraActive ? t.scanner.stopCamera : t.scanner.openCamera}</span>
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                disabled={scanning}
                onClick={() => qrGalleryInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#19191C] py-3 px-4 text-xs font-bold text-slate-900 dark:text-white"
              >
                <ImageIcon className="h-4 w-4 text-[#22C55E]" />
                <span>{t.scanner.scanQrImage}</span>
              </motion.button>
            </div>
          )}
        </div>

        {/* Right Column: Editable Extraction Form / Demo Samples / QR Result */}
        <div className="space-y-3">
          {mode === 'ocr' && (
            <>
              {ocrError && (
                <div
                  data-testid="ocr-error-banner"
                  className="rounded-3xl border border-[#EE6352]/40 bg-[#EE6352]/10 dark:bg-[#19191C] p-4 space-y-3 text-[#EE6352]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-[#EE6352]" />
                      <div className="space-y-1">
                        <p className="text-xs font-extrabold">{ocrError}</p>
                        {!ocrResult && (
                          <p className="text-[11px] leading-relaxed text-[#EE6352]/90 dark:text-rose-200/90">
                            {t.scanner.unreadableDesc}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOcrError('');
                        setRawText('');
                        setShowRawText(false);
                      }}
                      className="text-[11px] font-bold underline shrink-0"
                    >
                      {t.scanner.scanAgain}
                    </button>
                  </div>
                  {!ocrResult && (
                    <button
                      type="button"
                      onClick={switchToManual}
                      data-testid="error-manual-fallback-btn"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-4 py-2 text-[11px] font-extrabold shadow-sm"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{t.scanner.manualFallbackBtn}</span>
                    </button>
                  )}
                  {!ocrResult && rawText && (
                    <pre className="mt-2 max-h-28 overflow-y-auto rounded-2xl bg-[#111113] p-3 text-[10px] text-slate-300 whitespace-pre-wrap font-mono border border-white/[0.08]">
                      {rawText}
                    </pre>
                  )}
                </div>
              )}

              {!ocrResult ? (
                <div
                  className={`rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 sm:p-5 space-y-3.5 shadow-sm ${getTourBlockClass(
                    false,
                    isScanTour
                  )}`}
                >
                  <label className="text-xs font-extrabold text-slate-900 dark:text-white block">
                    {t.scanner.chooseSample}
                  </label>
                  <div className="space-y-2">
                    {OCR_SAMPLE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => setSelectedPresetId(preset.id)}
                        className={`w-full text-start rounded-2xl border p-3.5 text-xs font-bold transition-all ${
                          selectedPresetId === preset.id
                            ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#16A34A] dark:text-[#22C55E]'
                            : 'border-black/[0.06] dark:border-white/[0.08] bg-[#F7F7F9] dark:bg-[#111113] text-slate-700 dark:text-slate-300 hover:border-[#22C55E]/40'
                        }`}
                      >
                        {isAr ? preset.labelAr : preset.labelEn}
                      </button>
                    ))}
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    disabled={scanning}
                    onClick={handleRunDemoOcr}
                    className="w-full rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3.5 text-xs font-extrabold shadow-md disabled:opacity-60"
                  >
                    {t.scanner.startScan}
                  </motion.button>
                </div>
              ) : (
                <AnimatePresence>
                  <motion.div
                    ref={extractedRef}
                    id="tour-scan-extracted"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`scroll-mt-20 rounded-3xl border bg-white dark:bg-[#19191C] p-4 sm:p-5 space-y-3.5 shadow-sm transition-all ${
                      tourStepId === 'scan-demo-preview'
                        ? getTourBlockClass(true, true, true)
                        : 'border-[#22C55E]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 text-[#16A34A] dark:text-[#22C55E]">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <h3 className="text-sm font-extrabold">{t.scanner.extractedTitle}</h3>
                      </div>
                      {ocrSource && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-bold ${
                            ocrSource === 'gemini'
                              ? 'bg-[#22C55E]/15 text-[#16A34A] dark:text-[#22C55E] border border-[#22C55E]/30'
                              : 'bg-[#F7F7F9] dark:bg-[#111113] text-slate-600 dark:text-slate-300 border border-black/[0.06] dark:border-white/[0.08]'
                          }`}
                        >
                          <Sparkles className="h-3 w-3 shrink-0" />
                          {ocrSource === 'gemini'
                            ? t.scanner.ocrBadgeSmart
                            : t.scanner.ocrBadgeLocal}
                        </span>
                      )}
                    </div>

                    {/* Save Destination Toggle: New Appliance vs Maintenance Receipt */}
                    {devices.length > 0 && (
                      <div className={SAVE_TARGET_CAPSULE_CLS}>
                        <button
                          type="button"
                          onClick={() => setSaveTarget('new')}
                          className={getSaveTargetBtnClass(saveTarget === 'new')}
                        >
                          {t.scanner.saveTargetNew}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSaveTarget('maintenance')}
                          className={getSaveTargetBtnClass(saveTarget === 'maintenance', true)}
                        >
                          {t.scanner.saveTargetMaint}
                        </button>
                      </div>
                    )}

                    {saveTarget === 'new' ? (
                      /* Editable Extracted Fields for New Appliance */
                      <div className="rounded-2xl bg-[#F7F7F9]/60 dark:bg-[#141416] border border-black/[0.05] dark:border-white/[0.06] p-3.5 text-xs space-y-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          {t.scanner.fieldName}
                        </label>
                        <input
                          type="text"
                          value={isAr ? ocrResult.nameAr : ocrResult.nameEn}
                          onChange={(e) =>
                            handleFieldChange(isAr ? 'nameAr' : 'nameEn', e.target.value)
                          }
                          className={MATTE_INPUT_CLS}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.fieldBrand}
                          </label>
                          <input
                            type="text"
                            value={ocrResult.brand}
                            onChange={(e) => handleFieldChange('brand', e.target.value)}
                            className={MATTE_INPUT_CLS}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.fieldModel}
                          </label>
                          <input
                            type="text"
                            value={ocrResult.model}
                            onChange={(e) => handleFieldChange('model', e.target.value)}
                            className={`${MATTE_INPUT_CLS} font-mono`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          {t.scanner.fieldSerial}
                        </label>
                        <input
                          type="text"
                          value={ocrResult.serial}
                          onChange={(e) => handleFieldChange('serial', e.target.value)}
                          className={`${MATTE_INPUT_CLS} font-mono`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.fieldDate}
                          </label>
                          <input
                            type="date"
                            value={ocrResult.purchaseDate}
                            onChange={(e) =>
                              handleFieldChange('purchaseDate', e.target.value)
                            }
                            className={`${MATTE_INPUT_CLS} font-mono`}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.fieldYears}
                          </label>
                          <select
                            value={ocrResult.warrantyYears}
                            onChange={(e) =>
                              handleFieldChange('warrantyYears', Number(e.target.value))
                            }
                            className={MATTE_INPUT_CLS}
                          >
                            <option value={0}>—</option>
                            <option value={1}>1</option>
                            <option value={2}>2</option>
                            <option value={3}>3</option>
                            <option value={5}>5</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-between pt-2 text-[11px] border-t border-black/[0.06] dark:border-white/[0.08]">
                        <span className="text-slate-500 dark:text-slate-400 font-semibold">{t.vault.expires}</span>
                        <span className="rounded-full bg-[#22C55E]/15 px-3 py-0.5 font-mono font-extrabold text-[#16A34A] dark:text-[#22C55E]">
                          {ocrResult.expiryDate || '—'}
                        </span>
                      </div>
                    </div>
                    ) : (
                      /* Maintenance Receipt Form for Existing Device */
                      <div className="rounded-2xl bg-[#F7F7F9]/60 dark:bg-[#141416] border border-black/[0.05] dark:border-white/[0.06] p-3.5 text-xs space-y-2.5">
                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.chooseTargetDevice}
                          </label>
                          <select
                            value={targetDeviceId}
                            onChange={(e) => setTargetDeviceId(e.target.value)}
                            className={MATTE_INPUT_CLS}
                          >
                            {devices.map((d) => (
                              <option key={d.id} value={d.id}>
                                {isAr ? d.nameAr : d.nameEn} ({d.model})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-400 block mb-1">
                            {t.scanner.repairTitleLabel}
                          </label>
                          <input
                            type="text"
                            value={isAr ? ocrResult.repairTitleAr : ocrResult.repairTitleEn}
                            onChange={(e) =>
                              handleFieldChange(
                                isAr ? 'repairTitleAr' : 'repairTitleEn',
                                e.target.value
                              )
                            }
                            className={MATTE_INPUT_CLS}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 block mb-1">
                              {t.scanner.partLabel}
                            </label>
                            <input
                              type="text"
                              value={isAr ? ocrResult.partAr : ocrResult.partEn}
                              onChange={(e) =>
                                handleFieldChange(isAr ? 'partAr' : 'partEn', e.target.value)
                              }
                              className={MATTE_INPUT_CLS}
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 block mb-1">
                              {t.scanner.costLabel}
                            </label>
                            <input
                              type="number"
                              disabled={maintCovered}
                              value={maintCovered ? 0 : ocrResult.detectedCostEgp || 0}
                              onChange={(e) =>
                                handleFieldChange('detectedCostEgp', Number(e.target.value) || 0)
                              }
                              className={`${MATTE_INPUT_CLS} font-mono disabled:opacity-50`}
                            />
                          </div>
                        </div>

                        <label className="flex items-center gap-2 pt-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={maintCovered}
                            onChange={(e) => setMaintCovered(e.target.checked)}
                            className="h-4 w-4 accent-[#22C55E] rounded"
                          />
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {t.scanner.coveredToggle}
                          </span>
                        </label>
                      </div>
                    )}

                    {rawText && (
                      <div>
                        <button
                          onClick={() => setShowRawText((s) => !s)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#16A34A] dark:text-[#22C55E]"
                        >
                          {showRawText ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                          <span>{t.scanner.rawTextToggle}</span>
                        </button>
                        {showRawText && (
                          <pre className="mt-1.5 max-h-28 overflow-y-auto rounded-2xl bg-[#111113] p-3 text-[10px] text-slate-300 whitespace-pre-wrap font-mono border border-white/[0.08]">
                            {rawText}
                          </pre>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={handleSaveDevice}
                        className="flex items-center justify-center gap-1.5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3 px-3 text-[11px] sm:text-xs font-extrabold leading-tight text-center shadow-md"
                      >
                        <Plus className="h-4 w-4 shrink-0" />
                        <span>
                          {saveTarget === 'maintenance'
                            ? t.scanner.saveMaintBtn
                            : t.scanner.addToVault}
                        </span>
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => {
                          setOcrResult(null);
                          setOcrSource(null);
                          setOcrError('');
                          setPreviewUrl(null);
                          setQueuedPages([]);
                          setRawText('');
                          setShowRawText(false);
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-full border border-black/[0.08] dark:border-white/[0.1] bg-[#F7F7F9] dark:bg-[#111113] py-3 text-xs font-bold text-slate-800 dark:text-white"
                      >
                        <RefreshCw className="h-4 w-4" />
                        {t.scanner.scanAgain}
                      </motion.button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}
            </>
          )}

          {mode === 'antifake' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  disabled={scanning}
                  onClick={() =>
                    setAntiFakeResult({
                      status: 'genuine',
                      payload: 'DAMANTY:EG-GEN-2026-441',
                    })
                  }
                  className="rounded-full border border-[#22C55E]/35 bg-[#22C55E]/15 py-3 px-4 text-xs font-extrabold text-[#16A34A] dark:text-[#22C55E]"
                >
                  {t.scanner.testGenuine}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  disabled={scanning}
                  onClick={() =>
                    setAntiFakeResult({
                      status: 'counterfeit',
                      payload: 'UNVERIFIED-PART-9921',
                    })
                  }
                  className="rounded-full border border-[#EE6352]/35 bg-[#EE6352]/15 py-3 px-4 text-xs font-extrabold text-[#EE6352]"
                >
                  {t.scanner.testCounterfeit}
                </motion.button>
              </div>

              <AnimatePresence>
                {antiFakeResult?.status === 'genuine' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-3xl border border-[#22C55E]/35 bg-[#22C55E]/10 dark:bg-[#19191C] p-4 sm:p-5 space-y-2 shadow-sm"
                  >
                    <div className="flex items-center gap-2 text-[#16A34A] dark:text-[#22C55E]">
                      <ShieldCheck className="h-6 w-6" />
                      <h3 className="text-sm font-extrabold">{t.scanner.genuineTitle}</h3>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      {t.scanner.genuineDesc}
                    </p>
                    {antiFakeResult.payload && (
                      <p className="text-[11px] font-mono text-[#16A34A] dark:text-[#22C55E] break-all">
                        {t.scanner.qrScannedLabel} {antiFakeResult.payload}
                      </p>
                    )}
                  </motion.div>
                )}

                {antiFakeResult?.status === 'counterfeit' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-3xl border border-[#EE6352]/40 bg-[#EE6352]/10 dark:bg-[#19191C] p-4 sm:p-5 space-y-3 shadow-sm"
                  >
                    <div className="flex items-center gap-2 text-[#EE6352]">
                      <ShieldAlert className="h-6 w-6" />
                      <h3 className="text-sm font-extrabold">{t.scanner.counterfeitTitle}</h3>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">
                      {t.scanner.counterfeitDesc}
                    </p>
                    {antiFakeResult.payload && (
                      <p className="text-[11px] font-mono text-[#EE6352] break-all">
                        {t.scanner.qrScannedLabel} {antiFakeResult.payload}
                      </p>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      onClick={async () => {
                        await reportFraudOnCloud({
                          qrPayload: antiFakeResult.payload,
                          notes: 'Reported via Damanty Anti-Counterfeit Scanner',
                        });
                        setReported(true);
                      }}
                      className="w-full rounded-full bg-[#EE6352] py-3 text-xs font-extrabold text-white shadow-md"
                    >
                      {reported ? t.scanner.reported : t.scanner.reportFraud}
                    </motion.button>
                  </motion.div>
                )}

                {antiFakeResult?.status === 'not_found' && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-3xl border border-[#F5C84C]/40 bg-[#F5C84C]/10 dark:bg-[#19191C] p-4 text-xs font-semibold text-amber-800 dark:text-[#F5C84C]"
                  >
                    {t.scanner.noQrFound}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
      )}

      {/* Branded In-App Camera Permission Prompt Dialog */}
      <AnimatePresence>
        {cameraPromptOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => setCameraPromptOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-6 shadow-2xl text-center space-y-4"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#22C55E]/15 text-[#22C55E]">
                <Camera className="h-7 w-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {isAr ? 'إذن فتح الكاميرا — ضمانتي' : 'Allow Camera Access — Damanty'}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {isAr
                    ? 'يحتاج ضمانتي إذن الكاميرا لتصوير فاتورة الضمان أو فحص كود QR مباشرة من داخل التطبيق بأمان.'
                    : 'Damanty needs camera access to snap warranty receipts and verify spare-part QR codes directly inside the app.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleAcceptCameraPermission}
                  className="w-full rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3.5 text-xs font-extrabold shadow-lg"
                >
                  {isAr ? 'موافق — فتح الكاميرا' : 'Accept & Open Camera'}
                </motion.button>
                <button
                  type="button"
                  onClick={() => setCameraPromptOpen(false)}
                  className="w-full rounded-full border border-black/[0.08] dark:border-white/[0.1] py-2.5 text-[11px] font-bold text-slate-600 dark:text-slate-300"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen App-Native Interactive Camera Viewfinder Modal */}
      <AnimatePresence>
        {cameraActive && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[65] bg-black flex flex-col justify-between"
          >
            {/* Top Bar */}
            <div className="relative z-20 flex items-center justify-between px-4 pt-safe py-3 bg-gradient-to-b from-black/80 to-transparent">
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full bg-white/15 backdrop-blur-md p-2.5 text-white hover:bg-white/25"
                aria-label={t.scanner.stopCamera}
              >
                <X className="h-5 w-5" />
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-xs font-extrabold text-emerald-300">
                <ScanLine className="h-3.5 w-3.5" />
                {mode === 'ocr'
                  ? isAr
                    ? 'كاميرا ضمانتي — مسح الفاتورة'
                    : 'Damanty Cam — Receipt Scan'
                  : isAr
                  ? 'كاميرا ضمانتي — فحص QR'
                  : 'Damanty Cam — Verify QR'}
              </span>

              <button
                type="button"
                onClick={() => {
                  const next = facingMode === 'environment' ? 'user' : 'environment';
                  setFacingMode(next);
                  requestLiveCamera(next);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-md px-3 py-2 text-xs font-bold text-white"
              >
                <SwitchCamera className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">{t.scanner.switchCamera}</span>
              </button>
            </div>

            {/* Live Full Camera Stream + AR Frame Reticle */}
            <div className="relative flex-1 overflow-hidden flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute top-3 inset-x-4 z-20 flex justify-center">
                <span className="rounded-full bg-black/75 border border-emerald-400/40 px-3 py-1 text-[11px] font-bold text-emerald-200 backdrop-blur-md text-center">
                  {t.scanner.cameraGuidePill}
                </span>
              </div>
              <div className="pointer-events-none absolute inset-x-8 inset-y-12 md:inset-x-24 md:inset-y-16">
                <div className="absolute top-0 left-0 h-10 w-10 border-t-4 border-l-4 border-emerald-400 rounded-tl-2xl" />
                <div className="absolute top-0 right-0 h-10 w-10 border-t-4 border-r-4 border-emerald-400 rounded-tr-2xl" />
                <div className="absolute bottom-0 left-0 h-10 w-10 border-b-4 border-l-4 border-emerald-400 rounded-bl-2xl" />
                <div className="absolute bottom-0 right-0 h-10 w-10 border-b-4 border-r-4 border-emerald-400 rounded-br-2xl" />
                <motion.div
                  animate={{ y: ['10%', '85%', '10%'] }}
                  transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-0.5 w-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_16px_4px_rgba(16,185,129,0.75)]"
                />
              </div>
            </div>

            {/* Native-Style Camera Bottom Shutter Deck */}
            <div className="relative z-20 flex items-center justify-around px-6 pb-safe py-5 bg-gradient-to-t from-black/90 via-black/70 to-transparent">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  galleryInputRef.current?.click();
                }}
                className="flex flex-col items-center gap-1 text-white/85 hover:text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md">
                  <ImageIcon className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold">
                  {isAr ? 'المعرض' : 'Gallery'}
                </span>
              </button>

              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={captureFromCamera}
                aria-label={mode === 'ocr' ? t.scanner.capturePhoto : t.scanner.captureQr}
                className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-white p-1.5 shadow-2xl shadow-emerald-500/40"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-400 text-slate-950">
                  <Camera className="h-6 w-6 stroke-[2.4]" />
                </span>
              </motion.button>

              <button
                type="button"
                onClick={stopCamera}
                className="flex flex-col items-center gap-1 text-white/85 hover:text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-md">
                  <X className="h-5 w-5" />
                </span>
                <span className="text-[10px] font-bold">
                  {isAr ? 'إغلاق' : 'Close'}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
