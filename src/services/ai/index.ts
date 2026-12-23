import { APP_CONFIG } from '@/shared/constants/config';
import type {
  AiInsight,
  AiTimelineEvent,
  Entity,
  EntityRelation,
  ExtendedCase,
} from '@/shared/types/officer';
import {
  DEMO_MODEL_VERSION,
  mockCorrelateEntities,
  mockExtractEntities,
  mockGenerateInsights,
  mockGenerateTimeline,
} from '../mock/ai/deterministicAiMock';
import { aiRequest, checkAiHealth } from './aiClient';

export const aiHealthService = {
  check: checkAiHealth,
};

export const entityService = {
  async extract(
    targetCase: ExtendedCase,
    signal?: AbortSignal
  ): Promise<{ entities: Entity[]; modelVersion: string; usedMock: boolean }> {
    if (!APP_CONFIG.useAiMock) {
      try {
        const res = await aiRequest<{ entities: Entity[]; model_version: string }>(
          '/v1/entities/extract',
          {
            body: {
              case_id: targetCase.caseId,
              description: targetCase.complaint.description,
              suspect: targetCase.complaint.suspect,
              evidence_texts: targetCase.evidence
                .filter((e) => e.textContent)
                .map((e) => ({ id: e.id, file_name: e.fileName, text: e.textContent })),
            },
            signal,
          }
        );
        return {
          entities: res.entities,
          modelVersion: res.model_version,
          usedMock: false,
        };
      } catch (err) {
        if (!APP_CONFIG.aiFallbackToMock) throw err;
      }
    }

    await new Promise((r) => window.setTimeout(r, 350));
    return {
      entities: mockExtractEntities(targetCase),
      modelVersion: DEMO_MODEL_VERSION,
      usedMock: true,
    };
  },
};

export const correlationService = {
  async correlate(
    targetCase: ExtendedCase,
    entities: Entity[],
    accessibleCases: ExtendedCase[],
    signal?: AbortSignal
  ): Promise<{ relations: EntityRelation[]; modelVersion: string; usedMock: boolean }> {
    if (!APP_CONFIG.useAiMock) {
      try {
        const res = await aiRequest<{ relations: EntityRelation[]; model_version: string }>(
          '/v1/correlate',
          {
            body: {
              case_id: targetCase.caseId,
              entities,
              other_cases: accessibleCases
                .filter((c) => c.caseId !== targetCase.caseId)
                .map((c) => ({ case_id: c.caseId, entities: c.entities || [] })),
            },
            signal,
          }
        );
        return {
          relations: res.relations,
          modelVersion: res.model_version,
          usedMock: false,
        };
      } catch (err) {
        if (!APP_CONFIG.aiFallbackToMock) throw err;
      }
    }

    await new Promise((r) => window.setTimeout(r, 300));
    return {
      relations: mockCorrelateEntities(targetCase, entities, accessibleCases),
      modelVersion: DEMO_MODEL_VERSION,
      usedMock: true,
    };
  },
};

export const timelineService = {
  async generate(
    targetCase: ExtendedCase,
    signal?: AbortSignal
  ): Promise<{ events: AiTimelineEvent[]; modelVersion: string; usedMock: boolean }> {
    if (!APP_CONFIG.useAiMock) {
      try {
        const res = await aiRequest<{ events: AiTimelineEvent[]; model_version: string }>(
          '/v1/timeline/generate',
          {
            body: {
              case_id: targetCase.caseId,
              submitted_at: targetCase.submittedAt,
              incident_date: targetCase.complaint.incidentDate,
              incident_time: targetCase.complaint.incidentTime,
              discovery_date: targetCase.complaint.discoveryDate,
              description: targetCase.complaint.description,
              transaction_id: targetCase.complaint.transactionId,
            },
            signal,
          }
        );
        return { events: res.events, modelVersion: res.model_version, usedMock: false };
      } catch (err) {
        if (!APP_CONFIG.aiFallbackToMock) throw err;
      }
    }

    await new Promise((r) => window.setTimeout(r, 300));
    return {
      events: mockGenerateTimeline(targetCase),
      modelVersion: DEMO_MODEL_VERSION,
      usedMock: true,
    };
  },
};

export const insightService = {
  async generate(
    targetCase: ExtendedCase,
    entities: Entity[],
    relations: EntityRelation[],
    signal?: AbortSignal
  ): Promise<{ insights: AiInsight[]; modelVersion: string; usedMock: boolean }> {
    if (!APP_CONFIG.useAiMock) {
      try {
        const res = await aiRequest<{ insights: AiInsight[]; model_version: string }>(
          '/v1/insights/generate',
          {
            body: {
              case_id: targetCase.caseId,
              entities,
              relations,
              description: targetCase.complaint.description,
            },
            signal,
          }
        );
        return { insights: res.insights, modelVersion: res.model_version, usedMock: false };
      } catch (err) {
        if (!APP_CONFIG.aiFallbackToMock) throw err;
      }
    }

    await new Promise((r) => window.setTimeout(r, 300));
    return {
      insights: mockGenerateInsights(targetCase, entities, relations),
      modelVersion: DEMO_MODEL_VERSION,
      usedMock: true,
    };
  },
};
