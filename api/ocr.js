import {
  checkAndConsumeAiQuota,
  callGeminiStructured,
} from './_geminiUtils.js';

// Prioritize lightest Vision models + LOW mediaResolution to minimize tokens
const OCR_MODELS = [
  {
    name: 'gemini-3.1-flash-lite',
    supportsMediaResolution: true,
    thinkingConfig: { thinkingLevel: 'LOW', includeThoughts: false },
    maxOutputTokens: 700,
  },
  {
    name: 'gemini-3.8-flash',
    supportsMediaResolution: true,
    thinkingConfig: { thinkingLevel: 'LOW', includeThoughts: false },
    maxOutputTokens: 700,
  },
];

const OCR_SCHEMA = {
  type: 'object',
  properties: {
    unreadable: { type: 'boolean' },
    brand: { type: 'string' },
    category: {
      type: 'string',
      enum: [
        'unknown',
        'ac',
        'washer',
        'fridge',
        'tv',
        'microwave',
        'dishwasher',
        'heater',
        'stove',
        'small_appliance',
        'appliance',
      ],
    },
    nameAr: { type: 'string' },
    nameEn: { type: 'string' },
    model: { type: 'string' },
    serial: { type: 'string' },
    purchaseDate: { type: 'string' },
    warrantyYears: { type: 'integer' },
    retailer: { type: 'string' },
    docKind: { type: 'string', enum: ['unknown', 'warranty', 'maintenance'] },
    repairTitleAr: { type: 'string' },
    partAr: { type: 'string' },
    costEgp: { type: 'integer' },
    rawText: { type: 'string' },
  },
  required: ['unreadable', 'rawText'],
};

const MAX_TOTAL_BASE64_LENGTH = 1_800_000; // Up to 4 downscaled pages well under serverless limit

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    body = {};
  }

  const rawPages = Array.isArray(body.images) && body.images.length
    ? body.images.slice(0, 4)
    : body.imageBase64
    ? [{ imageBase64: body.imageBase64, mimeType: body.mimeType }]
    : [];

  const pages = rawPages
    .map((page) => ({
      imageBase64: String(page?.imageBase64 || '').trim(),
      mimeType: /^image\/(jpeg|jpg|png|webp)$/i.test(page?.mimeType || '')
        ? page.mimeType
        : 'image/jpeg',
    }))
    .filter((page) => page.imageBase64.length >= 32);

  if (!pages.length) {
    return res.status(400).json({ ok: false, error: 'IMAGE_REQUIRED' });
  }
  const totalBase64Length = pages.reduce((acc, p) => acc + p.imageBase64.length, 0);
  if (totalBase64Length > MAX_TOTAL_BASE64_LENGTH) {
    return res.status(413).json({ ok: false, error: 'IMAGE_TOO_LARGE' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      configured: false,
      reason: 'GEMINI_KEY_MISSING',
    });
  }

  const quota = await checkAndConsumeAiQuota(req, {
    scope: 'ocr',
    authLimit: 20,
    guestLimit: 4,
  });

  if (!quota.allowed) {
    return res.status(429).json({
      ok: false,
      configured: true,
      error: 'OCR_RATE_LIMITED',
    });
  }

  const systemText =
    `Extract ONLY text and fields literally visible across the attached document page(s) (printed or handwritten Arabic/English). ` +
    `Multiple pages may belong to the same purchase invoice and warranty booklet—check ALL pages and combine matching details (e.g. date/retailer from page 1 with warranty period/serial/stamp from page 2). ` +
    `NEVER guess, invent, or fill in default brands, models, serials, dates, or warranty years. ` +
    `If a field is NOT visibly present in ANY page, return "" for text strings, "unknown" for category/docKind, and 0 for integers. ` +
    `Transcribe legible key Arabic/English text across the page(s) into rawText (up to 650 chars). ` +
    `Set unreadable=true ONLY when all attached images are blank, too blurry, or contain no readable receipt, warranty, document, or appliance info; otherwise set unreadable=false. ` +
    `Dates must be YYYY-MM-DD when visible, else "". Set docKind='maintenance' only if clearly a repair/service bill with parts/labor cost, 'warranty' if clearly a purchase/warranty document, else 'unknown'.`;

  const userParts = [
    ...pages.map((p) => ({
      inlineData: {
        mimeType: p.mimeType,
        data: p.imageBase64,
      },
    })),
    {
      text:
        pages.length > 1
          ? `Read ONLY visible text and fields across ALL ${pages.length} attached document pages into ONE combined JSON. Merge details split across invoice and warranty pages, leave unseen fields empty, and set unreadable=true only if nothing legible appears on any page.`
          : 'Read ONLY visible text and fields from this image into JSON. Leave unseen fields empty and set unreadable=true if nothing legible is present.',
    },
  ];

  const result = await callGeminiStructured({
    models: OCR_MODELS,
    apiKey,
    systemText,
    userParts,
    responseSchema: OCR_SCHEMA,
    mediaResolution: 'MEDIA_RESOLUTION_LOW',
    maxOutputTokens: 780,
    temperature: 0.1,
    timeoutMs: 18000,
  });

  if (!result.ok) {
    return res.status(502).json({
      ok: false,
      configured: true,
      error: 'GEMINI_OCR_FAILED',
      statusCode: result.status,
      detail: result.detail,
    });
  }

  const rawExtracted = result.data && typeof result.data === 'object' ? result.data : {};
  const rawText = typeof rawExtracted.rawText === 'string' ? rawExtracted.rawText.trim() : '';
  const hasAnyStructuredField = Boolean(
    rawExtracted.brand?.trim() ||
    rawExtracted.nameAr?.trim() ||
    rawExtracted.nameEn?.trim() ||
    rawExtracted.model?.trim() ||
    rawExtracted.serial?.trim() ||
    rawExtracted.retailer?.trim()
  );
  const unreadable = Boolean(rawExtracted.unreadable) || (!hasAnyStructuredField && rawText.length < 6);
  const category =
    !rawExtracted.category || rawExtracted.category === 'unknown' ? '' : rawExtracted.category;
  const docKind =
    !rawExtracted.docKind || rawExtracted.docKind === 'unknown' ? '' : rawExtracted.docKind;
  const extracted = {
    ...rawExtracted,
    category,
    docKind,
    unreadable,
    rawText,
  };

  return res.status(200).json({
    ok: true,
    configured: true,
    source: 'gemini',
    model: result.model,
    extracted,
    remainingQuota: quota.remaining,
  });
}
