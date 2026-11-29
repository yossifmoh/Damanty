import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  AlertTriangle,
  PhoneCall,
  Calendar,
  Wrench,
  ArrowLeftRight,
  RotateCw,
  X,
  CheckCircle2,
  Sparkles,
  Copy,
  Check,
  Tv,
  Wind,
  Refrigerator,
  Waves,
  Microwave,
  Image as ImageIcon,
  Lock,
  Trash2,
  Plus,
  Pencil,
  KeyRound,
  Search,
  ScanLine,
} from 'lucide-react';
import QrCodeSvg from './QrCodeSvg';
import { getTourBlockClass } from '../utils/tourFocus';
import {
  getPhotosForDevice,
  savePhotoDoc,
  deletePhotoDoc,
} from '../utils/photoVault';
import {
  syncProofToCloud,
  createTransferOnCloud,
  claimTransferOnCloud,
  bookServiceOnCloud,
  uploadPhotoToCloud,
  fetchCloudPhotoAsDataUrl,
  deleteCloudPhoto,
} from '../utils/cloudSync';

const CategoryIcon = ({ category, className = 'w-5 h-5' }) => {
  switch (category) {
    case 'washer':
      return <Waves className={className} />;
    case 'ac':
      return <Wind className={className} />;
    case 'fridge':
      return <Refrigerator className={className} />;
    case 'tv':
      return <Tv className={className} />;
    default:
      return <Microwave className={className} />;
  }
};

function WarrantyRouteBar({ remainingPct = 100, isExpiring = false }) {
  const safeRem = Math.max(0, Math.min(100, Number(remainingPct || 0)));
  const elapsedPct = Math.max(12, Math.min(92, 100 - safeRem));
  const dotColor = isExpiring ? '#F5C84C' : '#22C55E';

  return (
    <div className="relative flex items-center gap-0 py-1.5" dir="ltr">
      <span
        className="h-2.5 w-2.5 rounded-full shrink-0"
        style={{ backgroundColor: dotColor }}
      />
      <div
        className="h-0.5 shrink-0 transition-all duration-700"
        style={{
          width: `calc(${elapsedPct}% - 10px)`,
          backgroundColor: dotColor,
        }}
      />
      <span
        className="h-3.5 w-3.5 rounded-full bg-white shrink-0 z-10 border-[3px]"
        style={{
          borderColor: dotColor,
          boxShadow: `0 0 10px ${dotColor}`,
        }}
      />
      <div className="flex-1 border-t-2 border-dashed border-slate-300 dark:border-[#34343B]" />
      <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-[#3A3A42] shrink-0" />
    </div>
  );
}

function VaultVerticalTimeline({ device, photosCount, isAr, t }) {
  const milestones = [
    {
      key: 'purchase',
      state: 'done',
      title: t.vault.routePurchased,
      meta: [device.purchaseDate || '—', isAr ? device.retailerAr : device.retailerEn]
        .filter(Boolean)
        .join(' • '),
    },
    {
      key: 'proof',
      state: 'done',
      title: t.vault.routeVerified,
      meta: `${
        photosCount > 0
          ? `${photosCount} ${t.vault.viewPhotosCount}`
          : t.vault.verifiedBy
      } • ${device.serial || device.model || ''}`,
    },
    ...(device.maintenanceLog || []).slice(0, 3).map((log) => ({
      key: log.id,
      state: 'done',
      title: isAr ? log.titleAr : log.titleEn,
      meta: `${log.date} • ${
        log.coveredByWarranty ? t.vault.covered : `${log.costEgp} ${t.vault.paid}`
      }`,
    })),
    {
      key: 'active',
      state: 'active',
      title: t.vault.routeActiveCoverage,
      meta: `${device.daysLeft || 0} ${t.vault.daysLeft} • ${device.remainingPct || 0}%`,
    },
    {
      key: 'end',
      state: 'future',
      title: t.vault.routeExpectedEnd,
      meta: device.expiryDate || '—',
    },
  ];

  return (
    <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 space-y-2.5">
      <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
        {t.vault.routeTimelineTitle}
      </h4>
      <div className="space-y-0">
        {milestones.map((item, idx) => {
          const isLast = idx === milestones.length - 1;
          const nextIsFuture = milestones[idx + 1]?.state === 'future';
          return (
            <div key={item.key} className="flex items-stretch gap-3">
              <div className="flex flex-col items-center pt-1">
                {item.state === 'active' ? (
                  <span
                    className="h-3.5 w-3.5 rounded-full bg-white border-[3px] shrink-0"
                    style={{
                      borderColor:
                        device.status === 'expiring_soon' ? '#F5C84C' : '#22C55E',
                      boxShadow: `0 0 12px ${
                        device.status === 'expiring_soon' ? '#F5C84C' : '#22C55E'
                      }`,
                    }}
                  />
                ) : item.state === 'done' ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E] shrink-0" />
                ) : (
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-[#3A3A42] shrink-0" />
                )}
                {!isLast && (
                  <span
                    className={`w-0.5 flex-1 min-h-[22px] my-1 ${
                      nextIsFuture || item.state === 'active'
                        ? 'border-s-2 border-dashed border-slate-300 dark:border-[#34343B]'
                        : 'bg-[#22C55E]'
                    }`}
                  />
                )}
              </div>
              <div className="pb-3 min-w-0">
                <p
                  className={`text-xs font-bold leading-snug ${
                    item.state === 'future'
                      ? 'text-slate-400 dark:text-[#7C7C85]'
                      : 'text-slate-900 dark:text-[#F4F4F6]'
                  }`}
                >
                  {item.title}
                </p>
                {item.meta && (
                  <p className="text-[11px] text-slate-500 dark:text-[#8E8E95] mt-0.5 font-mono truncate">
                    {item.meta}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function VaultScreen({
  devices,
  lang,
  t,
  liveBanner,
  onClearBanner,
  onNavigateDiagnostics,
  onNavigateScan,
  onNavigateManual,
  photoCounts = {},
  onPhotoChanged,
  onUpdateDevice,
  onDeleteDevice,
  onClaimedDevice,
  tourStepId = null,
}) {
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [transferCode, setTransferCode] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSerialId, setCopiedSerialId] = useState(null);
  const [vaultQuery, setVaultQuery] = useState('');
  const [checkupBooked, setCheckupBooked] = useState(false);
  const [checkupTicket, setCheckupTicket] = useState('');
  const [devicePhotos, setDevicePhotos] = useState([]);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [editingDevice, setEditingDevice] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimCode, setClaimCode] = useState('');
  const [claimError, setClaimError] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const attachInputRef = useRef(null);
  const openedByTourRef = useRef(false);
  const prevTourStepRef = useRef(null);
  const certModalScrollRef = useRef(null);

  // Sync interactive guided tour device preview & 3D QR flip
  useEffect(() => {
    if (prevTourStepRef.current === tourStepId) return;
    prevTourStepRef.current = tourStepId;

    if (tourStepId === 'vault-open-device' || tourStepId === 'vault-device-qr') {
      const target =
        devices.find((d) => d.id === 'dev-sharp-tv') || devices[0] || null;
      if (target) {
        openedByTourRef.current = true;
        setSelectedDevice(target);
        setIsFlipped(tourStepId === 'vault-device-qr');
        setEditingDevice(null);
        setConfirmDelete(false);
        setTimeout(() => {
          if (certModalScrollRef.current) {
            certModalScrollRef.current.scrollTop = 0;
          }
        }, 60);
      }
    } else if (openedByTourRef.current) {
      openedByTourRef.current = false;
      setSelectedDevice(null);
      setIsFlipped(false);
      setEditingDevice(null);
      setConfirmDelete(false);
    }
  }, [tourStepId, devices]);

  // Sync browser Back button with open modals & lightbox
  useEffect(() => {
    const onPopState = (e) => {
      const modal = e.state?.modal;
      if (modal === 'lightbox') return;
      setLightboxPhoto(null);
      if (modal === 'cert') return;
      setSelectedDevice(null);
      setEditingDevice(null);
      setConfirmDelete(false);
      if (modal === 'claim') return;
      setClaimOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let active = true;
    if (!selectedDevice?.id) {
      setDevicePhotos([]);
      return;
    }

    async function loadPhotosAndSyncFromBlob() {
      const localList = await getPhotosForDevice(selectedDevice.id);
      if (!active) return;
      setDevicePhotos(localList);

      const localIds = new Set(localList.map((p) => p.id));
      const cloudProofs = selectedDevice.cloudProofs || [];
      const missingCloud = cloudProofs.filter(
        (p) => p.hasCloudBlob && !localIds.has(p.id)
      );

      if (missingCloud.length === 0) return;

      for (const proof of missingCloud) {
        const dataUrl = await fetchCloudPhotoAsDataUrl(proof.id);
        if (!active || !dataUrl) continue;
        await savePhotoDoc({
          id: proof.id,
          deviceId: selectedDevice.id,
          title: proof.title,
          docType: proof.docType,
          capturedAt: proof.capturedAt,
          dataUrl,
        }).catch(() => {});
      }

      if (!active) return;
      const updated = await getPhotosForDevice(selectedDevice.id);
      if (active) {
        setDevicePhotos(updated);
        onPhotoChanged?.();
      }
    }

    loadPhotosAndSyncFromBlob();
    return () => {
      active = false;
    };
  }, [selectedDevice, onPhotoChanged]);

  const handleAttachPhotoFile = (file) => {
    if (!file || !selectedDevice) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const saved = await savePhotoDoc({
        deviceId: selectedDevice.id,
        title: file.name || t.vault.docTypeWarranty,
        docType: 'warranty',
        dataUrl: reader.result,
      });
      if (saved) {
        const blobRes = await uploadPhotoToCloud({
          deviceId: selectedDevice.id,
          proofId: saved.id,
          title: saved.title,
          docType: saved.docType,
          sha256: saved.sha256,
          capturedAt: saved.capturedAt,
          dataUrl: saved.dataUrl,
        });
        if (!blobRes?.ok) {
          syncProofToCloud(selectedDevice.id, {
            id: saved.id,
            title: saved.title,
            docType: saved.docType,
            sha256: saved.sha256,
            capturedAt: saved.capturedAt,
          });
        }
      }
      const updated = await getPhotosForDevice(selectedDevice.id);
      setDevicePhotos(updated);
      onPhotoChanged?.();
    };
    reader.readAsDataURL(file);
  };

  const handleDeletePhoto = async (photoId) => {
    await deletePhotoDoc(photoId);
    deleteCloudPhoto(photoId);
    if (selectedDevice) {
      const updated = await getPhotosForDevice(selectedDevice.id);
      setDevicePhotos(updated);
      onPhotoChanged?.();
    }
    if (lightboxPhoto?.id === photoId) closeLightbox();
  };

  const isAr = lang === 'ar';

  const avgScore = devices.length
    ? Math.round(
        devices.reduce((acc, d) => acc + (d.remainingPct || 0), 0) / devices.length
      )
    : 0;
  const protectionScore = devices.length
    ? Math.min(99, Math.max(82, avgScore + 18))
    : 0;

  const expiringDevice = devices.find((d) => d.status === 'expiring_soon');
  const trimmedVaultQuery = vaultQuery.trim().toLowerCase();
  const filteredDevices = !trimmedVaultQuery
    ? devices
    : devices.filter((d) =>
        `${d.nameAr || ''} ${d.nameEn || ''} ${d.brand || ''} ${d.brandAr || ''} ${d.model || ''} ${d.serial || ''}`
          .toLowerCase()
          .includes(trimmedVaultQuery)
      );

  const handleCopySerial = (e, device) => {
    e.stopPropagation();
    if (!device?.serial) return;
    navigator.clipboard?.writeText(device.serial).catch(() => {});
    setCopiedSerialId(device.id);
    setTimeout(() => setCopiedSerialId(null), 1600);
  };

  const openCertificate = (device) => {
    openedByTourRef.current = false;
    setSelectedDevice(device);
    setIsFlipped(false);
    setTransferCode(null);
    setCopiedCode(false);
    setEditingDevice(null);
    setConfirmDelete(false);
    if (window.history.state?.modal !== 'cert') {
      window.history.pushState(
        { ...(window.history.state || { tab: 'vault' }), modal: 'cert' },
        ''
      );
    }
  };

  const closeCertificate = () => {
    openedByTourRef.current = false;
    if (window.history.state?.modal === 'cert' || window.history.state?.modal === 'lightbox') {
      window.history.back();
    } else {
      setSelectedDevice(null);
      setEditingDevice(null);
      setConfirmDelete(false);
    }
  };

  const openLightbox = (photo) => {
    setLightboxPhoto(photo);
    if (window.history.state?.modal !== 'lightbox') {
      window.history.pushState(
        { ...(window.history.state || { tab: 'vault' }), modal: 'lightbox' },
        ''
      );
    }
  };

  const closeLightbox = () => {
    if (window.history.state?.modal === 'lightbox') {
      window.history.back();
    } else {
      setLightboxPhoto(null);
    }
  };

  const openClaimModal = () => {
    setClaimCode('');
    setClaimError('');
    setClaimOpen(true);
    if (window.history.state?.modal !== 'claim') {
      window.history.pushState(
        { ...(window.history.state || { tab: 'vault' }), modal: 'claim' },
        ''
      );
    }
  };

  const closeClaimModal = () => {
    if (window.history.state?.modal === 'claim') {
      window.history.back();
    } else {
      setClaimOpen(false);
    }
  };

  const handleGenerateTransfer = async () => {
    if (!selectedDevice) return;
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    const code = `DM-TR-${selectedDevice.brand.slice(0, 2).toUpperCase()}-${rand}`;
    setTransferCode(code);
    await createTransferOnCloud(selectedDevice.id, code);
  };

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (!claimCode.trim()) return;
    setClaimError('');
    setClaimLoading(true);
    const res = await claimTransferOnCloud(claimCode.trim());
    setClaimLoading(false);
    if (!res?.ok || !res.device) {
      if (res?.error === 'AUTH_REQUIRED') {
        setClaimError(t.vault.claimAuthRequired);
      } else if (res?.error === 'TRANSFER_ALREADY_CLAIMED') {
        setClaimError(t.vault.claimAlreadyUsed);
      } else {
        setClaimError(t.vault.claimNotFound);
      }
      return;
    }
    onClaimedDevice?.(res.device);
    closeClaimModal();
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editingDevice) return;
    const years = Number(editingDevice.warrantyYears || 3);
    const base = new Date(`${editingDevice.purchaseDate || '2026-01-01'}T00:00:00`);
    const safeBase = Number.isNaN(base.getTime()) ? new Date() : base;
    const exp = new Date(safeBase);
    exp.setFullYear(exp.getFullYear() + years);
    const totalMs = Math.max(1, exp.getTime() - safeBase.getTime());
    const remMs = Math.max(0, exp.getTime() - Date.now());
    const daysLeft = Math.max(0, Math.round(remMs / (1000 * 60 * 60 * 24)));
    const remainingPct = Math.min(100, Math.max(0, Math.round((remMs / totalMs) * 100)));
    const updated = {
      ...editingDevice,
      warrantyYears: years,
      expiryDate: exp.toISOString().slice(0, 10),
      daysLeft,
      remainingPct,
      status: daysLeft <= 60 ? 'expiring_soon' : 'active',
    };
    onUpdateDevice?.(updated);
    setSelectedDevice(updated);
    setEditingDevice(null);
  };

  const handleDeleteClick = () => {
    if (!selectedDevice) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    const id = selectedDevice.id;
    closeCertificate();
    onDeleteDevice?.(id);
  };

  const handleCopyTransfer = () => {
    if (!transferCode) return;
    navigator.clipboard?.writeText(transferCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const isOverviewTour = tourStepId === 'vault-overview';
  const isCertModalTour =
    tourStepId === 'vault-open-device' || tourStepId === 'vault-device-qr';

  return (
    <div className="space-y-4 pb-28 md:pb-10">
      {/* Packsy Home Top Header Card (Protection Score + Quick Header Controls) */}
      <motion.div
        layout
        className={`rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 shadow-sm ${getTourBlockClass(
          true,
          isOverviewTour,
          true
        )}`}
      >
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-[#22C55E]/15 text-[#22C55E]">
              <ShieldCheck className="h-5 w-5" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22C55E] animate-ping" />
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#15803D] dark:text-[#22C55E]">
                  {t.vault.protectionScore}
                </span>
                {devices.length > 0 ? (
                  <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#15803D] dark:text-[#22C55E]">
                    {protectionScore}% {t.vault.protected}
                  </span>
                ) : (
                  <span className="rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#15803D] dark:text-[#22C55E]">
                    {t.vault.vaultReadyBadge}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8E8E95] mt-0.5">
                {devices.length > 0
                  ? `${devices.length} ${t.vault.devicesCount}`
                  : t.vault.vaultReadyHint}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 flex-wrap text-end">
            {onNavigateManual && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={onNavigateManual}
                data-testid="vault-add-manual-btn"
                className="inline-flex items-center gap-1 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-3 py-1.5 text-[11px] font-extrabold shadow-sm"
              >
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>{t.vault.addManualBtn}</span>
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={openClaimModal}
              className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] dark:border-white/[0.12] bg-slate-100 dark:bg-[#232327] px-3 py-1.5 text-[11px] font-bold text-slate-700 dark:text-[#F4F4F6]"
            >
              <KeyRound className="h-3 w-3 text-[#22C55E]" />
              <span>{t.vault.claimTransferOpen}</span>
            </motion.button>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-[#232327] px-2.5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-[#E4E4E7]">
              <Sparkles className="h-3 w-3 text-[#F5C84C]" />
              {t.appName}
            </span>
          </div>
        </div>

        {/* Packsy Signature White Search Pill + Circular Black Quick-Scan Action */}
        {devices.length > 0 && (
          <div className="mt-3.5 flex items-center gap-2 rounded-full bg-[#F3F4F6] dark:bg-white px-4 py-1.5 text-[#111113] shadow-sm border border-black/[0.06]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={vaultQuery}
              onChange={(e) => setVaultQuery(e.target.value)}
              placeholder={t.vault.searchPlaceholder}
              className="flex-1 bg-transparent py-1.5 text-xs font-semibold text-[#111113] placeholder:text-slate-400 focus:outline-none min-w-0"
            />
            {vaultQuery && (
              <button
                type="button"
                onClick={() => setVaultQuery('')}
                className="rounded-full p-1 text-slate-400 hover:text-[#111113]"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {onNavigateScan && (
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={onNavigateScan}
                aria-label={t.vault.quickScanTile}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111113] text-white"
              >
                <ScanLine className="h-4 w-4" />
              </motion.button>
            )}
          </div>
        )}

        <AnimatePresence>
          {liveBanner && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: 'auto', marginTop: 10 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/30 px-3 py-2 text-xs text-[#15803D] dark:text-[#22C55E]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
                  <span className="font-bold">{liveBanner}</span>
                </div>
                <button
                  onClick={onClearBanner}
                  className="rounded-lg p-1 hover:bg-[#22C55E]/20"
                  aria-label="Dismiss"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* 2-Column Packsy Quick-Action Tiles */}
      {(onNavigateScan || onNavigateManual) && (
        <div
          className={`grid grid-cols-2 gap-2.5 ${getTourBlockClass(
            false,
            isOverviewTour
          )}`}
        >
          {onNavigateScan && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={onNavigateScan}
              className="flex items-center gap-2.5 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-3.5 text-start hover:border-[#22C55E]/40 transition-colors"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-[#25252A] text-[#15803D] dark:text-[#22C55E]">
                <ScanLine className="h-4 w-4" />
              </span>
              <span className="text-xs font-extrabold text-slate-900 dark:text-[#F4F4F6] leading-tight">
                {t.vault.quickScanTile}
              </span>
            </motion.button>
          )}
          {onNavigateManual && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={onNavigateManual}
              className="flex items-center gap-2.5 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-3.5 text-start hover:border-white/25 transition-colors"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-[#25252A] text-slate-800 dark:text-white">
                <Pencil className="h-4 w-4" />
              </span>
              <span className="text-xs font-extrabold text-slate-900 dark:text-[#F4F4F6] leading-tight">
                {t.vault.quickManualTile}
              </span>
            </motion.button>
          )}
        </div>
      )}

      {/* Smart Alert Card (Packsy Reminder Notification Row Style) */}
      {expiringDevice && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 ${getTourBlockClass(
            false,
            isOverviewTour
          )}`}
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5C84C]/20 text-[#B45309] dark:text-[#F5C84C]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F5C84C] px-2.5 py-0.5 text-[11px] font-extrabold text-[#111113]">
                  {t.vault.expiringTitle} • {expiringDevice.daysLeft} {t.vault.daysLeft}
                </span>
                {expiringDevice.serial && (
                  <span className="rounded-full bg-slate-100 dark:bg-[#26262B] px-2.5 py-0.5 text-[10px] font-mono font-bold text-slate-700 dark:text-[#D4D4D8]">
                    {expiringDevice.serial}
                  </span>
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-[#F4F4F6]">
                  {isAr ? expiringDevice.nameAr : expiringDevice.nameEn}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E95]">
                  {t.vault.expiringDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={async () => {
                    if (checkupBooked) return;
                    const res = await bookServiceOnCloud({
                      deviceId: expiringDevice.id,
                      deviceSerial: expiringDevice.serial,
                      bookingType: 'preventive_checkup',
                      hotline: expiringDevice.hotline,
                    });
                    setCheckupTicket(res?.ticketId || '');
                    setCheckupBooked(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F5C84C] px-3.5 py-1.5 text-xs font-extrabold text-[#111113] shadow-sm"
                >
                  {checkupBooked ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t.vault.checkupBooked} {checkupTicket ? `(#${checkupTicket})` : ''}
                    </>
                  ) : (
                    <>
                      <Calendar className="h-3.5 w-3.5" />
                      {t.vault.bookCheckup}
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Section Header */}
      {devices.length > 0 && (
        <div
          className={`flex items-center justify-between px-1 ${getTourBlockClass(
            false,
            isOverviewTour
          )}`}
        >
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            {t.vault.activeDevicesTitle} ({filteredDevices.length})
          </h2>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-[#7C7C85]">
            {t.vault.tapCertificate}
          </span>
        </div>
      )}

      {/* Device Warranty Cards (Packsy Color-Blocked Deck + Route Progress Timeline) */}
      {devices.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`rounded-3xl border border-dashed border-[#22C55E]/40 bg-white dark:bg-[#19191C] p-8 text-center space-y-3 ${getTourBlockClass(
            false,
            isOverviewTour
          )}`}
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#22C55E]/15 text-[#22C55E]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            {t.vault.emptyVaultTitle}
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E8E95] max-w-xs mx-auto">
            {t.vault.emptyVaultDesc}
          </p>
          {(onNavigateScan || onNavigateManual) && (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {onNavigateScan && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={onNavigateScan}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-5 py-3 text-xs font-extrabold shadow-md"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.vault.emptyVaultBtn}</span>
                </motion.button>
              )}
              {onNavigateManual && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={onNavigateManual}
                  data-testid="vault-empty-manual-btn"
                  className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.14] bg-slate-100 dark:bg-[#232327] px-5 py-3 text-xs font-extrabold text-slate-800 dark:text-white"
                >
                  <Pencil className="h-4 w-4" />
                  <span>{t.vault.addManualBtn}</span>
                </motion.button>
              )}
            </div>
          )}
          <p className="text-[11px] text-slate-400 dark:text-[#7C7C85] max-w-xs mx-auto pt-1">
            {t.vault.claimEmptyTip}
          </p>
        </motion.div>
      ) : (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-4 items-start ${getTourBlockClass(
            false,
            isOverviewTour
          )}`}
        >
        {filteredDevices.map((device, index) => {
          const isExpiring = device.status === 'expiring_soon';
          const isCopied = copiedSerialId === device.id;
          return (
            <div key={device.id} className="relative">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => openCertificate(device)}
                className="relative z-10 cursor-pointer rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 shadow-sm hover:border-[#22C55E]/40 transition-colors"
              >
                {/* Top Carrier Row + Status Pill */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                        isExpiring
                          ? 'bg-[#F5C84C] text-[#111113]'
                          : 'bg-slate-100 dark:bg-white text-[#111113]'
                      }`}
                    >
                      <CategoryIcon category={device.category} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-[#F4F4F6]">
                          {isAr ? device.brandAr : device.brand}
                        </span>
                        {device.model && (
                          <>
                            <span className="text-slate-400">•</span>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-[#8E8E95] truncate">
                              {device.model}
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                        {isAr ? device.nameAr : device.nameEn}
                      </h3>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                      isExpiring
                        ? 'bg-[#F5C84C] text-[#111113]'
                        : 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E]'
                    }`}
                  >
                    {isExpiring ? t.vault.statusExpiringPill : t.vault.statusActivePill}
                  </span>
                </div>

                {/* Inline Copyable Serial Chip */}
                {device.serial && (
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleCopySerial(e, device)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-[#232327] px-2.5 py-1 text-[11px] font-mono font-bold text-slate-700 dark:text-[#D4D4D8] hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      <span>{device.serial}</span>
                      {isCopied ? (
                        <Check className="h-3 w-3 text-[#22C55E]" />
                      ) : (
                        <Copy className="h-3 w-3 text-slate-400" />
                      )}
                      {isCopied && (
                        <span className="text-[10px] font-sans text-[#22C55E]">
                          {t.vault.copiedBadge}
                        </span>
                      )}
                    </button>
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-[#8E8E95]">
                      {device.remainingPct}%
                    </span>
                  </div>
                )}

                {/* Packsy Route Horizontal Warranty Progress Timeline */}
                <div className="mt-3 rounded-2xl bg-slate-50 dark:bg-[#121215] p-3 border border-black/[0.04] dark:border-white/[0.04]">
                  <WarrantyRouteBar
                    remainingPct={device.remainingPct}
                    isExpiring={isExpiring}
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <div>
                      <span className="text-slate-400 dark:text-[#7C7C85] block text-[10px]">
                        {t.vault.purchased}
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-[#E4E4E7]">
                        {device.purchaseDate || '—'}
                      </span>
                    </div>
                    <div className="text-center">
                      <span className="rounded-full bg-slate-200/70 dark:bg-[#232327] px-2 py-0.5 text-[10px] font-extrabold text-slate-700 dark:text-[#D4D4D8]">
                        {device.daysLeft} {t.vault.daysLeft}
                      </span>
                    </div>
                    <div className="text-end">
                      <span className="text-slate-400 dark:text-[#7C7C85] block text-[10px]">
                        {t.vault.expires}
                      </span>
                      <span className="font-mono font-bold text-slate-800 dark:text-[#E4E4E7]">
                        {device.expiryDate || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="text-slate-500 dark:text-[#8E8E95] truncate">
                    {isAr ? device.authorizedGroupAr : device.authorizedGroupEn}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {photoCounts[device.id] > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-[#22C55E]">
                        <ImageIcon className="h-3 w-3" />
                        {photoCounts[device.id]}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>

              {/* Subtle Packsy Stacked Deck Layered Peek on Hero Card */}
              {index === 0 && filteredDevices.length > 1 && !trimmedVaultQuery && (
                <>
                  <div className="mx-5 -mt-1.5 h-2.5 rounded-b-2xl bg-[#6864FF]/80" />
                  <div className="mx-9 -mt-1 h-2 rounded-b-2xl bg-[#EE6352]/80" />
                </>
              )}
            </div>
          );
        })}
        </div>
      )}

      {/* 3D Holographic Flippable Warranty Certificate Bottom Sheet */}
      <AnimatePresence>
        {selectedDevice && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4 transition-all ${
              isCertModalTour
                ? 'bg-black/80 backdrop-blur-md'
                : 'bg-black/70 backdrop-blur-sm'
            }`}
            onClick={closeCertificate}
          >
            <motion.div
              ref={certModalScrollRef}
              initial={{ y: 28, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] md:max-w-xl max-h-[90dvh] overflow-y-auto no-scrollbar rounded-t-3xl md:rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-[#F3F4F6] dark:bg-[#141416] p-5 pb-safe shadow-2xl"
            >
              {/* Drag Handle & Close */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDevice(
                        editingDevice ? null : { ...selectedDevice }
                      )
                    }
                    className="rounded-full bg-white dark:bg-[#232327] p-2 text-slate-600 dark:text-slate-300 hover:text-[#22C55E]"
                    aria-label={t.vault.editDeviceBtn}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    className={`rounded-full px-2.5 py-2 text-[10px] font-bold inline-flex items-center gap-1 ${
                      confirmDelete
                        ? 'bg-[#EE6352] text-white'
                        : 'bg-white dark:bg-[#232327] text-[#EE6352]'
                    }`}
                    aria-label={t.vault.deleteDeviceBtn}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {confirmDelete && <span>{t.vault.deleteDeviceBtn}</span>}
                  </button>
                </div>
                <div className="h-1.5 w-12 rounded-full bg-slate-300 dark:bg-[#323238]" />
                <button
                  onClick={closeCertificate}
                  className="rounded-full bg-white dark:bg-[#232327] p-2 text-slate-600 dark:text-slate-300"
                  aria-label={t.vault.close}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {confirmDelete && (
                <p className="mb-3 text-center text-[11px] font-bold text-[#EE6352]">
                  {t.vault.confirmDeleteMsg}
                </p>
              )}

              {/* Inline Edit Device Form */}
              {editingDevice && (
                <form
                  onSubmit={handleSaveEdit}
                  className="mb-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.1] bg-white dark:bg-[#19191C] p-3.5 text-xs space-y-2.5"
                >
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">
                      {t.scanner.fieldName}
                    </label>
                    <input
                      type="text"
                      required
                      value={isAr ? editingDevice.nameAr : editingDevice.nameEn}
                      onChange={(e) =>
                        setEditingDevice((prev) => ({
                          ...prev,
                          [isAr ? 'nameAr' : 'nameEn']: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3 py-2 font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        {t.scanner.fieldModel}
                      </label>
                      <input
                        type="text"
                        value={editingDevice.model}
                        onChange={(e) =>
                          setEditingDevice((prev) => ({ ...prev, model: e.target.value }))
                        }
                        className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3 py-2 font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        {t.scanner.fieldSerial}
                      </label>
                      <input
                        type="text"
                        value={editingDevice.serial}
                        onChange={(e) =>
                          setEditingDevice((prev) => ({ ...prev, serial: e.target.value }))
                        }
                        className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3 py-2 font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        {t.scanner.fieldDate}
                      </label>
                      <input
                        type="date"
                        value={editingDevice.purchaseDate}
                        onChange={(e) =>
                          setEditingDevice((prev) => ({ ...prev, purchaseDate: e.target.value }))
                        }
                        className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3 py-2 font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        {t.scanner.fieldYears}
                      </label>
                      <select
                        value={editingDevice.warrantyYears || 3}
                        onChange={(e) =>
                          setEditingDevice((prev) => ({
                            ...prev,
                            warrantyYears: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3 py-2 font-bold text-slate-900 dark:text-white"
                      >
                        <option value={1}>1</option>
                        <option value={2}>2</option>
                        <option value={3}>3</option>
                        <option value={5}>5</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-2.5 font-extrabold"
                    >
                      {t.vault.saveEditBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDevice(null)}
                      className="rounded-full bg-slate-200 dark:bg-[#232327] px-4 py-2 font-bold text-slate-700 dark:text-slate-200"
                    >
                      {t.vault.cancelEditBtn}
                    </button>
                  </div>
                </form>
              )}

              {/* 3D Flippable Card */}
              <div
                style={{ perspective: '1200px' }}
                className={`perspective-1200 cursor-pointer select-none ${getTourBlockClass(
                  true,
                  isCertModalTour,
                  true
                )}`}
                onClick={() => setIsFlipped((prev) => !prev)}
              >
                <motion.div
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformStyle: 'preserve-3d' }}
                  className="preserve-3d relative h-56 w-full"
                >
                  {/* Front Side: Packsy High-Contrast Matte + Emerald Certificate */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(0deg)',
                      opacity: isFlipped ? 0 : 1,
                      zIndex: isFlipped ? 1 : 2,
                      pointerEvents: isFlipped ? 'none' : 'auto',
                      transition: 'opacity 0.18s ease',
                    }}
                    className="backface-hidden absolute inset-0 rounded-3xl p-5 text-white shadow-xl overflow-hidden border border-white/15 holo-foil bg-gradient-to-br from-[#1C1C22] via-[#122620] to-[#0E0E10]"
                  >
                    <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#22C55E]/20 blur-2xl" />
                    <div className="absolute -left-10 -bottom-10 h-36 w-36 rounded-full bg-[#F5C84C]/15 blur-2xl" />

                    <div className="relative flex h-full flex-col justify-between">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            <ShieldCheck className="h-3 w-3 text-[#22C55E]" />
                            {t.vault.officialCert}
                          </span>
                          <h3 className="mt-2 text-lg font-extrabold leading-tight">
                            {isAr ? selectedDevice.nameAr : selectedDevice.nameEn}
                          </h3>
                        </div>
                        <RotateCw className="h-5 w-5 text-white/75 shrink-0" />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-white/60 text-[10px] block">
                            {t.vault.serialLabel}
                          </span>
                          <span className="font-mono font-bold">{selectedDevice.serial}</span>
                        </div>
                        <div>
                          <span className="text-white/60 text-[10px] block">
                            {t.vault.expires}
                          </span>
                          <span className="font-mono font-bold">{selectedDevice.expiryDate}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-white/85">
                        <span>
                          {isAr
                            ? selectedDevice.authorizedGroupAr
                            : selectedDevice.authorizedGroupEn}
                        </span>
                        <span className="font-semibold text-[#22C55E]">
                          {selectedDevice.warrantyYears}Y • {selectedDevice.remainingPct}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Back Side: Verified Digital QR */}
                  <div
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                      opacity: isFlipped ? 1 : 0,
                      zIndex: isFlipped ? 2 : 1,
                      pointerEvents: isFlipped ? 'auto' : 'none',
                      transition: 'opacity 0.18s ease',
                    }}
                    className="backface-hidden rotate-y-180 absolute inset-0 rounded-3xl p-4 bg-[#19191C] text-white border border-[#22C55E]/40 shadow-xl flex items-center justify-between gap-4"
                  >
                    <div className="shrink-0">
                      <QrCodeSvg value={`DAMANTY:${selectedDevice.serial}`} size={132} />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#22C55E]">
                        <CheckCircle2 className="h-3 w-3" />
                        {t.vault.verifiedBy}
                      </div>
                      <p className="text-xs font-bold truncate">
                        {isAr ? selectedDevice.brandAr : selectedDevice.brand} •{' '}
                        {selectedDevice.model}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400 break-all">
                        {selectedDevice.serial}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {isAr ? selectedDevice.retailerAr : selectedDevice.retailerEn}
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>

              <p className="mt-2 text-center text-[11px] text-slate-500 dark:text-[#8E8E95]">
                {t.vault.flipHint}
              </p>

              {/* Packsy 2-Column Action Tiles: Direct Hotline + Diagnostics */}
              <div
                className={`mt-4 grid grid-cols-2 gap-2.5 ${getTourBlockClass(
                  tourStepId === 'vault-open-device',
                  isCertModalTour,
                  false
                )}`}
              >
                <motion.a
                  whileTap={{ scale: 0.96 }}
                  href={`tel:${selectedDevice.hotline}`}
                  className="flex items-center justify-center gap-2 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-3 py-3 text-xs font-extrabold shadow-md"
                >
                  <PhoneCall className="h-4 w-4 text-[#22C55E]" />
                  <span>
                    {t.vault.callHotline} ({selectedDevice.hotline})
                  </span>
                </motion.a>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    const id = selectedDevice.id;
                    setSelectedDevice(null);
                    onNavigateDiagnostics(id);
                  }}
                  className="flex items-center justify-center gap-2 rounded-full border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#19191C] px-3 py-3 text-xs font-extrabold text-slate-900 dark:text-white"
                >
                  <Wrench className="h-4 w-4 text-[#22C55E]" />
                  <span>{t.tabs.diagnostics}</span>
                </motion.button>
              </div>

              {/* Packsy Vertical Glowing Route Timeline (Warranty + Service Lifecycle) */}
              <div className={`mt-5 ${getTourBlockClass(false, isCertModalTour)}`}>
                <VaultVerticalTimeline
                  device={selectedDevice}
                  photosCount={devicePhotos.length}
                  isAr={isAr}
                  t={t}
                />
              </div>

              {/* Encrypted Receipt & Warranty Photo Vault */}
              <div
                className={`mt-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 space-y-3 ${getTourBlockClass(
                  tourStepId === 'vault-device-qr',
                  isCertModalTour,
                  true
                )}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4 text-[#22C55E] shrink-0" />
                    <h4 className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {t.vault.savedPhotosTitle}
                    </h4>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-[#22C55E] shrink-0">
                    <Lock className="h-2.5 w-2.5" />
                    {t.vault.encryptedBadge}
                  </span>
                </div>

                <input
                  ref={attachInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleAttachPhotoFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />

                {devicePhotos.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {devicePhotos.map((photo) => (
                      <div
                        key={photo.id}
                        className="group relative overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/10 bg-[#111113]"
                      >
                        <button
                          type="button"
                          onClick={() => openLightbox(photo)}
                          className="block w-full text-start"
                        >
                          <img
                            src={photo.dataUrl}
                            alt={photo.title}
                            className="h-24 w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <div className="p-1.5 bg-[#19191C] text-[10px]">
                            <span
                              className={`inline-block font-bold ${
                                photo.docType === 'maintenance'
                                  ? 'text-[#F5C84C]'
                                  : 'text-[#22C55E]'
                              }`}
                            >
                              {photo.docType === 'maintenance'
                                ? t.vault.docTypeMaintenance
                                : t.vault.docTypeWarranty}
                            </span>
                            <span className="block font-mono text-slate-400 text-[9px]">
                              {photo.capturedAt}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePhoto(photo.id)}
                          className="absolute top-1.5 end-1.5 rounded-full bg-black/75 p-1 text-[#EE6352] hover:bg-[#EE6352] hover:text-white"
                          aria-label={t.vault.deletePhoto}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-[#8E8E95]">
                    {t.vault.savedPhotosEmpty}
                  </p>
                )}

                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => attachInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-1.5 rounded-full border border-dashed border-[#22C55E]/40 bg-[#22C55E]/10 py-2.5 text-xs font-bold text-[#15803D] dark:text-[#22C55E]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t.vault.attachPhotoBtn}</span>
                </motion.button>
              </div>

              {/* Device Maintenance History Log */}
              <div className={`mt-4 ${getTourBlockClass(false, isCertModalTour)}`}>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8E8E95] mb-2">
                  {t.vault.maintenanceLog}
                </h4>
                {selectedDevice.maintenanceLog?.length > 0 ? (
                  <div className="space-y-2">
                    {selectedDevice.maintenanceLog.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[11px] text-slate-400">
                            {log.date}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                              log.coveredByWarranty
                                ? 'bg-[#22C55E]/15 text-[#15803D] dark:text-[#22C55E]'
                                : 'bg-[#F5C84C] text-[#111113]'
                            }`}
                          >
                            {log.coveredByWarranty
                              ? t.vault.covered
                              : `${log.costEgp} ${t.vault.paid}`}
                          </span>
                        </div>
                        <p className="mt-1 font-bold text-slate-900 dark:text-white">
                          {isAr ? log.titleAr : log.titleEn}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E8E95]">
                          {isAr ? log.partAr : log.partEn} •{' '}
                          {isAr ? log.techCenterAr : log.techCenterEn}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#323238] p-3 text-xs text-slate-500 dark:text-[#8E8E95]">
                    {t.vault.noMaintenance}
                  </div>
                )}
              </div>

              {/* 1-Tap Warranty Ownership Transfer */}
              <div
                className={`mt-4 rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 ${getTourBlockClass(
                  false,
                  isCertModalTour
                )}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {t.vault.transferTitle}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E8E95] mt-0.5">
                      {t.vault.transferDesc}
                    </p>
                  </div>
                  <ArrowLeftRight className="h-4 w-4 text-[#22C55E] shrink-0" />
                </div>

                {!transferCode ? (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={handleGenerateTransfer}
                    className="mt-3 w-full rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-2.5 text-xs font-extrabold"
                  >
                    {t.vault.transferBtn}
                  </motion.button>
                ) : (
                  <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-[#22C55E]/10 border border-[#22C55E]/30 p-3">
                    <div>
                      <span className="text-[10px] text-[#15803D] dark:text-[#22C55E] block font-bold">
                        {t.vault.transferActive}
                      </span>
                      <span className="font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                        {transferCode}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <QrCodeSvg value={transferCode} size={52} />
                      <button
                        onClick={handleCopyTransfer}
                        className="rounded-full bg-[#22C55E] p-2 text-[#111113]"
                        aria-label="Copy transfer code"
                      >
                        {copiedCode ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Photo Lightbox with Integrity Verification */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
            onClick={closeLightbox}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-3xl border border-white/15 bg-[#141416] overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
                <div className="text-xs">
                  <span className="font-bold text-white block">{lightboxPhoto.title}</span>
                  <span className="font-mono text-[10px] text-[#22C55E]">
                    {t.vault.hashLabel} {lightboxPhoto.sha256} • {lightboxPhoto.capturedAt}
                  </span>
                </div>
                <button
                  onClick={closeLightbox}
                  className="rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20"
                  aria-label={t.vault.close}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="p-2 flex items-center justify-center bg-black max-h-[75dvh]">
                <img
                  src={lightboxPhoto.dataUrl}
                  alt={lightboxPhoto.title}
                  className="max-h-[70dvh] w-auto object-contain rounded-lg"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Claim Warranty Transfer Code Modal */}
      <AnimatePresence>
        {claimOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`fixed inset-0 z-50 flex items-end md:items-center justify-center md:p-4 transition-all ${
              isCertModalTour
                ? 'bg-black/80 backdrop-blur-md'
                : 'bg-black/70 backdrop-blur-sm'
            }`}
            onClick={closeClaimModal}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[430px] md:max-w-md rounded-t-3xl md:rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#19191C] p-5 pb-safe space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {t.vault.claimTransferTitle}
                </h3>
                <button
                  onClick={closeClaimModal}
                  className="rounded-full bg-slate-100 dark:bg-[#232327] p-2"
                  aria-label={t.vault.close}
                >
                  <X className="h-4 w-4 text-slate-500 dark:text-slate-300" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-[#8E8E95]">
                {t.vault.claimTransferDesc}
              </p>
              <form onSubmit={handleClaimSubmit} className="space-y-3 text-xs">
                <input
                  type="text"
                  required
                  value={claimCode}
                  onChange={(e) => setClaimCode(e.target.value)}
                  placeholder={t.vault.claimTransferPlaceholder}
                  className="w-full rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-[#111113] px-3.5 py-3 font-mono font-bold uppercase text-slate-900 dark:text-white"
                />
                {claimError && (
                  <p className="text-[11px] font-semibold text-[#EE6352]">{claimError}</p>
                )}
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="submit"
                  disabled={claimLoading}
                  className="w-full rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] py-3 font-extrabold disabled:opacity-60"
                >
                  {claimLoading ? '...' : t.vault.claimTransferBtn}
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
