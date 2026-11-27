// ============================================================
// API Adapter – Wraps mock API with typed interface
// ============================================================

import type {
  GeneratePlanRequest,
  GeneratePlanResponse,
  GetPlanResponse,
  SetSessionCompletionRequest,
  SetSessionCompletionResponse,
} from '../types';
import * as mockApi from './mockApi';

export interface ApiAdapter {
  generatePlan(request: GeneratePlanRequest): Promise<GeneratePlanResponse>;
  getPlan(planId: string): Promise<GetPlanResponse>;
  setSessionCompletion(request: SetSessionCompletionRequest): Promise<SetSessionCompletionResponse>;
}

/** Default adapter using mock API */
export const apiAdapter: ApiAdapter = {
  generatePlan: (request) => mockApi.generatePlan(request),
  getPlan: (planId) => mockApi.getPlan(planId),
  setSessionCompletion: (request) => mockApi.setSessionCompletion(request),
};

export { AbortError, ApiError, ConflictError } from './mockApi';
