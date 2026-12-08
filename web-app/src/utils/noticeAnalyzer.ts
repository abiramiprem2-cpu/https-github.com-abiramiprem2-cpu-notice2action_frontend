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

  // 6. Synthesize Short Summary (EN & Tamil)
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
  ];
  const informativeLines = rawLines.filter((l) => {
    const low = l.toLowerCase();
    return (
      l.length >= 18 &&
      l.length <= 180 &&
      !low.startsWith('tel') &&
      !low.startsWith('phone') &&
      !low.startsWith('email') &&
      !low.startsWith('www.') &&
      !low.startsWith('http') &&
      !low.startsWith('ref')
    );
  });
  const coreSentences = informativeLines
    .filter((l) => contentKeywords.some((k) => l.toLowerCase().includes(k)))
    .slice(0, 2);

  const chosenSnippet = (
    coreSentences.length > 0
      ? coreSentences.join('. ')
      : informativeLines.length > 0
        ? informativeLines.slice(0, 2).join('. ')
        : rawLines.slice(0, 2).join('. ')
  )
    .replace(/\.\.+/g, '.')
    .trim();

  const shortBody =
    chosenSnippet.length > 200 ? `${chosenSnippet.slice(0, 197).trimEnd()}...` : chosenSnippet;

  const whatIsItAbout =
    hasText && shortBody
      ? (() => {
          const prefix = authority !== 'Administrative Office' ? `${authority} — ` : '';
          const full = `${prefix}${shortBody}`;
          return full.length > 240 ? `${full.slice(0, 237).trimEnd()}...` : full;
        })()
      : `Short summary for '${docTitle}' (${docCategory}) from ${authority}.`;

  const tamilExplanation =
    hasText && shortBody
      ? `சுருக்கம் (${authority}): '${docTitle}' - ${shortBody}`
      : `சுருக்கம்: ${authority} வெளியிட்ட '${docTitle}' (${docCategory}) ஆவணம்.`;

  // 7. Extract Actionable Tasks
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
  ];

  const actionLines = rawLines.filter(
    (line) => line.length >= 15 && line.length <= 150 && actionVerbs.some((v) => line.toLowerCase().includes(v))
  );

  const actions: SynthesizedActionDraft[] = [];
  const tamilActions: string[] = [];
  const detectedChecklist = extractRequiredDocumentChecklist(rawLines);

  if (actionLines.length > 0) {
    actionLines.slice(0, 4).forEach((line, idx) => {
      const taskTitle = line.length > 48 ? `${line.slice(0, 45).trim()}...` : line;
      const taskDate = extractedDates[idx] || detectedDate;
      const dateMeta = taskDate
        ? parseDateTokens(taskDate)
        : { dateNum: '', dateMonth: '', daysLeft: '' };
      const priorityText = detectSmartPriority(line, trimmedOcr, idx);
      const taskDateTime = taskDate
        ? detectedTime
          ? `${taskDate} • ${detectedTime}`
          : taskDate
        : '';

      actions.push({
        id: crypto.randomUUID(),
        title: taskTitle,
        description: line,
        dateTime: taskDateTime,
        dateNum: dateMeta.dateNum,
        dateMonth: dateMeta.dateMonth,
        daysLeft: dateMeta.daysLeft,
        priorityText,
        statusText: taskDateTime ? 'Extracted from notice' : 'No deadline in file',
        quote: `"${line}"`,
        category: docCategory,
        isConfirmed: true,
        isCompleted: false,
        checklistItems: detectedChecklist,
        documentTitle: docTitle,
      });
      tamilActions.push(`ஆவணத்தில் குறிப்பிடப்பட்டுள்ள பணி: ${taskTitle}`);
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

/**
 * Local fallback matching Android NoticeAiAssistant.answerQuestion when backend is unreachable.
 */
export function answerNoticeQuestionOffline(question: string, doc: NoticeAnalysisDraft): string {
  const q = question.toLowerCase().trim();

  if (/deadline|due date|by when|last date|when/.test(q)) {
    if (doc.primaryDeadline) {
      const rem = doc.daysRemaining ? ` (${doc.daysRemaining})` : '';
      return `The primary deadline for '${doc.documentTitle}' is ${doc.primaryDeadline}${rem}.`;
    }
    return `No specific deadline date was found in '${doc.documentTitle}'.`;
  }
  if (/action|what should i do|to do|steps|task/.test(q)) {
    if (doc.actions.length > 0) {
      return `Actions identified from this notice:\n${doc.actions
        .map((a) => (a.dateTime ? `• ${a.title} (Due: ${a.dateTime})` : `• ${a.title}`))
        .join('\n')}`;
    }
    return 'No immediate action tasks were detected in this notice.';
  }
  if (/who|authority|issued|department|office/.test(q)) {
    return `This document was issued by ${doc.issuingAuthority}${doc.referenceNumber ? ` (Ref: ${doc.referenceNumber})` : ''}.`;
  }
  if (/fee|cost|amount|pay|fine|price/.test(q)) {
    const feeLines = doc.rawOcrText
      .split(/\r?\n/)
      .filter((l) => /fee|rs|inr|₹|amount|pay|fine|penalty/i.test(l));
    return feeLines.length > 0
      ? `Payment & fee details extracted from the notice:\n${feeLines
          .slice(0, 3)
          .map((l) => `• ${l.trim()}`)
          .join('\n')}`
      : 'No specific fee or financial penalty was detected in this document.';
  }
  if (/tamil/.test(q)) {
    return `தமிழ் விளக்கம்:\n${doc.tamilExplanation}`;
  }

  return doc.simpleExplanation || doc.keySummary;
}
