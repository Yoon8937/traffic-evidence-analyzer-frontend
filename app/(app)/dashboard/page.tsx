'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRight,
  CircleCheck,
  Loader2,
  MinusCircle,
  RotateCw,
  Upload,
  Video,
  XCircle,
} from 'lucide-react'
import {
  getAnalysisJobSummary,
  listAnalysisJobs,
} from '@/lib/api/analysis-jobs'
import type {
  AnalysisJobListItem,
  AnalysisJobSummaryResponse,
} from '@/lib/api/types'
import { ApiError } from '@/lib/api/client'
import { getJwtUser, useAuthSession } from '@/lib/auth/session'
import { formatRelative } from '@/lib/format'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { StatusBadge } from '@/components/status-badge'
import { cn } from '@/lib/utils'

export default function DashboardPage() {
  const auth = useAuthSession()
  const tokenUser = getJwtUser(auth.session?.accessToken)
  const [summary, setSummary] = useState<AnalysisJobSummaryResponse | null>(null)
  const [recent, setRecent] = useState<AnalysisJobListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    setLoading(true)
    setError(null)

    Promise.all([
      getAnalysisJobSummary(controller.signal),
      listAnalysisJobs({ page: 0, size: 5 }, controller.signal),
    ])
      .then(([summaryResult, page]) => {
        if (!active) return
        setSummary(summaryResult)
        setRecent(page.content)
      })
      .catch((cause) => {
        if (!active || controller.signal.aborted) return
        setSummary(null)
        setRecent([])
        setError(toDashboardErrorMessage(cause))
      })
      .finally(() => {
        if (!active) return
        setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [requestId])

  const displayName = tokenUser?.username || '사용자'

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">대시보드</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {displayName}님, 신호위반 분석 현황을 확인하세요.
          </p>
        </div>
        <Button size="lg" nativeButton={false} render={<Link href="/upload" />}>
          <Upload className="size-4" />새 영상 분석
        </Button>
      </div>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => setRequestId((current) => current + 1)}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="전체 분석"
              value={summary?.totalCount}
              loading={loading}
              icon={<Video className="size-5" />}
              tone="neutral"
            />
            <StatCard
              label="분석 완료"
              value={summary?.completedCount}
              loading={loading}
              icon={<CircleCheck className="size-5" />}
              tone="success"
            />
            <StatCard
              label="처리 중"
              value={summary?.inProgressCount}
              loading={loading}
              icon={
                <Loader2
                  className={cn(
                    'size-5',
                    (summary?.inProgressCount ?? 0) > 0 && 'animate-spin',
                  )}
                />
              }
              tone="info"
            />
            <StatCard
              label="실패"
              value={summary?.failedCount}
              loading={loading}
              icon={<XCircle className="size-5" />}
              tone="danger"
            />
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>최근 분석</CardTitle>
                <CardDescription>가장 최근에 업로드한 영상입니다.</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                nativeButton={false}
                render={<Link href="/history" />}
              >
                전체 보기
                <ArrowRight className="size-4" />
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  최근 분석을 불러오는 중입니다.
                </div>
              ) : recent.length === 0 ? (
                <EmptyState />
              ) : (
                <ul className="divide-y divide-border">
                  {recent.map((item) => (
                    <RecentRow key={item.jobId} item={item} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

function StatCard({
  label,
  value,
  loading,
  icon,
  tone,
}: {
  label: string
  value: number | undefined
  loading: boolean
  icon: React.ReactNode
  tone: 'neutral' | 'danger' | 'success' | 'info'
}) {
  const tones: Record<typeof tone, string> = {
    neutral: 'bg-muted text-foreground',
    danger: 'bg-red-50 text-red-600',
    success: 'bg-emerald-50 text-emerald-600',
    info: 'bg-blue-50 text-blue-600',
  }
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-3 py-5">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {loading || value == null ? '—' : value}
          </p>
        </div>
        <div
          className={cn(
            'flex size-11 items-center justify-center rounded-xl',
            tones[tone],
          )}
        >
          {icon}
        </div>
      </CardContent>
    </Card>
  )
}

function RecentRow({ item }: { item: AnalysisJobListItem }) {
  const uploadedAt = Date.parse(item.uploadedAt)
  return (
    <li>
      <div className="flex items-center gap-4 py-3 -mx-2 rounded-lg px-2">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Video className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.originalFilename}</p>
          <p className="truncate text-xs text-muted-foreground">
            {Number.isNaN(uploadedAt) ? item.uploadedAt : formatRelative(uploadedAt)}
          </p>
        </div>
        <div className="hidden sm:block">
          <ViolationFlag item={item} />
        </div>
        <StatusBadge status={item.status} />
      </div>
    </li>
  )
}

function ViolationFlag({ item }: { item: AnalysisJobListItem }) {
  if (item.status !== 'COMPLETED' || item.violationDetected == null) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
        <MinusCircle className="size-3.5" />
        판독 전
      </span>
    )
  }

  if (item.violationDetected) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 ring-1 ring-red-200">
        <AlertTriangle className="size-3.5" />
        위반 검출
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
      <CircleCheck className="size-3.5" />
      위반 없음
    </span>
  )
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Video className="size-6" />
      </div>
      <div>
        <p className="text-sm font-medium">아직 분석한 영상이 없습니다.</p>
        <p className="text-sm text-muted-foreground">
          첫 번째 교통 영상을 업로드해 분석을 시작하세요.
        </p>
      </div>
      <Button nativeButton={false} render={<Link href="/upload" />}>
        <Upload className="size-4" />
        영상 업로드
      </Button>
    </div>
  )
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-3 py-16 text-center">
        <p className="text-sm font-medium">대시보드를 불러오지 못했습니다.</p>
        <p className="max-w-md text-sm text-muted-foreground">{message}</p>
        <Button type="button" variant="outline" onClick={onRetry}>
          <RotateCw className="size-4" />
          다시 시도
        </Button>
      </CardContent>
    </Card>
  )
}

function toDashboardErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.message) return error.message
  if (error instanceof Error && error.message) return error.message
  return '분석 현황을 불러오지 못했습니다.'
}
