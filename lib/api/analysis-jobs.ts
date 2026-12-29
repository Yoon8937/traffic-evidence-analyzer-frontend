import { apiFetch } from './client'
import type {
  AnalysisJobDetailResponse,
  AnalysisJobPageResponse,
  AnalysisJobStatusFilter,
  AnalysisJobSummaryResponse,
} from './types'

const STATUS_FILTERS: readonly AnalysisJobStatusFilter[] = [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'IN_PROGRESS',
]

export interface ListAnalysisJobsParams {
  page?: number
  size?: number
  status?: AnalysisJobStatusFilter
  filename?: string
}

export function getAnalysisJobSummary(
  signal?: AbortSignal,
): Promise<AnalysisJobSummaryResponse> {
  return apiFetch<AnalysisJobSummaryResponse>('/api/analysis-jobs/summary', {
    method: 'GET',
    auth: true,
    signal,
  })
}

export function listAnalysisJobs(
  params: ListAnalysisJobsParams = {},
  signal?: AbortSignal,
): Promise<AnalysisJobPageResponse> {
  const query = buildListQuery(params)
  const path = query
    ? `/api/analysis-jobs?${query}`
    : '/api/analysis-jobs'
  return apiFetch<AnalysisJobPageResponse>(path, {
    method: 'GET',
    auth: true,
    cache: 'no-store',
    signal,
  })
}

export function getAnalysisJob(
  jobId: string,
  signal?: AbortSignal,
): Promise<AnalysisJobDetailResponse> {
  return apiFetch<AnalysisJobDetailResponse>(
    `/api/analysis-jobs/${encodeURIComponent(jobId)}`,
    {
      method: 'GET',
      auth: true,
      signal,
    },
  )
}

function buildListQuery(params: ListAnalysisJobsParams): string {
  const query = new URLSearchParams()
  if (params.page != null && Number.isFinite(params.page)) {
    query.set('page', String(Math.max(0, Math.trunc(params.page))))
  }
  if (params.size != null && Number.isFinite(params.size)) {
    query.set('size', String(Math.max(1, Math.trunc(params.size))))
  }
  if (params.status && STATUS_FILTERS.includes(params.status)) {
    query.set('status', params.status)
  }
  const filename = params.filename?.trim()
  if (filename) {
    query.set('filename', filename)
  }
  return query.toString()
}
