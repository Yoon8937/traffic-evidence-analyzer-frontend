export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
}

export interface SignupRequest {
  username: string
  email: string
  password: string
}

export interface SignupResponse {
  id: number
  username: string
  email: string
}

export interface FieldErrorDetail {
  field: string
  message: string
}

export interface ErrorResponse {
  code: string
  message: string
  errors: FieldErrorDetail[] | null
}

export interface VideoUploadResponse {
  videoId: string
  originalFilename: string
  fileSize: number
  contentType: string
  durationSeconds: number | null
  width: number | null
  height: number | null
  frameRate: number | null
  createdAt: string
}

export type AnalysisJobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'

/** List filter. IN_PROGRESS is PENDING + PROCESSING on the server. */
export type AnalysisJobStatusFilter = AnalysisJobStatus | 'IN_PROGRESS'

export interface AnalysisJobSummaryResponse {
  totalCount: number
  completedCount: number
  inProgressCount: number
  pendingCount: number
  processingCount: number
  failedCount: number
}

export interface AnalysisJobListItem {
  jobId: string
  videoId: string
  originalFilename: string
  uploadedAt: string
  durationSeconds: number | null
  status: AnalysisJobStatus
  errorCode: string | null
  errorMessage: string | null
  isValid: boolean | null
  violationDetected: boolean | null
}

export interface AnalysisJobPageResponse {
  content: AnalysisJobListItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  first: boolean
  last: boolean
}

export interface AnalysisJobResultPayload {
  isValid: boolean | null
  violationDetected: boolean | null
  resultS3Key: string | null
  summary: unknown
  resultData: unknown
}

/** Fields stored in analysis_results.summary. Absent keys stay null. */
export interface AnalysisResultSummary {
  frames: number | null
  trackCount: number | null
  crossedCount: number | null
  violationCount: number | null
  fps: number | null
  processingMs: number | null
}

/** Fields stored on each result_data.events item. */
export interface AnalysisResultEvent {
  eventType: string | null
  frame: number | null
  trackId: number | null
  evidenceS3Key: string | null
}

export interface AnalysisJobDetailResponse {
  jobId: string
  videoId: string
  originalFilename: string
  uploadedAt: string
  durationSeconds: number | null
  status: AnalysisJobStatus
  acceptedAt: string | null
  startedAt: string | null
  finishedAt: string | null
  errorCode: string | null
  errorMessage: string | null
  result: AnalysisJobResultPayload | null
}
