export interface IncidentTypeOption {
  id: string;
  label: string;
  description: string;
  isFinancial?: boolean;
  isSensitive?: boolean;
  supportiveGuidance?: string;
  subcategories: string[];
}

export const INCIDENT_TYPES: IncidentTypeOption[] = [
  {
    id: 'financial_fraud',
    label: 'Online financial fraud (UPI/card/banking)',
    description: 'Unauthorized UPI transfers, credit/debit card fraud, or net-banking scams.',
    isFinancial: true,
    subcategories: ['UPI / QR Code Scam', 'Credit / Debit Card Fraud', 'Net Banking Unauthorized Transfer', 'KYC / Account Suspension Scam', 'Loan App Fraud'],
  },
  {
    id: 'phishing',
    label: 'Phishing or fake links',
    description: 'Deceptive emails, SMS, or websites pretending to be trusted services.',
    subcategories: ['Fake Bank Website', 'Fake Delivery / Courier Link', 'Fake Government Portal', 'Credential Harvesting Email'],
  },
  {
    id: 'social_hacking',
    label: 'Social media hacking',
    description: 'Unauthorized access or takeover of Instagram, Facebook, WhatsApp, or X accounts.',
    subcategories: ['WhatsApp Account Takeover', 'Instagram / Facebook Hack', 'Impersonation / Cloned Account', 'Email Account Hack'],
  },
  {
    id: 'identity_theft',
    label: 'Identity theft',
    description: 'Misuse of Aadhaar, PAN, passport, or personal identity documents.',
    subcategories: ['SIM Swap Fraud', 'Document Misuse', 'Fake Loan Using My Identity', 'Other Identity Misuse'],
  },
  {
    id: 'online_harassment',
    label: 'Online harassment',
    description: 'Cyberbullying, stalking, threats, or non-consensual sharing of personal details.',
    isSensitive: true,
    supportiveGuidance: 'Take screenshots of messages and block the sender. You can report safely here without confronting them.',
    subcategories: ['Cyberbullying / Stalking', 'Abusive Messages / Threats', 'Doxxing / Privacy Exposure'],
  },
  {
    id: 'sextortion',
    label: 'Sextortion or blackmail',
    description: 'Threats to share private or manipulated photos/videos unless money is paid.',
    isSensitive: true,
    supportiveGuidance: 'Do not pay. Preserve evidence. You are not alone — our team handles these reports with strict privacy.',
    subcategories: ['Video Call Blackmail', 'Manipulated Image Extortion', 'Private Content Threat'],
  },
  {
    id: 'ransomware_malware',
    label: 'Ransomware or malware',
    description: 'Harmful apps, APK files, or software locking your device or stealing data.',
    subcategories: ['Malicious APK / App Install', 'Ransomware Device Lock', 'Remote Access App Scam (AnyDesk/TeamViewer)'],
  },
  {
    id: 'fake_job_investment',
    label: 'Fake job or investment scam',
    description: 'Task scams, fake part-time jobs, crypto or stock trading group scams.',
    isFinancial: true,
    subcategories: ['Prepaid Task / Review Scam', 'Fake Crypto / Trading Group', 'Fake Recruitment / Offer Letter Fee'],
  },
  {
    id: 'shopping_fraud',
    label: 'Online shopping fraud',
    description: 'Fake e-commerce sites, undelivered paid orders, or counterfeit goods.',
    isFinancial: true,
    subcategories: ['Fake Shopping Website', 'Classifieds / Marketplace Scam', 'Refund Scam'],
  },
  {
    id: 'data_breach',
    label: 'Data breach or privacy violation',
    description: 'Unauthorized exposure or leak of your personal or sensitive records.',
    subcategories: ['Personal Data Leak', 'Unauthorized Camera / Mic Access', 'Corporate / App Data Exposure'],
  },
  {
    id: 'fake_impersonation',
    label: 'Fake / impersonation profiles',
    description: 'Someone pretending to be you, a friend, a boss, or a government official.',
    subcategories: ['Friend / Relative Emergency Scam', 'CEO / Boss Gift Card Scam', 'Police / Customs Impersonation'],
  },
  {
    id: 'other',
    label: 'Other',
    description: 'Any other cyber incident not listed above.',
    subcategories: ['Other Cyber Incident'],
  },
];

