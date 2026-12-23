/**
 * MOCK DATA: replace with real API integration.
 * Demo credentials and seeded citizen/officer cases live strictly in this mock layer.
 */
import type { ContentCheck, Notification, User } from '@/shared/types/models';
import type {
  AuditLogEntry,
  ExportPackage,
  ExtendedCase,
  Report,
} from '@/shared/types/officer';

const MOCK_DB_KEY = 'hacksprint-mock-db-v2';

export interface MockAccountRecord {
  user: User;
  passwordForMockOnly: string;
}

export interface MockDatabase {
  accounts: MockAccountRecord[];
  cases: ExtendedCase[];
  notifications: Notification[];
  officerNotifications: Notification[];
  checks: ContentCheck[];
  reports: Report[];
  exports: ExportPackage[];
  auditLogs: AuditLogEntry[];
}

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();

export const SEED_CITIZEN_USER: User = {
  id: 'usr-citizen-001',
  username: 'ananya.sharma',
  fullName: 'Ananya Sharma',
  email: 'demo@hacksprint.test',
  mobile: '+919876543210',
  role: 'citizen',
  dob: '1995-08-14',
  state: 'Karnataka',
  city: 'Bengaluru',
  address: '42, Indiranagar 2nd Stage, Bengaluru',
  emergencyContact: {
    name: 'Rohan Sharma',
    relation: 'Brother',
    phone: '+919811223344',
  },
  emailVerified: true,
  mobileVerified: true,
  twoFactorEnabled: false,
  memberSince: '2025-11-10T09:00:00.000Z',
};

export const SEED_OFFICER_USER: User = {
  id: 'usr-officer-001',
  username: 'officer.verma',
  fullName: 'Inspector Vikram Verma',
  email: 'officer@hacksprint.test',
  mobile: '+919800001111',
  role: 'officer',
  badgeId: 'CYB-4082',
  rank: 'Inspector',
  station: 'Bengaluru Cyber Crime PS',
  department: 'Financial & Phishing Unit',
  emailVerified: true,
  mobileVerified: true,
  twoFactorEnabled: true,
  memberSince: '2024-06-01T09:00:00.000Z',
};

export const SEED_OFFICER_2: User = {
  id: 'usr-officer-002',
  username: 'officer.nair',
  fullName: 'SI Meera Nair',
  email: 'officer2@hacksprint.test',
  mobile: '+919800002222',
  role: 'officer',
  badgeId: 'CYB-4119',
  rank: 'Sub-Inspector',
  station: 'Bengaluru Cyber Crime PS',
  department: 'Social & Identity Unit',
  emailVerified: true,
  mobileVerified: true,
  twoFactorEnabled: true,
  memberSince: '2024-08-15T09:00:00.000Z',
};

function makeSeedCase(partial: Partial<ExtendedCase> & { caseId: string; title: string; category: string }): ExtendedCase {
  const submittedAt = partial.submittedAt || daysAgo(3);
  return {
    status: 'case_created',
    submittedAt,
    updatedAt: partial.updatedAt || submittedAt,
    assignedOfficer: 'Pending',
    aiRiskScore: 55,
    aiRiskLevel: 'medium',
    integrityStatus: 'intact',
    evidence: [],
    timeline: [
      {
        id: `tl-${partial.caseId}-1`,
        caseId: partial.caseId,
        type: 'system',
        title: 'Complaint submitted',
        description: `Complaint ${partial.caseId} was received and logged.`,
        timestamp: submittedAt,
      },
    ],
    complaint: {
      idempotencyKey: `seed-${partial.caseId}`,
      reporterName: SEED_CITIZEN_USER.fullName,
      reporterMobile: SEED_CITIZEN_USER.mobile,
      reporterEmail: SEED_CITIZEN_USER.email,
      reportingFor: 'myself',
      allowOfficerContact: true,
      preferredContactMethod: 'phone',
      incidentType: 'phishing',
      title: partial.title,
      description: 'Reported cyber incident.',
      isOngoing: false,
      incidentDate: submittedAt.slice(0, 10),
      incidentTime: '12:00',
      incidentTimeUnknown: false,
      discoveryDate: submittedAt.slice(0, 10),
      country: 'India',
      state: 'Karnataka',
      city: 'Bengaluru',
      victimName: SEED_CITIZEN_USER.fullName,
      victimAgeRange: '25-34',
      victimContact: SEED_CITIZEN_USER.mobile,
      victimIsMinor: false,
      suspectUnknown: false,
      suspect: {
        names: [],
        phones: [],
        emails: [],
        socialHandles: [],
        urls: [],
        bankOrUpiIds: [],
      },
      evidence: [],
    },
    ...partial,
  };
}

function createSeedCases(): ExtendedCase[] {
  return [
    makeSeedCase({
      caseId: 'HS-2026-004821',
      title: 'Fake Bank KYC SMS Link & Unauthorized UPI Transfer',
      category: 'Online financial fraud (UPI/card/banking)',
      subcategory: 'KYC / Account Suspension Scam',
      status: 'info_required',
      submittedAt: daysAgo(4),
      updatedAt: hoursAgo(3),
      assignedOfficer: 'Inspector Vikram Verma',
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiRiskScore: 88,
      aiRiskLevel: 'high',
      complaint: {
        idempotencyKey: 'seed-1',
        reporterName: SEED_CITIZEN_USER.fullName,
        reporterMobile: SEED_CITIZEN_USER.mobile,
        reporterEmail: SEED_CITIZEN_USER.email,
        reportingFor: 'myself',
        allowOfficerContact: true,
        preferredContactMethod: 'phone',
        incidentType: 'financial_fraud',
        incidentSubcategory: 'KYC / Account Suspension Scam',
        title: 'Fake Bank KYC SMS Link & Unauthorized UPI Transfer',
        description:
          'Received an SMS from +919988776655 claiming my bank KYC expired and asking to open http://secure-bank-verify.xyz/login. After entering details, Rs. 18,500 was debited to kycverify@okaxis.',
        financialLossAmount: 18500,
        financialLossCurrency: 'INR',
        platformOrApp: 'SMS / UPI',
        transactionId: 'UPI618923401122',
        isOngoing: false,
        incidentDate: daysAgo(5).slice(0, 10),
        incidentTime: '14:20',
        incidentTimeUnknown: false,
        discoveryDate: daysAgo(5).slice(0, 10),
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        victimName: SEED_CITIZEN_USER.fullName,
        victimAgeRange: '25-34',
        victimContact: SEED_CITIZEN_USER.mobile,
        victimIsMinor: false,
        suspectUnknown: false,
        suspect: {
          names: ['Unknown KYC Caller'],
          phones: ['+919988776655'],
          emails: [],
          socialHandles: [],
          urls: ['http://secure-bank-verify.xyz/login'],
          bankOrUpiIds: ['kycverify@okaxis'],
        },
        evidence: [],
      },
      evidence: [
        {
          id: 'ev-seed-1',
          fileName: 'kyc-sms-chat-log.txt',
          mimeType: 'text/plain',
          sizeBytes: 512,
          sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          evidenceType: 'Chat log',
          caption: 'SMS text and UPI debit confirmation',
          uploadedAt: daysAgo(4),
          uploadedBy: 'citizen',
          uploaderName: SEED_CITIZEN_USER.fullName,
          status: 'ready',
          integrityStatus: 'verified',
          textContent:
            'Sender: +919988776655\nMessage: URGENT! Your bank KYC expires today. Verify at http://secure-bank-verify.xyz/login within 2 hours or account will be blocked. Support: support@paytm-security-alert.top\nDebited INR 18,500 to kycverify@okaxis (Ref: UPI618923401122).',
        },
      ],
      timeline: [
        {
          id: 'tl-1-1',
          caseId: 'HS-2026-004821',
          type: 'system',
          title: 'Complaint submitted',
          description: 'Your complaint HS-2026-004821 was received and logged.',
          timestamp: daysAgo(4),
        },
        {
          id: 'tl-1-2',
          caseId: 'HS-2026-004821',
          type: 'status_change',
          title: 'Under Review',
          description: 'Initial intake review completed and forwarded for investigation.',
          timestamp: daysAgo(3),
        },
        {
          id: 'tl-1-3',
          caseId: 'HS-2026-004821',
          type: 'info_requested',
          title: 'Additional Information Required',
          description: 'Please upload the full bank statement PDF showing the transaction reference number or confirm if you called helpline 1930.',
          timestamp: hoursAgo(3),
          requiresAction: true,
          actionResolved: false,
        },
      ],
    }),
    makeSeedCase({
      caseId: 'HS-2026-004833',
      title: 'Repeated KYC Phishing & Tampered Receipt Demo Case',
      category: 'Online financial fraud (UPI/card/banking)',
      subcategory: 'UPI / QR Code Scam',
      status: 'under_review',
      submittedAt: daysAgo(1),
      updatedAt: hoursAgo(6),
      assignedOfficer: 'Inspector Vikram Verma',
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiRiskScore: 84,
      aiRiskLevel: 'high',
      integrityStatus: 'mismatch',
      complaint: {
        idempotencyKey: 'seed-833',
        reporterName: SEED_CITIZEN_USER.fullName,
        reporterMobile: SEED_CITIZEN_USER.mobile,
        reporterEmail: SEED_CITIZEN_USER.email,
        reportingFor: 'myself',
        allowOfficerContact: true,
        preferredContactMethod: 'phone',
        incidentType: 'financial_fraud',
        incidentSubcategory: 'UPI / QR Code Scam',
        title: 'Repeated KYC Phishing & Tampered Receipt Demo Case',
        description:
          'Caller +919988776655 asked for Rs. 42,000 transfer to kycverify@okaxis via http://secure-bank-verify.xyz/login.',
        financialLossAmount: 42000,
        financialLossCurrency: 'INR',
        platformOrApp: 'UPI',
        transactionId: 'UPI774411223344',
        isOngoing: true,
        incidentDate: daysAgo(2).slice(0, 10),
        incidentTime: '11:10',
        incidentTimeUnknown: false,
        discoveryDate: daysAgo(1).slice(0, 10),
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        victimName: SEED_CITIZEN_USER.fullName,
        victimAgeRange: '25-34',
        victimContact: SEED_CITIZEN_USER.mobile,
        victimIsMinor: false,
        suspectUnknown: false,
        suspect: {
          names: [],
          phones: ['+919988776655'],
          emails: [],
          socialHandles: [],
          urls: ['http://secure-bank-verify.xyz/login'],
          bankOrUpiIds: ['kycverify@okaxis'],
        },
        evidence: [],
      },
      evidence: [
        {
          id: 'ev-tamper-demo',
          fileName: 'payment-receipt-modified.txt',
          mimeType: 'text/plain',
          sizeBytes: 256,
          sha256: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          evidenceType: 'Transaction proof',
          caption: 'Demo tampered file (hash mismatch when verified)',
          uploadedAt: daysAgo(1),
          uploadedBy: 'citizen',
          uploaderName: SEED_CITIZEN_USER.fullName,
          status: 'ready',
          integrityStatus: 'mismatch',
          tamperedForDemo: true,
          textContent: 'UPI transfer Rs. 42,000 to kycverify@okaxis from +919988776655.',
        },
      ],
    }),
    makeSeedCase({
      caseId: 'HS-2026-004790',
      title: 'Instagram Account Impersonation Requesting Money',
      category: 'Fake / impersonation profiles',
      subcategory: 'Friend / Relative Emergency Scam',
      status: 'in_progress',
      submittedAt: daysAgo(7),
      updatedAt: daysAgo(1),
      assignedOfficer: 'Inspector Vikram Verma',
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiRiskScore: 72,
      aiRiskLevel: 'high',
      complaint: {
        idempotencyKey: 'seed-2',
        reporterName: SEED_CITIZEN_USER.fullName,
        reporterMobile: SEED_CITIZEN_USER.mobile,
        reporterEmail: SEED_CITIZEN_USER.email,
        reportingFor: 'myself',
        allowOfficerContact: true,
        preferredContactMethod: 'email',
        incidentType: 'fake_impersonation',
        incidentSubcategory: 'Friend / Relative Emergency Scam',
        title: 'Instagram Account Impersonation Requesting Money',
        description:
          'Cloned Instagram @ananya_sharma_official99 messaged friends requesting Rs. 5,000 to kycverify@okaxis.',
        platformOrApp: 'Instagram',
        isOngoing: true,
        incidentDate: daysAgo(8).slice(0, 10),
        incidentTimeUnknown: true,
        discoveryDate: daysAgo(7).slice(0, 10),
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        victimName: SEED_CITIZEN_USER.fullName,
        victimAgeRange: '25-34',
        victimContact: SEED_CITIZEN_USER.email,
        victimIsMinor: false,
        suspectUnknown: false,
        suspect: {
          names: [],
          phones: [],
          emails: [],
          socialHandles: ['@ananya_sharma_official99'],
          urls: [],
          bankOrUpiIds: ['kycverify@okaxis'],
        },
        evidence: [],
      },
      evidence: [
        {
          id: 'ev-seed-2',
          fileName: 'cloned-profile-chat.txt',
          mimeType: 'text/plain',
          sizeBytes: 340,
          sha256: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
          evidenceType: 'Chat log',
          caption: 'Chat log of impersonator requesting Rs. 5,000',
          uploadedAt: daysAgo(7),
          uploadedBy: 'citizen',
          uploaderName: SEED_CITIZEN_USER.fullName,
          status: 'ready',
          integrityStatus: 'verified',
          textContent: '@ananya_sharma_official99: Hey urgent hospital bill, send 5000 to kycverify@okaxis or call +919988776655.',
        },
      ],
    }),
    makeSeedCase({
      caseId: 'HS-2026-004612',
      title: 'Phishing Email Offering Fake Cashback Reward',
      category: 'Phishing or fake links',
      subcategory: 'Credential Harvesting Email',
      status: 'under_review',
      submittedAt: daysAgo(10),
      updatedAt: daysAgo(9),
      assignedOfficer: 'Pending',
      aiRiskScore: 68,
      aiRiskLevel: 'high',
      complaint: {
        idempotencyKey: 'seed-3',
        reporterName: SEED_CITIZEN_USER.fullName,
        reporterMobile: SEED_CITIZEN_USER.mobile,
        reporterEmail: SEED_CITIZEN_USER.email,
        reportingFor: 'myself',
        allowOfficerContact: true,
        preferredContactMethod: 'email',
        incidentType: 'phishing',
        incidentSubcategory: 'Credential Harvesting Email',
        title: 'Phishing Email Offering Fake Cashback Reward',
        description:
          'Received email from support@paytm-security-alert.top asking to verify UPI PIN at http://secure-bank-verify.xyz/login.',
        platformOrApp: 'Email',
        isOngoing: false,
        incidentDate: daysAgo(11).slice(0, 10),
        incidentTimeUnknown: true,
        discoveryDate: daysAgo(10).slice(0, 10),
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        victimName: SEED_CITIZEN_USER.fullName,
        victimAgeRange: '25-34',
        victimContact: SEED_CITIZEN_USER.email,
        victimIsMinor: false,
        suspectUnknown: false,
        suspect: {
          names: [],
          phones: [],
          emails: ['support@paytm-security-alert.top'],
          socialHandles: [],
          urls: ['http://secure-bank-verify.xyz/login'],
          bankOrUpiIds: [],
        },
        evidence: [],
      },
    }),
    makeSeedCase({
      caseId: 'HS-2026-004405',
      title: 'Undelivered Order from Fake Electronics Store',
      category: 'Online shopping fraud',
      subcategory: 'Fake Shopping Website',
      status: 'resolved',
      submittedAt: daysAgo(25),
      updatedAt: daysAgo(5),
      assignedOfficer: 'Inspector Vikram Verma',
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiRiskScore: 42,
      aiRiskLevel: 'medium',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004198',
      title: 'Suspicious Part-Time Task Scam on WhatsApp',
      category: 'Fake job or investment scam',
      subcategory: 'Prepaid Task / Review Scam',
      status: 'case_created',
      submittedAt: daysAgo(2),
      updatedAt: daysAgo(2),
      assignedOfficer: 'Pending',
      aiRiskScore: 76,
      aiRiskLevel: 'high',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004850',
      title: 'WhatsApp Crypto Investment Group Fraud',
      category: 'Fake job or investment scam',
      subcategory: 'Fake Crypto / Trading Group',
      status: 'submitted',
      submittedAt: hoursAgo(8),
      updatedAt: hoursAgo(8),
      assignedOfficer: 'Pending',
      aiRiskScore: 81,
      aiRiskLevel: 'high',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004845',
      title: 'Minor Cyberbullying & Photo Manipulation Threat',
      category: 'Sextortion or blackmail',
      subcategory: 'Manipulated Image Extortion',
      status: 'case_created',
      submittedAt: daysAgo(1),
      updatedAt: daysAgo(1),
      assignedOfficer: 'Pending',
      aiRiskScore: 94,
      aiRiskLevel: 'high',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004710',
      title: 'Malicious APK Screen-Sharing Remote Access Scam',
      category: 'Ransomware or malware',
      subcategory: 'Remote Access App Scam (AnyDesk/TeamViewer)',
      status: 'in_progress',
      submittedAt: daysAgo(9),
      updatedAt: daysAgo(8),
      assignedOfficer: 'Inspector Vikram Verma',
      assignedOfficerId: SEED_OFFICER_USER.id,
      aiRiskScore: 79,
      aiRiskLevel: 'high',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004680',
      title: 'SIM Swap Unauthorized NetBanking Access',
      category: 'Identity theft',
      subcategory: 'SIM Swap Fraud',
      status: 'under_review',
      submittedAt: daysAgo(12),
      updatedAt: daysAgo(11),
      assignedOfficer: 'SI Meera Nair',
      assignedOfficerId: SEED_OFFICER_2.id,
      aiRiskScore: 85,
      aiRiskLevel: 'high',
    }),
    makeSeedCase({
      caseId: 'HS-2026-004520',
      title: 'Stolen Social Media Handle Extortion',
      category: 'Social media hacking',
      subcategory: 'Instagram / Facebook Hack',
      status: 'in_progress',
      submittedAt: daysAgo(15),
      updatedAt: daysAgo(3),
      assignedOfficer: 'SI Meera Nair',
      assignedOfficerId: SEED_OFFICER_2.id,
      aiRiskScore: 62,
      aiRiskLevel: 'medium',
    }),
    makeSeedCase({
      caseId: 'HS-2026-003901',
      title: 'Accidental Duplicate Report — Courier SMS',
      category: 'Phishing or fake links',
      subcategory: 'Fake Delivery / Courier Link',
      status: 'withdrawn',
      submittedAt: daysAgo(35),
      updatedAt: daysAgo(34),
      assignedOfficer: 'Pending',
      aiRiskScore: 25,
      aiRiskLevel: 'low',
    }),
  ];
}

function createSeedNotifications(): Notification[] {
  return [
    {
      id: 'notif-1',
      type: 'action_required',
      title: 'Action required on HS-2026-004821',
      message: 'Please provide your bank statement or confirm helpline 1930 reference to continue the review.',
      createdAt: hoursAgo(3),
      read: false,
      relatedCaseId: 'HS-2026-004821',
    },
    {
      id: 'notif-2',
      type: 'case_update',
      title: 'Case HS-2026-004790 is In Progress',
      message: 'Your Instagram impersonation report has moved to Investigation In Progress.',
      createdAt: daysAgo(1),
      read: false,
      relatedCaseId: 'HS-2026-004790',
    },
    {
      id: 'notif-3',
      type: 'safety_alert',
      title: 'Cyber Safety Tip: Verify KYC requests directly',
      message: 'Banks never ask for OTPs or KYC updates via shortened SMS links.',
      createdAt: daysAgo(3),
      read: true,
    },
  ];
}

function createSeedOfficerNotifications(): Notification[] {
  return [
    {
      id: 'onotif-1',
      type: 'integrity_alert',
      title: 'Integrity mismatch on HS-2026-004833',
      message: 'File payment-receipt-modified.txt has a SHA-256 mismatch. Review immediately.',
      createdAt: hoursAgo(2),
      read: false,
      relatedCaseId: 'HS-2026-004833',
    },
    {
      id: 'onotif-2',
      type: 'new_assignment',
      title: 'New high-risk case unassigned: HS-2026-004845',
      message: 'Sextortion / blackmail report submitted and awaiting assignment.',
      createdAt: hoursAgo(5),
      read: false,
      relatedCaseId: 'HS-2026-004845',
    },
    {
      id: 'onotif-3',
      type: 'ai_completed',
      title: 'Cross-case correlation lead found',
      message: 'UPI kycverify@okaxis appears across HS-2026-004821, HS-2026-004833, and HS-2026-004790.',
      createdAt: daysAgo(1),
      read: true,
      relatedCaseId: 'HS-2026-004821',
    },
  ];
}

export function createInitialMockDb(): MockDatabase {
  return {
    accounts: [
      { user: SEED_CITIZEN_USER, passwordForMockOnly: 'Demo@1234' },
      { user: SEED_OFFICER_USER, passwordForMockOnly: 'Officer@1234' },
      { user: SEED_OFFICER_2, passwordForMockOnly: 'Officer@1234' },
    ],
    cases: createSeedCases(),
    notifications: createSeedNotifications(),
    officerNotifications: createSeedOfficerNotifications(),
    checks: [],
    reports: [],
    exports: [],
    auditLogs: [
      {
        id: 'aud-seed-1',
        caseId: 'HS-2026-004821',
        action: 'ASSIGNED',
        actorId: SEED_OFFICER_USER.id,
        actorName: SEED_OFFICER_USER.fullName,
        timestamp: daysAgo(3),
        summary: 'Assigned HS-2026-004821 to Inspector Vikram Verma',
      },
      {
        id: 'aud-seed-2',
        caseId: 'HS-2026-004821',
        action: 'STATUS_CHANGED',
        actorId: SEED_OFFICER_USER.id,
        actorName: SEED_OFFICER_USER.fullName,
        timestamp: hoursAgo(3),
        summary: 'Requested additional bank statement information from citizen',
      },
    ],
  };
}

export function loadMockDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(MOCK_DB_KEY);
    if (raw) {
      return JSON.parse(raw) as MockDatabase;
    }
  } catch {
    // ignore
  }
  const initial = createInitialMockDb();
  saveMockDb(initial);
  return initial;
}

export function saveMockDb(db: MockDatabase): void {
  try {
    localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore quota errors
  }
}

export function resetMockDb(): MockDatabase {
  const fresh = createInitialMockDb();
  saveMockDb(fresh);
  return fresh;
}
