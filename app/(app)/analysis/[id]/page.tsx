'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Check,
  FileVideo,
  Loader2,
  RotateCw,
  TriangleAlert,
} from 'lucide-react'
import { getAnalysisJob } from '@/lib/api/analysis-jobs'
import { ApiError } from '@/lib/api/client'
import type { AnalysisJobDetailResponse } from '@/lib/api/types'
import { formatDateTime, formatDuration } from '@/lib/format'
import type { Analysis } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { ViolationBadge } from '@/components/violation-badge'

export default function AnalysisStatusPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const jobId = params.id
  const [job, setJob] = useState<AnalysisJobDetailResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    setLoading(true)
    setError(null)
    setMissing(false)
    setJob(null)

    getAnalysisJob(jobId, controller.signal)
      .then((detail) => {
        if (!active) return
        setJob(detail)
      })
      .catch((cause) => {
        if (!active || controller.signal.aborted) return
        setJob(null)
        if (cause instanceof ApiError && cause.status === 404) {
          setMissing(true)
          return
        }
        setError(toDetailErrorMessage(cause))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [jobId, requestId])

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        분석 상태를 불러오는 중입니다.
      </div>
    )
  }

  if (missing) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="text-lg font-semibold">분석을 찾을 수 없습니다.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          삭제되었거나 잘못된 접근입니다.
        </p>
        <Button className="mt-6" nativeButton={false} render={<Link href="/history" />}>
          분석 내역으로
        </Button>
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm font-medium">분석 상태를 불러오지 못했습니다.</p>
        <p className="text-sm text-muted-foreground">
          {error ?? '분석 상태를 불러오지 못했습니다.'}
        </p>
        <Button type="button" variant="outline" onClick={() => setRequestId((current) => current + 1)}>
          <RotateCw className="size-4" />
          다시 시도
        </Button>
      </div>
    )
  }

  const uploadedAt = Date.parse(job.uploadedAt)
  const inProgress = job.status === 'PENDING' || job.status === 'PROCESSING'

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            aria-label="뒤로"
            onClick={() => router.push('/history')}
          >
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">분석 상태</h2>
            <p className="text-sm text-muted-foreground">
              업로드된 영상의 처리 현황
            </p>
          </div>
        </div>
        <StatusBadge status={job.status} />
      </div>

      <Card>
        <CardContent className="flex items-center gap-4 py-5">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileVideo className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{job.originalFilename}</p>
            <p className="truncate text-sm text-muted-foreground">{job.videoId}</p>
          </div>
          <div className="hidden text-right text-sm text-muted-foreground sm:block">
            <p>
              {job.durationSeconds == null
                ? '—'
                : formatDuration(job.durationSeconds)}
            </p>
          </div>
        </CardContent>
      </Card>

      {inProgress && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Loader2 className="size-4 animate-spin text-primary" />
              {job.status === 'PENDING' ? '분석 대기 중' : '영상 분석 진행 중'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {job.status === 'PENDING'
                ? '분석 작업이 대기 상태입니다. 진행률은 서버에서 제공하지 않습니다.'
                : '분석 작업이 처리 중입니다. 진행률은 서버에서 제공하지 않습니다.'}
            </p>
          </CardContent>
        </Card>
      )}

      {job.status === 'COMPLETED' && (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <Check className="size-7" />
            </div>
            <div>
              <p className="text-lg font-semibold">분석이 완료되었습니다</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {job.result
                  ? '저장된 분석 결과를 확인하세요.'
                  : '분석 결과 데이터는 아직 없습니다.'}
              </p>
            </div>
            <ViolationBadge analysis={toBadgeAnalysis(job)} />
            <Button
              size="lg"
              className="mt-2"
              nativeButton={false}
              render={<Link href={`/analysis/${job.jobId}/result`} />}
            >
              결과 상세 보기
            </Button>
          </CardContent>
        </Card>
      )}

      {job.status === 'FAILED' && (
        <Card className="border-red-200 bg-red-50/40">
          <CardContent className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600">
              <TriangleAlert className="size-7" />
            </div>
            <div>
              <p className="text-lg font-semibold">분석에 실패했습니다</p>
              {job.errorCode && (
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {job.errorCode}
                </p>
              )}
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {job.errorMessage || '실패 사유가 제공되지 않았습니다.'}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-center text-xs text-muted-foreground">
        업로드 시각 ·{' '}
        {Number.isNaN(uploadedAt) ? job.uploadedAt : formatDateTime(uploadedAt)}
      </p>
    </div>
  )
}

function toBadgeAnalysis(job: AnalysisJobDetailResponse): Analysis {
  const createdAt = Date.parse(job.uploadedAt)
  return {
    id: job.jobId,
    userId: '',
    fileName: job.originalFilename,
    fileSizeBytes: 0,
    durationSec: job.durationSeconds ?? 0,
    location: '',
    cameraId: '',
    createdAt: Number.isNaN(createdAt) ? 0 : createdAt,
    updatedAt: Number.isNaN(createdAt) ? 0 : createdAt,
    status: job.status,
    progress: 0,
    result:
      job.status === 'COMPLETED' && job.result?.violationDetected != null
        ? {
            violation: job.result.violationDetected,
            violationType: null,
            confidence: 0,
            vehicleType: '',
            plateNumber: '',
            speedKmh: 0,
            signalAtEntry: 'GREEN',
            entryTime: '',
            timeline: [],
          }
        : null,
  }
}

function toDetailErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.message) return error.message
  if (error instanceof Error && error.message) return error.message
  return '분석 상태를 불러오지 못했습니다.'
}
