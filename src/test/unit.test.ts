import { describe, expect, it } from 'vitest';
import { loginSchema, passwordComplexitySchema } from '@/features/auth/schemas';
import { step1Schema, step2Schema, step3Schema } from '@/features/report/schemas';
import {
  mapRiskScoreToLevel,
  runSimulatedAiAnalysis,
} from '@/services/mock/contentAnalysisMock';
import { CASE_STATUS_META, TRACKER_STAGES } from '@/shared/constants/caseStatus';
import { generateCaseId, validateEvidenceFile } from '@/shared/utils/validators';

describe('Unit Tests: Case ID, Validators, Status Meta, Schemas, and Simulated AI', () => {
  it('generates unique Case IDs in HS-YYYY-XXXXXX format', () => {
    const existing = new Set<string>();
    const id1 = generateCaseId(existing);
    existing.add(id1);
    const id2 = generateCaseId(existing);
    expect(id1).toMatch(/^HS-\d{4}-\d{6}$/);
    expect(id2).toMatch(/^HS-\d{4}-\d{6}$/);
    expect(id1).not.toBe(id2);
  });

  it('validates evidence file size and type', () => {
    const validFile = new File(['hello'], 'screenshot.png', { type: 'image/png' });
    expect(validateEvidenceFile(validFile, 0, 0).valid).toBe(true);

    const badExt = new File(['exe'], 'virus.exe', { type: 'application/x-msdownload' });
    const badRes = validateEvidenceFile(badExt, 0, 0);
    expect(badRes.valid).toBe(false);
    expect(badRes.error).toContain('not a supported file type');

    const bigFile = new File([new Uint8Array(26 * 1024 * 1024)], 'invoice.pdf', {
      type: 'application/pdf',
    });
    const bigRes = validateEvidenceFile(bigFile, 0, 0);
    expect(bigRes.valid).toBe(false);
    expect(bigRes.error).toContain('maximum per file is 25MB');
  });

  it('has complete centralized status metadata for all tracker stages', () => {
    TRACKER_STAGES.forEach((stage, idx) => {
      const meta = CASE_STATUS_META[stage.status];
      expect(meta).toBeDefined();
      expect(meta.trackerStageIndex).toBe(idx);
      expect(meta.explanation.length).toBeGreaterThan(10);
    });
  });

  it('maps riskScore to low/medium/high accurately', () => {
    expect(mapRiskScoreToLevel(0)).toBe('low');
    expect(mapRiskScoreToLevel(33)).toBe('low');
    expect(mapRiskScoreToLevel(34)).toBe('medium');
    expect(mapRiskScoreToLevel(66)).toBe('medium');
    expect(mapRiskScoreToLevel(67)).toBe('high');
    expect(mapRiskScoreToLevel(100)).toBe('high');
  });

  it('detects suspicious KYC SMS deterministically', () => {
    const res = runSimulatedAiAnalysis({
      inputType: 'sms',
      channel: 'sms',
      text: 'URGENT: Your bank KYC expires today! Click http://bit.ly/kyc-now and enter OTP.',
    });
    expect(res.recommendation).toBe('suspicious');
    expect(res.riskLevel).toBe('high');
    expect(res.indicators.length).toBeGreaterThan(0);
  });

  it('marks benign URL as safe/low', () => {
    const res = runSimulatedAiAnalysis({
      inputType: 'url',
      url: 'https://www.onlinesbi.sbi/personal/index.html',
    });
    expect(res.recommendation).toBe('safe');
    expect(res.riskLevel).toBe('low');
    expect(res.confidence).toBeGreaterThanOrEqual(70);
  });

  it('detects lookalike HTTPS brand URLs and raw IP URLs as suspicious', () => {
    const lookalike = runSimulatedAiAnalysis({
      inputType: 'url',
      url: 'https://paytm-support-desk.com/login',
    });
    expect(lookalike.recommendation).toBe('suspicious');
    expect(lookalike.riskLevel).not.toBe('low');

    const ipUrl = runSimulatedAiAnalysis({
      inputType: 'url',
      url: 'http://192.168.1.50/bank',
    });
    expect(ipUrl.recommendation).toBe('suspicious');
    expect(ipUrl.riskLevel).not.toBe('low');
  });

  it('detects electricity disconnection scam SMS and returns Needs Review for unreadable images', () => {
    const sms = runSimulatedAiAnalysis({
      inputType: 'sms',
      channel: 'sms',
      text: 'Your electricity bill is unpaid. Power will be disconnected tonight. Call 9876543210 immediately.',
    });
    expect(sms.recommendation).toBe('suspicious');

    const unreadableImg = runSimulatedAiAnalysis({
      inputType: 'image',
      fileName: 'Screenshot_2026.png',
      extractedOcrText: '',
    });
    expect(unreadableImg.riskLevel).toBe('needs_review');
    expect(unreadableImg.recommendation).toBe('needs_review');

    const ocrScamImg = runSimulatedAiAnalysis({
      inputType: 'image',
      fileName: 'Screenshot_2026.png',
      extractedOcrText: 'URGENT: Share your OTP to receive Rs 5000 cashback',
    });
    expect(ocrScamImg.recommendation).toBe('suspicious');
    expect(ocrScamImg.riskLevel).toBe('high');
  });

  it('validates auth and report Zod schemas', () => {
    expect(loginSchema.safeParse({ identifier: '', password: '' }).success).toBe(false);
    expect(passwordComplexitySchema.safeParse('Weak1').success).toBe(false);
    expect(passwordComplexitySchema.safeParse('Strong@123').success).toBe(true);

    expect(
      step1Schema.safeParse({
        reporterName: 'Ananya',
        reporterMobile: '+919876543210',
        reporterEmail: 'ananya@example.com',
        reportingFor: 'someone_else',
        victimRelationship: '',
        allowOfficerContact: true,
        preferredContactMethod: 'phone',
      }).success
    ).toBe(false);

    expect(
      step2Schema.safeParse({
        incidentType: 'phishing',
        title: 'Short',
        description: 'Too short',
      }).success
    ).toBe(false);

    expect(
      step3Schema.safeParse({
        incidentDate: '2025-01-10',
        incidentTimeUnknown: true,
        discoveryDate: '2025-01-05',
        country: 'India',
        state: 'Karnataka',
        city: 'Bengaluru',
        victimName: 'Ananya',
        victimAgeRange: '25-34',
        victimContact: '+919876543210',
        victimIsMinor: false,
      }).success
    ).toBe(false);
  });
});

