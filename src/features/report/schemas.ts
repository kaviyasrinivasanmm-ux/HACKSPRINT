import { z } from 'zod';
import { INCIDENT_TYPES } from '@/shared/constants/incidentTypes';

export const step1Schema = z
  .object({
    reporterName: z.string().trim().min(2, 'Please enter your full name'),
    reporterMobile: z
      .string()
      .trim()
      .regex(/^\+?[0-9]{10,14}$/, 'Enter a valid 10–14 digit mobile number'),
    reporterEmail: z.string().trim().email('Enter a valid email address'),
    reportingFor: z.enum(['myself', 'someone_else']),
    victimRelationship: z.string().optional(),
    allowOfficerContact: z.boolean(),
    preferredContactMethod: z.enum(['phone', 'email', 'sms']),
  })
  .superRefine((data, ctx) => {
    if (data.reportingFor === 'someone_else' && !data.victimRelationship?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['victimRelationship'],
        message: 'Please specify your relationship to the victim',
      });
    }
  });

export const step2Schema = z
  .object({
    incidentType: z.string().min(1, 'Please select an incident type'),
    incidentSubcategory: z.string().optional(),
    incidentOtherText: z.string().optional(),
    title: z
      .string()
      .trim()
      .min(10, 'Short title must be at least 10 characters')
      .max(100, 'Short title must be at most 100 characters'),
    description: z
      .string()
      .trim()
      .min(50, 'Detailed description must be at least 50 characters')
      .max(3000, 'Detailed description must be at most 3000 characters'),
    financialLossAmount: z.number().nonnegative().optional(),
    financialLossCurrency: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.incidentType === 'other' && !data.incidentOtherText?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['incidentOtherText'],
        message: 'Please describe the incident type',
      });
    }
    const typeMeta = INCIDENT_TYPES.find((t) => t.id === data.incidentType);
    if (typeMeta?.isFinancial && (data.financialLossAmount === undefined || Number.isNaN(data.financialLossAmount))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['financialLossAmount'],
        message: 'Please enter the financial loss amount (enter 0 if no money was lost)',
      });
    }
  });

export const step3Schema = z
  .object({
    incidentDate: z.string().min(1, 'Please select the incident date'),
    incidentTime: z.string().optional(),
    incidentTimeUnknown: z.boolean(),
    discoveryDate: z.string().min(1, 'Please select when you discovered the incident'),
    country: z.string().trim().min(2, 'Please enter country'),
    state: z.string().trim().min(2, 'Please enter state'),
    city: z.string().trim().min(2, 'Please enter city'),
    victimName: z.string().trim().min(2, 'Please enter victim name'),
    victimAgeRange: z.string().min(1, 'Please select an age range'),
    victimContact: z.string().trim().min(5, 'Please enter victim contact details'),
    victimIsMinor: z.boolean(),
    guardianContact: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const today = new Date().toISOString().slice(0, 10);
    if (data.incidentDate && data.incidentDate > today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['incidentDate'],
        message: 'Incident date cannot be in the future',
      });
    }
    if (data.incidentDate && data.discoveryDate && data.discoveryDate < data.incidentDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discoveryDate'],
        message: 'Discovery date cannot be earlier than the incident date',
      });
    }
    if (data.victimIsMinor && !data.guardianContact?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['guardianContact'],
        message: 'Guardian contact is required when the victim is a minor',
      });
    }
  });

