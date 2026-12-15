export interface SynthesizedActionDraft {
  id: string;
  title: string;
  description: string;
  dateTime: string;
  dateNum: string;
  dateMonth: string;
  daysLeft: string;
  priorityText: 'High' | 'Medium' | 'Normal' | string;
  statusText: string;
  quote: string;
  category: string;
  isConfirmed: boolean;
  isCompleted: boolean;
  checklistItems: string[];
  documentTitle: string;
}

export interface NoticeAnalysisDraft {
  documentTitle: string;
  category: string;
  simpleExplanation: string;
  keySummary: string;
  primaryDeadline: string;
  daysRemaining: string;
  issuingAuthority: string;
  referenceNumber: string;
  rawOcrText: string;
  actions: SynthesizedActionDraft[];
  whatIsItAbout: string;
  tamilExplanation: string;
  tamilActions: string[];
  requiredDocuments: string[];
  expiryDate: string;
  isLocked: boolean;
  aiEngine?: string;
}

const MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function cleanTitle(name: string): string {
  if (!name.trim()) return 'Official Notice Document';
  const base = name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const low = base.toLowerCase();
  if (
    !base ||
    low.startsWith('notice ') ||
    low.startsWith('scanned notice') ||
    /^(img|pxl|doc|file|scan)[\s0-9]+$/i.test(low)
  ) {
    return 'Official Notice Document';
  }
  return base
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function stableHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function parseDateTokens(rawDate: string): { dateNum: string; dateMonth: string; daysLeft: string } {
  const cleaned = rawDate.trim();
  const parsed = new Date(cleaned);
  if (!Number.isNaN(parsed.getTime()) && /\d{4}/.test(cleaned)) {
    const now = new Date();
    const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startTarget = new Date(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate()
    ).getTime();
    const diffDays = Math.round((startTarget - startNow) / (1000 * 60 * 60 * 24));
    const daysLeft =
      diffDays < 0
        ? 'Past deadline'
        : diffDays === 0
          ? 'Due today'
          : diffDays === 1
            ? '1 day left'
            : `${diffDays} days left`;

    return {
      dateNum: String(parsed.getDate()).padStart(2, '0'),
      dateMonth: MONTH_SHORT[parsed.getMonth()] || 'DUE',
      daysLeft,
    };
  }

  const dayMatch = cleaned.match(/\b(\d{1,2})\b/);
  const monthMatch = cleaned.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b/i
  );

  return {
    dateNum: dayMatch ? dayMatch[1].padStart(2, '0') : '20',
    dateMonth: monthMatch ? monthMatch[1].slice(0, 3).toUpperCase() : 'DUE',
    daysLeft: 'Due Soon',
  };
}

function detectSmartPriority(line: string, ocrFullText: string, index = 0): 'High' | 'Medium' | 'Normal' {
  const low = `${line} ${ocrFullText}`.toLowerCase();
  if (
    low.includes('court') ||
    low.includes('arrest') ||
    low.includes('disconnect') ||
    low.includes('penalty') ||
    low.includes('fine') ||
    low.includes('summons') ||
    low.includes('urgent') ||
    low.includes('immediate') ||
    low.includes('final notice') ||
    index === 0
  ) {
    return 'High';
  }
  if (
    low.includes('mandatory') ||
    low.includes('compulsory') ||
    low.includes('strict') ||
    low.includes('deadline') ||
    low.includes('submit') ||
    low.includes('pay') ||
    index === 1
  ) {
    return 'Medium';
  }
  return 'Normal';
}

function extractRequiredDocumentChecklist(rawLines: string[]): string[] {
  const checklist: string[] = [];
  const docKeywords: Array<[string, string[]]> = [
    ['ID Proof / Identity Proof', ['id proof', 'identity', 'voter id', 'aadhaar', 'pan card', 'passport']],
    ['Original Notice / Bill Copy', ['original', 'copy of notice', 'bill', 'invoice', 'receipt', 'challan']],
    ['Payment / Fee Receipt', ['fee receipt', 'payment proof', 'counterfoil', 'bank statement']],
    ['Passport Size Photograph', ['photo', 'photograph', 'passport size']],
    ['Educational Certificates', ['marksheet', 'degree', 'diploma', 'certificate']],
    ['Completed Application Form', ['application form', 'filled form', 'annexure', 'declaration']],
  ];

  for (const line of rawLines) {
    const low = line.toLowerCase();
    for (const [label, triggers] of docKeywords) {
      if (triggers.some((t) => low.includes(t)) && !checklist.includes(label)) {
        checklist.push(label);
      }
    }
  }

  if (checklist.length === 0) {
    checklist.push(
      'Identification Proof',
      'Original Document / Printed Notice',
      'Relevant Supporting Records'
    );
  }
  return checklist.slice(0, 4);
}

/**
 * TypeScript port of Android DocumentAnalysis.kt `synthesizeAnalysis(ocrText, titleHint)`.
 */
export function synthesizeNoticeAnalysis(ocrText: string, titleHint: string): NoticeAnalysisDraft {
  const trimmedOcr = ocrText.trim();
  const hasText = trimmedOcr.length > 0;

  const rawLines = trimmedOcr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(
      (line) =>
        line.length > 2 &&
        !line.startsWith('---') &&
        !line.startsWith('===') &&
        !line.toLowerCase().startsWith('page ')
    );

  const cleanedFileTitle = cleanTitle(titleHint);

  // 1. Extract Title
  const subjectRegex = /^(?:Sub|Subject|Regarding|Circular|Notice|Notification|Order)[\s.:-]+(.*)/i;
  let subjectLine: string | null = null;
  for (const line of rawLines) {
    const m = line.match(subjectRegex);
    const val = m?.[1]?.trim();
    if (val && val.length >= 5 && val.length <= 80) {
      subjectLine = val;
      break;
    }
  }

  let docTitle = 'Official Notice Document';
  if (subjectLine) {
    docTitle = subjectLine;
  } else if (rawLines.length > 0) {
    const candidate = rawLines.slice(0, 10).find((l) => {
      const low = l.toLowerCase();
      return (
        l.length >= 6 &&
        l.length <= 75 &&
        !low.startsWith('tel') &&
        !low.startsWith('phone') &&
        !low.startsWith('email') &&
        !low.startsWith('date') &&
        !low.startsWith('www.') &&
        !low.startsWith('http') &&
        !low.startsWith('ref') &&
        !low.includes('@') &&
        !/^\d+/.test(low)
      );
    });
    docTitle = candidate || cleanedFileTitle;
  } else if (cleanedFileTitle !== 'Official Notice Document') {
    docTitle = cleanedFileTitle;
  }

  // 2. Extract Issuing Authority
  const authorityKeywords = [
    'office of',
    'department of',
    'government of',
    'ministry of',
    'controller of',
    'dean',
    'principal',
    'registrar',
    'university',
    'college',
    'board',
    'council',
    'corporation',
    'directorate',
    'hospital',
    'bank',
    'institute',
    'authority',
  ];
  const authorityLine =
    rawLines
      .slice(0, 12)
      .find((line) => authorityKeywords.some((kw) => line.toLowerCase().includes(kw))) ||
    rawLines.slice(0, 3).find((l) => l.length >= 5 && l.length <= 50 && !/\d/.test(l)) ||
    'Administrative Office';
  const authority = authorityLine.slice(0, 55);

  // 3. Extract Reference Code
  const refRegex =
    /(?:Ref|Circular|Notice|Memo|Order|Rc|File|Bill\s*No|Invoice\s*No|Receipt\s*No)[\s.:#-]+([A-Za-z0-9/_-]{3,35})/i;
  const detectedRef =
    trimmedOcr.match(refRegex)?.[1] || `N2A/2026/DOC-${(stableHash(docTitle) % 900) + 100}`;

  // 4. Detect Category
  const lowerText = `${trimmedOcr} ${titleHint}`.toLowerCase();
  let docCategory = 'Official Notice & Directive';
  if (
    /patient|diagnosis|hemoglobin|cholesterol|glucose|blood test|lab report|pathology|radiology|ecg|mri|x-ray|prescription|physician/.test(
      lowerText
    )
  ) {
    docCategory = 'Medical & Lab Report';
  } else if (
    /fee|tuition|dues|bill|invoice|receipt|fine|arrears|challan|payment/.test(lowerText)
  ) {
    docCategory = 'Official Fee Bill & Dues';
  } else if (/exam|test|semester|timetable|hall ticket|admit card|schedule/.test(lowerText)) {
    docCategory = 'Examination & Schedule';
  } else if (/admission|enrollment|counseling|allotment|seat/.test(lowerText)) {
    docCategory = 'Admission & Enrollment';
  } else if (/holiday|leave|closed|closure|vacation|festival/.test(lowerText)) {
    docCategory = 'Institutional Holiday & Circular';
  } else if (/project|proposal|hackathon|workshop|seminar|conference|prototype/.test(lowerText)) {
    docCategory = 'Academic Project & Event';
  } else if (/placement|interview|recruitment|internship|job/.test(lowerText)) {
    docCategory = 'Placement & Career Notice';
  }

  // 5. Extract Dates & Deadlines
  const dateRegex =
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+\d{2,4})\b/gi;
  const altDateRegex =
    /\b((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{2,4})\b/gi;
  const shortMonthDayRegex =
    /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*)\b/gi;
  const numericDateRegex = /\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\b/g;
  const isoDateRegex = /\b(\d{4}-\d{1,2}-\d{1,2})\b/g;
  const timeRegex = /\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b/i;

  const extractedDates = Array.from(
    new Set([
      ...(trimmedOcr.match(dateRegex) || []),
      ...(trimmedOcr.match(altDateRegex) || []),
      ...(trimmedOcr.match(isoDateRegex) || []),
      ...(trimmedOcr.match(numericDateRegex) || []),
      ...(trimmedOcr.match(shortMonthDayRegex) || []),
    ].map((d) => d.trim()))
  );

  const hasDeadline = extractedDates.length > 0;
  const detectedDate = hasDeadline ? extractedDates[0] : '';
  const detectedTime = hasDeadline ? trimmedOcr.match(timeRegex)?.[1]?.trim() || '' : '';
  const primaryDeadline = hasDeadline
    ? detectedTime
      ? `${detectedDate} • ${detectedTime}`
      : detectedDate
    : '';

  // 6. Simplify Report into Understandable Language & Simple Notes
  const simplifyToPlainLanguage = (text: string): string => {
    return text
      .replace(/\bare hereby informed(?: that)?\b/gi, 'should note:')
      .replace(/\bis hereby notified(?: that)?\b/gi, 'notes:')
      .replace(/\bhereby\b/gi, '')
      .replace(/\bin accordance with\b/gi, 'following')
      .replace(/\bprior to\b/gi, 'before')
      .replace(/\bsubsequent to\b/gi, 'after')
      .replace(/\baforementioned\b/gi, 'above')
      .replace(/\bcommence\b/gi, 'start')
      .replace(/\bremit\b/gi, 'pay')
      .replace(/\bmandatory\b/gi, 'required')
      .replace(/\bexpedite\b/gi, 'complete quickly')
      .replace(/\bundergo\b/gi, 'get')
      .replace(/\bconsult with\b/gi, 'consult')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .replace(/^[:\-•\s]+/, '')
      .trim();
  };

  const sentenceCandidates = rawLines
    .flatMap((line) => line.split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);
  const effectiveCandidates = sentenceCandidates.length > 0 ? sentenceCandidates : rawLines;

  const contentKeywords = [
    'hereby',
    'inform',
    'notif',
    'request',
    'direct',
    'conduct',
    'attend',
    'submit',
    'pay',
    'schedul',
    'regard',
    'held on',
    'closed',
    'holiday',
    'deadline',
    'fee',
    'exam',
    'summary',
    'conclusion',
    'impression',
    'finding',
    'result',
    'recommend',
    'advis',
    'elevated',
    'abnormal',
    'normal',
    'follow-up',
    'follow up',
    'test',
    'report',
    'eligib',
    'requir',
    'must',
    'should',
  ];
  const informativeLines = effectiveCandidates.filter((l) => {
    const low = l.toLowerCase();
    return (
      l.length >= 10 &&
      l.length <= 280 &&
      !low.startsWith('tel') &&
      !low.startsWith('phone') &&
      !low.startsWith('email') &&
      !low.startsWith('www.') &&
      !low.startsWith('http') &&
      !low.startsWith('ref')
    );
  });

  const scoredSummary = informativeLines.map((line, idx) => {
    const low = line.toLowerCase();
    let score = contentKeywords.filter((k) => low.includes(k)).length * 2;
    if (idx < 5) score += 1;
    if (line.length >= 25 && line.length <= 180) score += 1;
    return { idx, line, score };
  });

  const chosenPoints: string[] = [];
  const seenNorm = new Set<string>();
  const bucketCount = informativeLines.length > 15 ? 4 : 1;
  const bucketSize = Math.max(1, Math.ceil(informativeLines.length / bucketCount));
  const bucketTop: typeof scoredSummary = [];
  for (let b = 0; b < bucketCount; b += 1) {
    const top = scoredSummary
      .slice(b * bucketSize, (b + 1) * bucketSize)
      .filter((x) => x.score > 0)
      .sort((a, bItem) => bItem.score - a.score)[0];
    if (top) bucketTop.push(top);
  }
  const prioritizedPool = [
    ...bucketTop,
    ...scoredSummary.filter((x) => x.score > 0).sort((a, bItem) => bItem.score - a.score),
  ];
  for (const item of prioritizedPool) {
    if (chosenPoints.length >= 5) break;
    const simple = simplifyToPlainLanguage(item.line);
    const norm = simple.toLowerCase().slice(0, 45);
    if (simple.length >= 10 && !seenNorm.has(norm)) {
      seenNorm.add(norm);
      chosenPoints.push(simple);
    }
  }

  if (chosenPoints.length === 0) {
    informativeLines.slice(0, 3).forEach((line) => {
      const simple = simplifyToPlainLanguage(line);
      const norm = simple.toLowerCase().slice(0, 45);
      if (simple && !seenNorm.has(norm)) {
        seenNorm.add(norm);
        chosenPoints.push(simple);
      }
    });
  }
  if (chosenPoints.length === 0 && rawLines.length > 0) {
    rawLines.slice(0, 2).forEach((line) => {
      const simple = simplifyToPlainLanguage(line);
      if (simple) chosenPoints.push(simple);
    });
  }

  const distinctPoints = chosenPoints.slice(0, 5);
  const joinedSimpleNotes = distinctPoints.map((p) => `• ${p}`).join('\n');

  const whatIsItAbout =
    hasText && joinedSimpleNotes
      ? (() => {
          const header =
            authority !== 'Administrative Office'
              ? `Simple Note (${authority} — ${docTitle}):`
              : `Simple Note (${docTitle}):`;
          const full = `${header}\n${joinedSimpleNotes}`;
          return full.length > 760 ? `${full.slice(0, 757).trimEnd()}...` : full;
        })()
      : `Simple Note for '${docTitle}' (${docCategory}) from ${authority}.`;

  const detectedChecklist = extractRequiredDocumentChecklist(rawLines);

  const translateCategoryToTamil = (cat: string): string => {
    if (cat.includes('Medical')) return 'மருத்துவ / ஆய்வக அறிக்கை';
    if (cat.includes('Fee')) return 'கட்டண விவரம் & நிலுவை';
    if (cat.includes('Exam')) return 'தேர்வு & அட்டவணை';
    if (cat.includes('Admission')) return 'சேர்க்கை & பதிவு';
    if (cat.includes('Holiday')) return 'விடுமுறை & சுற்றறிக்கை';
    if (cat.includes('Project')) return 'கல்வித் திட்டம் & நிகழ்வு';
    if (cat.includes('Placement')) return 'வேலைவாய்ப்பு & நேர்காணல்';
    return 'அதிகாரப்பூர்வ அறிவிப்பு';
  };

  const translateTextToTamil = (text: string): string => {
    const phraseMap: Array<[RegExp, string]> = [
      [/\bfinal-year students\b|\bfinal year students\b/gi, 'இறுதி ஆண்டு மாணவர்கள்'],
      [/\ball students\b/gi, 'அனைத்து மாணவர்களும்'],
      [/\bstudents\b/gi, 'மாணவர்கள்'],
      [/\bpatients?\b/gi, 'நோயாளி'],
      [/\bexamination fee\b|\bexam fee\b/gi, 'தேர்வுக் கட்டணம்'],
      [/\btuition fee\b/gi, 'கல்விக் கட்டணம்'],
      [/\bfee receipt\b/gi, 'கட்டண ரசீது'],
      [/\bfee\b/gi, 'கட்டணம்'],
      [/\bblood glucose\b|\bglucose\b/gi, 'இரத்த சர்க்கரை அளவு'],
      [/\bblood test\b/gi, 'இரத்தப் பரிசோதனை'],
      [/\blab test\b/gi, 'ஆய்வகப் பரிசோதனை'],
      [/\belevated above normal range\b|\belevated\b/gi, 'இயல்பை விட அதிகமாக உள்ளது'],
      [/\bnormal range\b/gi, 'இயல்பான அளவு'],
      [/\bfollow-up review\b|\bfollow-up\b|\bfollow up\b/gi, 'தொடர் பரிசோதனை'],
      [/\bconsult your physician\b|\bconsult your doctor\b|\bconsult\b/gi, 'மருத்துவரை அணுகவும்'],
      [/\bapplication form\b/gi, 'விண்ணப்பப் படிவம்'],
      [/\bhall ticket\b|\badmit card\b/gi, 'ஹால் டிக்கெட்'],
      [/\baadhaar\b|\baadhar\b/gi, 'ஆதார் அட்டை'],
      [/\bid proof\b|\bidentity card\b/gi, 'அடையாள அட்டை'],
      [/\bpassport size photograph\b|\bphotograph\b|\bphoto\b/gi, 'புகைப்படம்'],
      [/\breceipt\b/gi, 'ரசீது'],
      [/\bon or before\b|\bbefore\b/gi, 'முன்பாக'],
      [/\blast date\b|\bdeadline\b/gi, 'கடைசி தேதி'],
      [/\bsubmit\b/gi, 'சமர்ப்பிக்கவும்'],
      [/\bpay\b/gi, 'செலுத்தவும்'],
      [/\bupload\b/gi, 'பதிவேற்றவும்'],
      [/\bregister\b/gi, 'பதிவு செய்யவும்'],
      [/\battend\b/gi, 'கலந்து கொள்ளவும்'],
      [/\bverify\b/gi, 'சரிபார்க்கவும்'],
      [/\bdownload\b/gi, 'பதிவிறக்கவும்'],
      [/\bbring\b|\bcarry\b/gi, 'எடுத்துச் செல்லவும்'],
      [/\brecommended\b|\badvised\b/gi, 'பரிந்துரைக்கப்படுகிறது'],
      [/\bfor verification\b/gi, 'சரிபார்ப்பிற்காக'],
      [/\bfor confirmation\b/gi, 'உறுதிப்படுத்தலுக்காக'],
    ];
    let out = text;
    for (const [regex, ta] of phraseMap) {
      out = out.replace(regex, ta);
    }
    return out.replace(/\s{2,}/g, ' ').trim();
  };

  const tamilExplanation = !hasText
    ? 'அறிவிப்பில் குறிப்பிடப்படவில்லை (கோப்பு தெளிவாக இல்லை அல்லது உரை பிரித்தெடுக்க முடியவில்லை).'
    : [
        `எளிய குறிப்பு (${translateCategoryToTamil(docCategory)}): '${docTitle}'`,
        authority && authority !== 'Administrative Office' ? `வெளியிட்டவர்: ${authority}` : '',
        ...distinctPoints.slice(0, 4).map((p) => `• ${translateTextToTamil(p)}`),
        primaryDeadline ? `கடைசி தேதி: ${primaryDeadline}` : '',
        detectedChecklist.length > 0
          ? `தேவையான ஆவணங்கள்: ${detectedChecklist.map((d) => translateTextToTamil(d)).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

  // 7. Extract Actionable Tasks & Report Recommendations (Deadline + Non-Deadline)
  const actionVerbs = [
    'submit',
    'pay',
    'upload',
    'register',
    'attend',
    'verify',
    'download',
    'fill',
    'apply',
    'check',
    'report',
    'send',
    'collect',
    'bring',
    'complete',
    'confirm',
    'review',
    'meet',
    'contact',
    'inform',
    'note',
    'visit',
    'ensure',
    'clear',
    'forward',
    'present',
    'remit',
    'deposit',
    'undergo',
    'consult',
    'monitor',
    'repeat',
    'retest',
    'schedule',
    'book',
    'renew',
    'update',
    'fix',
    'repair',
    'replace',
    'rectify',
    'avoid',
    'follow',
    'maintain',
    'carry',
  ];
  const actionPhrases = [
    'get a ',
    'get the ',
    'get your ',
    'get tested',
    'get checked',
    'blood test',
    'lab test',
    'diagnostic test',
    'take the test',
    'follow-up',
    'follow up',
    'checkup',
    'check-up',
    'recommended',
    'advised to',
    'suggested to',
    'need to',
    'required to',
    'must ',
    'should ',
    'take medication',
    'take medicine',
  ];

  const seenActions = new Set<string>();
  const actionLines = effectiveCandidates.filter((line) => {
    const low = line.toLowerCase();
    if (line.length < 8 || line.length > 280) return false;
    const matches =
      actionVerbs.some((v) => new RegExp(`\\b${v}\\b`, 'i').test(low)) ||
      actionPhrases.some((p) => low.includes(p));
    if (!matches) return false;
    const key = low.slice(0, 50);
    if (seenActions.has(key)) return false;
    seenActions.add(key);
    return true;
  });

  const actions: SynthesizedActionDraft[] = [];
  const tamilActions: string[] = [];

  if (actionLines.length > 0) {
    actionLines.slice(0, 6).forEach((line, idx) => {
      const cleanLine = simplifyToPlainLanguage(line);
      const taskTitle = cleanLine.length > 58 ? `${cleanLine.slice(0, 55).trim()}...` : cleanLine;
      const lineDate = extractedDates.find((d) => line.toLowerCase().includes(d.toLowerCase()));
      const isDeadlineAction = /before|deadline|submit|pay|last date|due/i.test(line);
      const taskDate = lineDate || (isDeadlineAction ? detectedDate : '');
      const dateMeta = taskDate
        ? parseDateTokens(taskDate)
        : { dateNum: '', dateMonth: '', daysLeft: '' };
      const priorityText = detectSmartPriority(line, trimmedOcr, idx);
      const taskDateTime = taskDate
        ? detectedTime && (lineDate || isDeadlineAction)
          ? `${taskDate} • ${detectedTime}`
          : taskDate
        : '';

      actions.push({
        id: crypto.randomUUID(),
        title: taskTitle,
        description: cleanLine,
        dateTime: taskDateTime,
        dateNum: dateMeta.dateNum,
        dateMonth: dateMeta.dateMonth,
        daysLeft: dateMeta.daysLeft,
        priorityText,
        statusText: taskDateTime ? 'Extracted from notice' : 'Action / Recommendation from report',
        quote: `"${line}"`,
        category: docCategory,
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      });
      const taAction = translateTextToTamil(cleanLine);
      tamilActions.push(taskDateTime ? `${taAction} (கடைசி தேதி: ${taskDateTime})` : taAction);
    });
  } else if (docCategory.includes('Fee')) {
    const meta = hasDeadline
      ? parseDateTokens(primaryDeadline)
      : { dateNum: '', dateMonth: '', daysLeft: '' };
    const dlPhrase = hasDeadline ? ` before ${primaryDeadline}` : '';
    actions.push(
      {
        id: crypto.randomUUID(),
        title: `Complete fee payment for ${docTitle}`,
        description: `Settle outstanding fee balance through portal or bank clearance${dlPhrase}.`,
        dateTime: primaryDeadline,
        dateNum: meta.dateNum,
        dateMonth: meta.dateMonth,
        daysLeft: meta.daysLeft,
        priorityText: 'High',
        statusText: hasDeadline ? 'Deadline in file' : 'No deadline in file',
        quote: '"Pay fees as instructed"',
        category: 'Finance',
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      },
      {
        id: crypto.randomUUID(),
        title: 'Download fee payment acknowledgment receipt',
        description: 'Retain official transaction proof and submit copy to department office.',
        dateTime: primaryDeadline,
        dateNum: meta.dateNum,
        dateMonth: meta.dateMonth,
        daysLeft: meta.daysLeft,
        priorityText: 'Medium',
        statusText: 'Suggested step',
        quote: '"Retain payment receipt for records"',
        category: 'Finance',
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      }
    );
    tamilActions.push(
      'கட்டணத்தை ஆன்லைனில் உரிய முறையில் செலுத்துங்கள்',
      'கட்டண ரசீதை பதிவிறக்கம் செய்து பாதுகாக்கவும்'
    );
  } else if (docCategory.includes('Exam')) {
    const meta = hasDeadline
      ? parseDateTokens(primaryDeadline)
      : { dateNum: '', dateMonth: '', daysLeft: '' };
    actions.push(
      {
        id: crypto.randomUUID(),
        title: `Verify exam schedule for ${docTitle}`,
        description: 'Confirm registered paper codes, exam dates, and hall ticket eligibility on portal.',
        dateTime: primaryDeadline,
        dateNum: meta.dateNum,
        dateMonth: meta.dateMonth,
        daysLeft: meta.daysLeft,
        priorityText: 'High',
        statusText: hasDeadline ? 'Deadline in file' : 'No deadline in file',
        quote: '"Verify course codes and schedule"',
        category: 'Academic',
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      },
      {
        id: crypto.randomUUID(),
        title: 'Download official hall ticket',
        description: 'Access portal and print hall pass before reporting to examination center.',
        dateTime: primaryDeadline,
        dateNum: meta.dateNum,
        dateMonth: meta.dateMonth,
        daysLeft: meta.daysLeft,
        priorityText: 'High',
        statusText: 'Required step',
        quote: '"Hall tickets accessible on portal"',
        category: 'Academic',
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      }
    );
    tamilActions.push(
      'தேர்வு அட்டவணை மற்றும் பாடங்களை சரிபார்க்கவும்',
      'ஹால் டிக்கெட்டை பதிவிறக்கம் செய்யவும்'
    );
  } else if (docCategory.includes('Holiday')) {
    const meta = hasDeadline
      ? parseDateTokens(primaryDeadline)
      : { dateNum: '', dateMonth: '', daysLeft: '' };
    actions.push({
      id: crypto.randomUUID(),
      title: 'Note holiday closure and reopening dates',
      description: `${authority} circular regarding schedule and reopening dates.`,
      dateTime: primaryDeadline,
      dateNum: meta.dateNum,
      dateMonth: meta.dateMonth,
      daysLeft: meta.daysLeft,
      priorityText: 'Medium',
      statusText: hasDeadline ? 'Deadline in file' : 'No deadline in file',
      quote: '"Note closure and resumption dates"',
      category: 'General',
      isConfirmed: true,
      isCompleted: false,
      checklistItems: detectedChecklist,
      documentTitle: docTitle,
    });
    tamilActions.push('விடுமுறை மற்றும் மறுதிறப்பு தேதிகளை குறித்துக்கொள்ளவும்');
  } else {
    const meta = hasDeadline
      ? parseDateTokens(primaryDeadline)
      : { dateNum: '', dateMonth: '', daysLeft: '' };
    const dlPhrase = hasDeadline ? ` before ${primaryDeadline}` : '';
    actions.push({
      id: crypto.randomUUID(),
      title: `Review key points in ${docTitle}`,
      description: `Review directives issued by ${authority} regarding '${docTitle}'${dlPhrase}.`,
      dateTime: primaryDeadline,
      dateNum: meta.dateNum,
      dateMonth: meta.dateMonth,
      daysLeft: meta.daysLeft,
      priorityText: 'Medium',
      statusText: hasDeadline ? 'Deadline in file' : 'No deadline in file',
      quote: '"Review document instructions"',
      category: docCategory,
      isConfirmed: true,
      isCompleted: false,
      checklistItems: detectedChecklist,
      documentTitle: docTitle,
    });
    tamilActions.push('ஆவணத்தில் உள்ள முக்கிய விவரங்களை மதிப்பாய்வு செய்யவும்');
  }

  const displayRawText = hasText
    ? trimmedOcr
    : `${authority}\nDOCUMENT: ${docTitle}\nReference Code: ${detectedRef}\n\nSUMMARY\n${whatIsItAbout}\n\nACTIONS\n${actions
        .map((a, i) => `${i + 1}. ${a.title}: ${a.description}`)
        .join('\n')}`;

  const keySummary = hasDeadline
    ? `${whatIsItAbout} (Deadline: ${primaryDeadline})`
    : whatIsItAbout;

  return {
    documentTitle: docTitle,
    category: docCategory,
    simpleExplanation: whatIsItAbout,
    keySummary,
    primaryDeadline,
    daysRemaining: hasDeadline ? actions[0]?.daysLeft || 'Scheduled' : '',
    issuingAuthority: authority,
    referenceNumber: detectedRef,
    rawOcrText: displayRawText,
    actions,
    whatIsItAbout,
    tamilExplanation,
    tamilActions,
    requiredDocuments: detectedChecklist,
    expiryDate: detectedDate,
    isLocked: false,
  };
}

const QA_STOP_WORDS = new Set([
  'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'how',
  'this', 'that', 'these', 'those', 'there', 'here', 'about', 'with', 'from',
  'have', 'has', 'had', 'does', 'did', 'will', 'would', 'should', 'could',
  'please', 'tell', 'document', 'notice', 'file', 'they', 'their', 'them',
  'your', 'you', 'can', 'are', 'for', 'the', 'and', 'any', 'into', 'need',
  'is', 'am', 'was', 'were', 'be', 'been', 'being', 'do', 'in', 'on', 'at',
  'to', 'of', 'it', 'its', 'or', 'as', 'by', 'if', 'an', 'my', 'me', 'we',
  'us', 'so', 'not', 'but', 'all', 'get', 'got', 'let', 'per', 'via', 'also',
]);
const SHORT_DOMAIN_TERMS = new Set(['id', 'cv', 'ug', 'pg', 'rs']);

/**
 * Local fallback matching Android NoticeAiAssistant.answerQuestion when backend is unreachable.
 */
export function answerNoticeQuestionOffline(question: string, doc: NoticeAnalysisDraft): string {
  const q = question.toLowerCase().trim();
  if (!q) return 'Please enter a question about this notice.';
  const lines = doc.rawOcrText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (/deadline|due date|by when|last date|when/.test(q)) {
    if (doc.primaryDeadline) {
      const rem = doc.daysRemaining ? ` (${doc.daysRemaining})` : '';
      return `The primary deadline for '${doc.documentTitle}' is ${doc.primaryDeadline}${rem}.`;
    }
    return 'Not mentioned in the notice.';
  }
  if (/document|bring|attach|enclosure|certificate|id proof/.test(q)) {
    if (doc.requiredDocuments.length > 0) {
      return `Required documents identified:\n${doc.requiredDocuments.map((d) => `• ${d}`).join('\n')}`;
    }
    const matched = lines.filter((l) =>
      /bring|attach|enclose|certificate|id proof|aadhaar|aadhar|photo|receipt|form|copy|hall ticket/i.test(l)
    );
    return matched.length > 0
      ? `Document requirements from the notice:\n${matched.slice(0, 3).map((l) => `• ${l}`).join('\n')}`
      : 'Not mentioned in the notice.';
  }
  if (/action|what should i do|to do|steps|task|how to|apply|process/.test(q)) {
    if (doc.actions.length > 0) {
      return `Actions identified from this notice:\n${doc.actions
        .map((a) => (a.dateTime ? `• ${a.title} (Due: ${a.dateTime})` : `• ${a.title}`))
        .join('\n')}`;
    }
    return 'Not mentioned in the notice.';
  }
  if (/who|authority|issued|department|office/.test(q)) {
    return `This document was issued by ${doc.issuingAuthority}${doc.referenceNumber ? ` (Ref: ${doc.referenceNumber})` : ''}.`;
  }
  if (/contact|email|phone|call|helpline/.test(q)) {
    const contactLines = lines.filter((l) => /@|phone|tel|contact|helpline|\b\d{10}\b/i.test(l));
    return contactLines.length > 0
      ? `Contact details in the notice:\n${contactLines.slice(0, 3).map((l) => `• ${l}`).join('\n')}`
      : 'Not mentioned in the notice.';
  }
  if (/eligib|criteria|who can|qualif/.test(q)) {
    const eligLines = lines.filter((l) =>
      /eligib|only for|students of|final year|semester|cgpa|percentage|must have/i.test(l)
    );
    return eligLines.length > 0
      ? `Eligibility / conditions from the notice:\n${eligLines.slice(0, 3).map((l) => `• ${l}`).join('\n')}`
      : 'Not mentioned in the notice.';
  }
  if (/fee|cost|amount|pay|fine|penalty|price/.test(q)) {
    const feeLines = lines.filter((l) => /fee|rs|inr|₹|amount|pay|fine|penalty/i.test(l));
    return feeLines.length > 0
      ? `Payment & fee details extracted from the notice:\n${feeLines
          .slice(0, 3)
          .map((l) => `• ${l}`)
          .join('\n')}`
      : 'Not mentioned in the notice.';
  }
  if (/tamil/.test(q)) {
    return `தமிழ் விளக்கம்:\n${doc.tamilExplanation}`;
  }
  if (/summary|what is this|about|explain|purpose/.test(q)) {
    return doc.simpleExplanation || doc.keySummary;
  }

  const keywords = q
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => (w.length >= 3 || SHORT_DOMAIN_TERMS.has(w)) && !QA_STOP_WORDS.has(w));

  const searchable = Array.from(
    new Set([
      ...lines,
      ...doc.actions.map((a) => `${a.title}: ${a.description}`),
      ...doc.requiredDocuments.map((d) => `Required document: ${d}`),
    ])
  );

  const scored = searchable
    .map((candidate) => {
      const cLow = candidate.toLowerCase();
      const score = keywords.reduce((sum, kw) => {
        if (new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(cLow)) return sum + 3;
        if (cLow.includes(kw)) return sum + 1;
        return sum;
      }, 0);
      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return `From the notice:\n${scored.slice(0, 3).map((s) => `• ${s.candidate}`).join('\n')}`;
  }

  return 'Not mentioned in the notice.';
}

interface PythonAnalyzeResponse {
  success?: boolean;
  what_is_it_about?: string;
  tamil_explanation?: string;
  primary_deadline?: string;
  required_documents?: string[];
  tamil_actions?: string[];
}

/**
 * Best-effort enrichment via PHP -> Python AI engine (ai/analyze_notice.php).
 * Falls back cleanly to the local draft if backend/Python is unreachable.
 */
export async function enrichNoticeWithPythonAi(
  local: NoticeAnalysisDraft,
  rawText: string
): Promise<NoticeAnalysisDraft> {
  if (!rawText.trim()) return { ...local, aiEngine: local.aiEngine || 'On-Device AI' };
  try {
    const { apiClient } = await import('@/services/apiClient');
    const res = await apiClient.post<PythonAnalyzeResponse>('ai/analyze_notice.php', {
      document_title: local.documentTitle,
      document_text: rawText.slice(0, 25000),
    });
    const data = res.data;
    if (!data?.success) {
      return { ...local, aiEngine: local.aiEngine || 'On-Device AI' };
    }
    const mergedDocs = Array.from(
      new Set([...local.requiredDocuments, ...(data.required_documents || [])])
    ).slice(0, 6);
    const about = data.what_is_it_about?.trim() || local.whatIsItAbout;
    return {
      ...local,
      simpleExplanation: about,
      whatIsItAbout: about,
      tamilExplanation: data.tamil_explanation?.trim() || local.tamilExplanation,
      primaryDeadline: local.primaryDeadline || data.primary_deadline?.trim() || '',
      requiredDocuments: mergedDocs,
      tamilActions:
        data.tamil_actions && data.tamil_actions.length > 0 ? data.tamil_actions : local.tamilActions,
      aiEngine: 'Python AI via PHP',
    };
  } catch {
    return { ...local, aiEngine: local.aiEngine || 'On-Device AI' };
  }
}
