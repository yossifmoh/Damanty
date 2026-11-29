import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  MapPin,
  PhoneCall,
  ShieldAlert,
  BadgeCheck,
  Clock,
  Star,
} from 'lucide-react';
import { SERVICE_CENTERS } from '../data/mockData';
import { getTourBlockClass } from '../utils/tourFocus';

export default function CentersScreen({ lang, t, tourStepId = null }) {
  const isAr = lang === 'ar';
  const isCentersTour = tourStepId === 'centers-live';
  const [query, setQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');

  const cities = [
    { key: 'ALL', label: t.centers.allCities },
    { key: 'Cairo', label: isAr ? 'القاهرة' : 'Cairo' },
    { key: 'Giza', label: isAr ? 'الجيزة' : 'Giza' },
    { key: 'Alexandria', label: isAr ? 'الإسكندرية' : 'Alexandria' },
  ];

  const brands = [
    { key: 'ALL', label: t.centers.allBrands },
    { key: 'El Araby', label: isAr ? 'العربي / تورنيدو / شارب' : 'El Araby' },
    { key: 'LG', label: 'LG' },
    { key: 'Samsung', label: 'Samsung' },
  ];

  const filtered = SERVICE_CENTERS.filter((c) => {
    const matchCity = cityFilter === 'ALL' || c.cityKey === cityFilter;
    const matchBrand = brandFilter === 'ALL' || c.brandKey === brandFilter;
    const text = `${c.nameEn} ${c.nameAr} ${c.addressEn} ${c.addressAr} ${c.hotline}`.toLowerCase();
    const matchQuery = !query.trim() || text.includes(query.trim().toLowerCase());
    return matchCity && matchBrand && matchQuery;
  });

  return (
    <div className="space-y-4 pb-28 md:pb-10">
      <div className={getTourBlockClass(false, isCentersTour)}>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {t.centers.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.centers.subtitle}
        </p>
      </div>

      {/* Anti-Scam Warning Banner (Packsy Coral Alert Card) */}
      <div
        className={`rounded-3xl border border-[#EE6352]/30 bg-[#EE6352]/10 p-4 flex items-start gap-3 ${getTourBlockClass(
          true,
          isCentersTour,
          true
        )}`}
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EE6352] text-white">
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-[#EE6352]">
            {t.centers.scamBannerTitle}
          </h3>
          <p className="text-[11px] text-slate-700 dark:text-[#D4D4D8] mt-0.5 leading-relaxed">
            {t.centers.scamBannerDesc}
          </p>
        </div>
      </div>

      {/* Packsy Search Pill */}
      <div className={`relative ${getTourBlockClass(false, isCentersTour)}`}>
        <Search className="absolute top-3.5 start-4 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.centers.searchPlaceholder}
          className="w-full rounded-full border border-black/[0.06] dark:border-white/[0.1] bg-white dark:bg-[#19191C] ps-10 pe-4 py-3 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#7C7C85] focus:border-[#22C55E] focus:outline-none"
        />
      </div>

      {/* City & Brand Filter Chips (Packsy White Active Pill) */}
      <div className={`space-y-2 ${getTourBlockClass(false, isCentersTour)}`}>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {cities.map((c) => (
            <button
              key={c.key}
              onClick={() => setCityFilter(c.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-all ${
                cityFilter === c.key
                  ? 'bg-[#111113] text-white dark:bg-white dark:text-[#111113] shadow-sm'
                  : 'bg-white dark:bg-[#1C1C20] border border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-[#9898A0]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {brands.map((b) => (
            <button
              key={b.key}
              onClick={() => setBrandFilter(b.key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-all ${
                brandFilter === b.key
                  ? 'bg-[#22C55E] text-[#111113]'
                  : 'bg-white dark:bg-[#1C1C20] border border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-[#9898A0]'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* Service Center Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-[#323238] bg-white dark:bg-[#19191C] p-8 text-center space-y-3">
          <p className="text-xs font-bold text-slate-600 dark:text-[#D4D4D8]">
            {t.centers.noResults}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCityFilter('ALL');
              setBrandFilter('ALL');
            }}
            className="rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-5 py-2 text-xs font-extrabold"
          >
            {t.centers.resetFilters}
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-3.5 ${getTourBlockClass(
            true,
            isCentersTour,
            false
          )}`}
        >
        {filtered.map((center) => (
          <motion.div
            key={center.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#19191C] p-4 space-y-2.5 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[10px] font-extrabold text-[#15803D] dark:text-[#22C55E]">
                    <BadgeCheck className="h-3 w-3" />
                    {t.centers.verifiedBadge}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#F5C84C]">
                    <Star className="h-3 w-3 fill-[#F5C84C]" />
                    {center.rating}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-extrabold text-slate-900 dark:text-white">
                  {isAr ? center.nameAr : center.nameEn}
                </h3>
                <p className="text-[11px] font-bold text-[#15803D] dark:text-[#22C55E]">
                  {center.brand}
                </p>
              </div>

              <motion.a
                whileTap={{ scale: 0.95 }}
                href={`tel:${center.hotline}`}
                className="shrink-0 flex items-center gap-1.5 rounded-full bg-[#111113] text-white dark:bg-white dark:text-[#111113] px-3.5 py-2 text-xs font-extrabold shadow-sm"
              >
                <PhoneCall className="h-3.5 w-3.5 text-[#22C55E]" />
                <span className="font-mono">{center.hotline}</span>
              </motion.a>
            </div>

            <div className="space-y-1 text-[11px] text-slate-600 dark:text-[#A1A1AA]">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>{isAr ? center.addressAr : center.addressEn}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>{isAr ? center.hoursAr : center.hoursEn}</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F5C84C]/15 border border-[#F5C84C]/30 px-3 py-2 text-[10px] font-semibold text-amber-800 dark:text-[#F5C84C]">
              {isAr ? center.fakeAdWarningAr : center.fakeAdWarningEn}
            </div>
          </motion.div>
        ))}
        </div>
      )}
    </div>
  );
}
