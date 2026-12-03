'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, CircleCheck, Loader2, RotateCw, ShieldAlert } from 'lucide-react'
import { getAnalysisJob } from '@/lib/api/analysis-jobs'
import { ApiError } from '@/lib/api/client'
import type {
  AnalysisJobDetailResponse,
  AnalysisResultEvent,
  AnalysisResultSummary,
} from '@/lib/api/types'
import { formatDateTime, formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export default function AnalysisResultPage() {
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

  useEffect(() => {
    if (job && job.status !== 'COMPLETED') {
      router.replace(`/analysis/${job.jobId}`)
    }
  }, [job, router])

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        분석 결과를 불러오는 중입니다.
      </div>
    )
  }

  if (missing) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="text-lg font-semibold">분석을 찾을 수 없습니다.</p>
        <Button className="mt-6" nativeButton={false} render={<Link href="/history" />}>
          분석 내역으로
        </Button>
      </div>
    )
  }

  if (error || !job) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center gap-3 py-16 text-center">
        <p className="text-sm font-medium">분석 결과를 불러오지 못했습니다.</p>
        <p className="text-sm text-muted-foreground">
          {error ?? '분석 결과를 불러오지 못했습니다.'}
        </p>
        <Button type="button" variant="outline" onClick={() => setRequestId((current) => current + 1)}>
          <RotateCw className="size-4" />
          다시 시도
        </Button>
      </div>
    )
  }

  if (job.status !== 'COMPLETED') {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        분석 상태 화면으로 이동합니다.
      </div>
    )
  }

  const result = job.result
  const summary = readSummary(result?.summary)
  const events = readEvents(result?.resultData)
  const violation = result?.violationDetected
  const finishedAt = job.finishedAt ? Date.parse(job.finishedAt) : Number.NaN

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label="뒤로"
          onClick={() => router.push(`/analysis/${job.jobId}`)}
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h2 className="text-xl font-semibold tracking-tight">분석 결과</h2>
          <p className="text-sm text-muted-foreground">{job.originalFilename}</p>
        </div>
      </div>

      {!result ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-lg font-semibold">분석 결과가 아직 없습니다.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              작업 상태는 완료이지만 저장된 결과 데이터가 없습니다.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div
            className={cn(
              'flex flex-col items-start gap-4 rounded-xl border p-6 sm:flex-row sm:items-center sm:justify-between',
              violation === true && 'border-red-200 bg-red-50',
              violation === false && 'border-emerald-200 bg-emerald-50',
              violation == null && 'border-border bg-muted/30',
            )}
          >
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  'flex size-14 shrink-0 items-center justify-center rounded-full',
                  violation === true && 'bg-red-100 text-red-600',
                  violation === false && 'bg-emerald-100 text-emerald-600',
                  violation == null && 'bg-muted text-muted-foreground',
                )}
              >
                {violation === true ? (
                  <ShieldAlert className="size-7" />
                ) : (
                  <CircleCheck className="size-7" />
                )}
              </div>
              <div>
                <p
                  className={cn(
                    'text-xl font-bold',
                    violation === true && 'text-red-700',
                    violation === false && 'text-emerald-700',
                  )}
                >
                  {violation === true
                    ? '신호 위반 검출됨'
                    : violation === false
                      ? '위반 사항 없음'
                      : '위반 여부를 확인할 수 없습니다'}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  분석 유효성 · {formatValidity(result.isValid)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-base">분석 이벤트</CardTitle>
              </CardHeader>
              <CardContent>
                {events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    이벤트 정보가 없습니다.
                  </p>
                ) : (
                  <ol className="relative space-y-4 border-l border-border pl-6">
                    {events.map((event, index) => (
                      <li key={`${event.eventType ?? 'event'}-${event.frame ?? index}-${index}`} className="relative">
                        <span className="absolute -left-[27px] top-1 size-3 rounded-full bg-primary ring-4 ring-background" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium">
                            {event.eventType ?? '이벤트'}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">
                            {event.frame == null ? 'frame 없음' : `frame ${event.frame}`}
                            {event.trackId == null ? '' : ` · track ${event.trackId}`}
                          </p>
                          {event.evidenceS3Key && (
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              {event.evidenceS3Key}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">판독 상세</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <DetailRow label="분석 유효성" value={formatValidity(result.isValid)} />
                <DetailRow
                  label="위반 여부"
                  value={
                    violation === true ? '검출' : violation === false ? '없음' : '—'
                  }
                />
                <DetailRow
                  label="영상 길이"
                  value={
                    job.durationSeconds == null
                      ? '—'
                      : formatDuration(job.durationSeconds)
                  }
                />
                {summary && (
                  <>
                    <DetailRow label="프레임" value={formatCount(summary.frames)} />
                    <DetailRow label="트랙" value={formatCount(summary.trackCount)} />
                    <DetailRow label="정지선 통과" value={formatCount(summary.crossedCount)} />
                    <DetailRow label="위반 수" value={formatCount(summary.violationCount)} />
                    <DetailRow
                      label="FPS"
                      value={summary.fps == null ? '—' : String(summary.fps)}
                    />
                    <DetailRow
                      label="처리 시간"
                      value={
                        summary.processingMs == null ? '—' : `${summary.processingMs} ms`
                      }
                    />
                  </>
                )}
                {result.resultS3Key && (
                  <DetailRow label="결과 영상 키" value={result.resultS3Key} mono />
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center">
        <span>
          {job.finishedAt
            ? `분석 완료 ${Number.isNaN(finishedAt) ? job.finishedAt : formatDateTime(finishedAt)}`
            : '완료 시각 없음'}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/history" />}>
            분석 내역
          </Button>
          <Button size="sm" nativeButton={false} render={<Link href="/upload" />}>
            새 영상 분석
          </Button>
        </div>
      </div>
    </div>
  )
}

function DetailRow({
  label,
  value,
  mono,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={cn('max-w-[60%] truncate text-sm font-medium', mono && 'font-mono')}>
        {value}
      </span>
    </div>
  )
}

function readSummary(value: unknown): AnalysisResultSummary | null {
  const record = asRecord(value)
  if (!record) return null
  const summary: AnalysisResultSummary = {
    frames: readNumber(record.frames),
    trackCount: readNumber(record.track_count),
    crossedCount: readNumber(record.crossed_count),
    violationCount: readNumber(record.violation_count),
    fps: readNumber(record.fps),
    processingMs: readNumber(record.processing_ms),
  }
  const hasValue = Object.values(summary).some((item) => item != null)
  return hasValue ? summary : null
}

function readEvents(resultData: unknown): AnalysisResultEvent[] {
  const record = asRecord(resultData)
  if (!record || !Array.isArray(record.events)) return []
  return record.events.flatMap((item) => {
    const event = asRecord(item)
    if (!event) return []
    return [
      {
        eventType: readString(event.event_type),
        frame: readNumber(event.frame),
        trackId: readNumber(event.track_id),
        evidenceS3Key: readString(event.evidence_s3_key),
      },
    ]
  })
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function formatValidity(isValid: boolean | null): string {
  if (isValid === true) return '유효'
  if (isValid === false) return '유효하지 않음'
  return '확인 불가'
}

function formatCount(value: number | null): string {
  return value == null ? '—' : String(value)
}

function toDetailErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.message) return error.message
  if (error instanceof Error && error.message) return error.message
  return '분석 결과를 불러오지 못했습니다.'
}
