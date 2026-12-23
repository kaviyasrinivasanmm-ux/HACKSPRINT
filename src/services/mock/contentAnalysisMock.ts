/**
 * Rule-based + Client-Side OCR Content Analyzer (with deterministic demo fallback).
 * When the Python FastAPI /ai-service is running (VITE_USE_AI_MOCK=false),
 * contentAnalysisService calls POST /v1/content/analyze and falls back here if offline.
 */
import type {
  AnalysisIndicator,
  AnalysisResult,
  ContentInputType,
  RiskLevel,
  ThreatType,
} from '@/shared/types/models';

export interface AnalyzeContentInput {
  inputType: ContentInputType;
  text?: string;
  url?: string;
  sender?: string;
  subject?: string;
  channel?: 'sms' | 'whatsapp';
  fileName?: string;
  imageDataUrl?: string;
}

export function mapRiskScoreToLevel(score: number): 'low' | 'medium' | 'high' {
  if (score <= 33) return 'low';
  if (score <= 66) return 'medium';
  return 'high';
}

export const DEMO_CHECK_SAMPLES: Record<
  ContentInputType,
  { label: string; suspicious: AnalyzeContentInput; safe: AnalyzeContentInput }
> = {
  url: {
    label: 'URL samples',
    suspicious: {
      inputType: 'url',
      url: 'http://secure-bank-verify.xyz/login',
    },
    safe: {
      inputType: 'url',
      url: 'https://www.onlinesbi.sbi/personal/index.html',
    },
  },
  sms: {
    label: 'SMS / WhatsApp samples',
    suspicious: {
      inputType: 'sms',
      channel: 'sms',
      sender: 'VM-KYCUPD',
      text: 'URGENT: Your bank KYC expires today! Account will be blocked in 2 hours. Click http://bit.ly/kyc-verify-now and enter OTP to reactivate.',
    },
    safe: {
      inputType: 'sms',
      channel: 'sms',
      sender: 'AX-INDPOST',
      text: 'Your parcel tracking ID IN8934201 has been dispatched and will arrive tomorrow between 10 AM and 6 PM.',
    },
  },
  email: {
    label: 'Email samples',
    suspicious: {
      inputType: 'email',
      sender: 'support@paytm-security-alert.top',
      subject: 'Immediate Action Required: Verify your UPI PIN to claim Rs. 25,000 cashback',
      text: 'Dear Customer, You have won a Rs. 25,000 cashback reward. To claim immediately, reply with your UPI PIN and bank account number within 24 hours.',
    },
    safe: {
      inputType: 'email',
      sender: 'no-reply@accounts.google.com',
      subject: 'Security alert: New sign-in on Windows',
      text: 'We noticed a new sign-in to your Google Account on a Windows device. If this was you, you do not need to do anything.',
    },
  },
  image: {
    label: 'Image samples',
    suspicious: {
      inputType: 'image',
      fileName: 'kyc-urgent-scam-screenshot.png',
    },
    safe: {
      inputType: 'image',
      fileName: 'normal-receipt-photo.png',
    },
  },
};

const BRAND_OFFICIAL_DOMAINS: Record<string, string[]> = {
  sbi: ['sbi.co.in', 'onlinesbi.sbi', 'onlinesbi.com'],
  hdfc: ['hdfcbank.com'],
  icici: ['icicibank.com'],
  axis: ['axisbank.com'],
  paytm: ['paytm.com'],
  phonepe: ['phonepe.com'],
  gpay: ['pay.google.com', 'google.com'],
  amazon: ['amazon.in', 'amazon.com'],
  google: ['google.com', 'accounts.google.com'],
  uidai: ['uidai.gov.in'],
};

/**
 * Lazy-loads tesseract.js only when analyzing a real uploaded image in the browser.
 * Returns extracted text or '' if OCR is unavailable/unreadable.
 */
export async function extractTextFromImageDataUrl(imageDataUrl?: string): Promise<string> {
  if (!imageDataUrl || typeof window === 'undefined' || typeof Worker === 'undefined') {
    return '';
  }
  // Skip SVG demo placeholders
  if (imageDataUrl.startsWith('data:image/svg+xml')) {
    return '';
  }
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    const { data } = await worker.recognize(imageDataUrl);
    await worker.terminate();
    return (data?.text || '').trim();
  } catch {
    return '';
  }
}

export function runSimulatedAiAnalysis(
  input: AnalyzeContentInput & { extractedOcrText?: string }
): AnalysisResult {
  const ocrText = input.extractedOcrText?.trim() || '';
  const combined = [
    input.url || '',
    input.text || '',
    ocrText,
    input.sender || '',
    input.subject || '',
    input.fileName || '',
  ]
    .join(' ')
    .toLowerCase();

  const indicators: AnalysisIndicator[] = [];
  let score = 5;
  let threatType: ThreatType = 'None detected';

  // --- URL-SPECIFIC CHECKS ---
  if (input.url) {
    const rawUrl = input.url.trim();
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `http://${rawUrl}`;
    let hostname = '';
    try {
      hostname = new URL(normalizedUrl).hostname.toLowerCase();
    } catch {
      hostname = rawUrl.toLowerCase();
    }

    // IP address URL
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
      score += 40;
      indicators.push({
        id: 'ind-ip-url',
        label: 'Raw IP address instead of domain name',
        description: 'Legitimate banks and services use official domain names, not raw IP addresses.',
        severity: 'high',
      });
      threatType = 'Phishing';
    }

    // @ credential obfuscation in URL
    if (rawUrl.includes('@')) {
      score += 35;
      indicators.push({
        id: 'ind-at-url',
        label: 'Deceptive "@" symbol in web address',
        description: 'Everything before "@" in a URL can be used to disguise the real website destination.',
        severity: 'high',
      });
      threatType = 'Phishing';
    }

    // Lookalike brand domain check (even on HTTPS .com/.in/.co)
    for (const [brand, officialList] of Object.entries(BRAND_OFFICIAL_DOMAINS)) {
      if (hostname.includes(brand)) {
        const isOfficial = officialList.some(
          (off) => hostname === off || hostname.endsWith(`.${off}`)
        );
        if (!isOfficial) {
          score += 42;
          indicators.push({
            id: 'ind-lookalike-brand',
            label: `Possible ${brand.toUpperCase()} lookalike domain`,
            description: `The domain "${hostname}" mentions "${brand}" but is not an official ${brand.toUpperCase()} domain.`,
            severity: 'high',
          });
          threatType = 'Fake/impersonation';
          break;
        }
      }
    }

    // Excessive hyphens or subdomains
    if (hostname.split('-').length >= 3 || hostname.split('.').length >= 4) {
      score += 18;
      indicators.push({
        id: 'ind-complex-host',
        label: 'Unusually complex web address',
        description: 'Scam sites often string together multiple hyphens or subdomains to look official.',
        severity: 'medium',
      });
    }
  }

  // 1. Suspicious TLDs
  if (/\.(xyz|top|tk|ml|ga|cf|gq|click|loan|buzz|icu|vip|club)\b/.test(combined)) {
    score += 32;
    indicators.push({
      id: 'ind-tld',
      label: 'Suspicious domain ending',
      description: 'Uses a domain extension (.xyz, .top, .icu, etc.) frequently seen in temporary scam sites.',
      severity: 'high',
    });
    if (threatType === 'None detected') threatType = 'Phishing';
  }

  // 2. Unencrypted HTTP login/verify
  if (/http:\/\/[^\s]+(login|verify|secure|bank|kyc|account|update|signin)/.test(combined)) {
    score += 28;
    indicators.push({
      id: 'ind-http-login',
      label: 'Unencrypted login or verification link',
      description: 'Legitimate banks and services do not ask you to sign in over unencrypted "http://" links.',
      severity: 'high',
    });
    threatType = 'Phishing';
  }

  // 3. Shortened URLs
  if (/\b(bit\.ly|tinyurl\.com|t\.co|goo\.gl|rb\.gy|cutt\.ly|is\.gd|shorturl\.at)\b/.test(combined)) {
    score += 22;
    indicators.push({
      id: 'ind-short-url',
      label: 'Hidden destination link',
      description: 'A shortened URL hides the real website address before you click.',
      severity: 'medium',
    });
    if (threatType === 'None detected') threatType = 'Other suspicious';
  }

  // 4. Urgency, fear, disconnection & authority threats
  if (
    /\b(urgent|immediately|expires today|blocked|suspended|deactivated|within 24 hours|last warning|act now|2 hours|disconnected|electricity bill|power cut|customs|parcel seized|arrest|warrant|legal notice)\b/.test(
      combined
    )
  ) {
    score += 30;
    indicators.push({
      id: 'ind-urgency',
      label: 'High-pressure urgency or threat',
      description: 'Scammers create artificial deadlines or fear (account block, disconnection, legal action) so you act without verifying.',
      severity: 'medium',
    });
    if (threatType === 'None detected') threatType = 'Phishing';
  }

  // 4b. Unsolicited callback number trap
  if (/\b(call|helpline|contact|whatsapp)\b.*\b(?:\+91[-\s]?)?[6-9]\d{9}\b/.test(combined)) {
    score += 20;
    indicators.push({
      id: 'ind-callback-trap',
      label: 'Unsolicited callback phone number',
      description: 'Scam messages often urge you to call a personal mobile number instead of an official helpline.',
      severity: 'medium',
    });
    if (threatType === 'None detected') threatType = 'Fake/impersonation';
  }

  // 5. OTP / PIN / Password / KYC / PAN / Aadhaar requests
  if (/\b(otp|pin|cvv|password|kyc|pan card|aadhaar|reactivate|verify account|update pan|bank details)\b/.test(combined)) {
    score += 32;
    indicators.push({
      id: 'ind-creds',
      label: 'Requests sensitive credentials or KYC',
      description: 'Genuine banks and support teams never ask for your OTP, PIN, CVV, or password via message or link.',
      severity: 'high',
    });
    threatType = 'Financial scam';
  }

  // 6. Payment / UPI / QR bait
  if (/\b(send rs|pay rs|processing fee|registration fee|scan qr|upi pin|receive money|refund link)\b/.test(combined)) {
    score += 30;
    indicators.push({
      id: 'ind-payment-bait',
      label: 'Suspicious payment or fee request',
      description: 'You never need to pay a fee or enter your UPI PIN to receive money or a refund.',
      severity: 'high',
    });
    threatType = 'Financial scam';
  }

  // 7. Lottery / Cashback / Prize bait
  if (/\b(won|winner|lottery|prize|cashback|claim rs|congratulations|reward|lucky draw)\b/.test(combined)) {
    score += 28;
    indicators.push({
      id: 'ind-prize',
      label: 'Unexpected prize or cashback offer',
      description: 'Unsolicited prize or cashback messages are commonly used to trick users into paying fees or sharing bank details.',
      severity: 'high',
    });
    threatType = 'Lottery/prize scam';
  }

  // 8. Fake job / Investment
  if (/\b(part-time job|earn daily|guaranteed return|crypto group|task scam|like videos|work from home.*\d{3,}|double your money)\b/.test(combined)) {
    score += 34;
    indicators.push({
      id: 'ind-job',
      label: 'Unrealistic income or investment promise',
      description: 'Promises of guaranteed daily earnings or paid simple tasks are hallmarks of fake job and investment scams.',
      severity: 'high',
    });
    threatType = 'Fake job/investment';
  }

  // 9. Sextortion / Blackmail
  if (/\b(blackmail|private video|recorded you|leak your|pay.*video|intimate|screen recording)\b/.test(combined)) {
    score += 48;
    indicators.push({
      id: 'ind-extort',
      label: 'Extortion or blackmail language',
      description: 'Messages threatening to share private or manipulated media for money are a serious cybercrime.',
      severity: 'high',
    });
    threatType = 'Sextortion/blackmail';
  }

  // 10. Malware / APK / Remote access
  if (/(\.apk\b|install.*app|anydesk|teamviewer|quicksupport|rustdesk|download.*\.exe)/.test(combined)) {
    score += 40;
    indicators.push({
      id: 'ind-malware',
      label: 'Suspicious app or remote-access request',
      description: 'Installing unknown APK files or remote-control apps gives attackers full access to your device.',
      severity: 'high',
    });
    threatType = 'Malware link';
  }

  // 11. Mismatched sender / impersonation
  if (
    input.sender &&
    /(bank|paytm|upi|govt|police|customs|support|service|helpdesk).*\.(top|xyz|gmail\.com|yahoo\.com|outlook\.com|hotmail\.com)/.test(
      input.sender.toLowerCase()
    )
  ) {
    score += 26;
    indicators.push({
      id: 'ind-sender',
      label: 'Unverified or mismatched sender',
      description: 'The sender address uses a free or unofficial domain instead of an official organization domain.',
      severity: 'medium',
    });
    if (threatType === 'None detected') threatType = 'Fake/impersonation';
  }

  // 12. Image filename demo hints (only for SVG demo sample or explicit demo filenames)
  const isImageInput = input.inputType === 'image' || (input.inputType === 'sms' && !input.text?.trim() && Boolean(input.fileName));
  if (isImageInput && !ocrText && /(scam|fake|phish|kyc|urgent|suspicious|fraud)/.test((input.fileName || '').toLowerCase())) {
    score = Math.max(score, 74);
    indicators.push({
      id: 'ind-img-sample',
      label: 'Demo suspicious screenshot pattern',
      description: 'Detected urgent payment or verification prompts in the sample screenshot.',
      severity: 'high',
    });
    if (threatType === 'None detected') threatType = 'Fake/impersonation';
  }

  // --- NEEDS REVIEW CHECK (Unreadable image or insufficient content) ---
  const hasRealContent =
    Boolean(input.url?.trim()) ||
    Boolean(input.text?.trim() && input.text.trim().length >= 8) ||
    Boolean(ocrText.length >= 5) ||
    indicators.length > 0;

  if (!hasRealContent) {
    return {
      id: `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      inputType: input.inputType,
      threatType: 'Other suspicious',
      riskScore: 50,
      riskLevel: 'needs_review',
      confidence: 25,
      extractedText: ocrText || undefined,
      indicators: [
        {
          id: 'ind-unreadable',
          label: isImageInput
            ? 'Could not extract readable text from image'
            : 'Insufficient content to verify safely',
          description: isImageInput
            ? 'OCR could not read clear text from this screenshot. Please paste the message text directly or report it for manual review.'
            : 'The submitted text is too short to classify reliably.',
          severity: 'medium',
        },
      ],
      recommendation: 'needs_review',
      summary:
        'We could not analyze this content with enough confidence. Please paste any text/links directly or submit for manual review instead of assuming it is safe.',
      createdAt: new Date().toISOString(),
      rawInputPreview:
        input.fileName || input.url || input.text || 'Uploaded content',
      rawInputMeta: {
        sender: input.sender,
        subject: input.subject,
        channel: input.channel,
        fileName: input.fileName,
        imageDataUrl: input.imageDataUrl,
      },
    };
  }

  const finalScore = Math.min(100, score);
  const riskLevel: RiskLevel = mapRiskScoreToLevel(finalScore);
  const recommendation = riskLevel === 'low' ? 'safe' : 'suspicious';
  const confidence =
    indicators.length >= 2 ? 90 : indicators.length === 1 ? 78 : 74;

  if (riskLevel === 'low' && indicators.length === 0) {
    indicators.push({
      id: 'ind-clean',
      label: 'No known scam patterns matched',
      description: 'Our automated check did not find common phishing links, urgency traps, or credential requests.',
      severity: 'low',
    });
  }

  const summary =
    recommendation === 'safe'
      ? 'No significant threat was detected by our automated check. Still, always verify the sender before sharing personal details.'
      : `Potential ${threatType.toLowerCase()} detected (${finalScore}/100 risk score). Do not click links, reply, or send money.`;

  const previewText =
    input.url ||
    input.text ||
    ocrText ||
    (input.subject ? `${input.subject} — ${input.sender || ''}` : '') ||
    input.fileName ||
    'Submitted content';

  return {
    id: `chk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    inputType: input.inputType,
    threatType,
    riskScore: finalScore,
    riskLevel,
    confidence,
    extractedText: ocrText || undefined,
    indicators,
    recommendation,
    summary,
    createdAt: new Date().toISOString(),
    rawInputPreview: previewText.slice(0, 240),
    rawInputMeta: {
      sender: input.sender,
      subject: input.subject,
      channel: input.channel,
      fileName: input.fileName,
      imageDataUrl: input.imageDataUrl,
    },
  };
}

export async function runContentAnalysisWithOcr(
  input: AnalyzeContentInput
): Promise<AnalysisResult> {
  let extractedOcrText = '';
  if ((input.inputType === 'image' || input.inputType === 'sms') && input.imageDataUrl) {
    extractedOcrText = await extractTextFromImageDataUrl(input.imageDataUrl);
  }
  return runSimulatedAiAnalysis({ ...input, extractedOcrText });
}
