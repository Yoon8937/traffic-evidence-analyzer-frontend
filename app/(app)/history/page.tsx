'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, RotateCw, Search, Upload, Video } from 'lucide-react'
import { listAnalysisJobs } from '@/lib/api/analysis-jobs'
import { ApiError } from '@/lib/api/client'
import type {
  AnalysisJobListItem,
  AnalysisJobPageResponse,
  AnalysisJobStatusFilter,
} from '@/lib/api/types'
import { formatDateTime, formatDuration } from '@/lib/format'
import type { Analysis, AnalysisStatus } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StatusBadge } from '@/components/status-badge'
import { ViolationBadge } from '@/components/violation-badge'

type Filter = 'ALL' | AnalysisStatus

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'PROCESSING', label: '분석 중' },
  { value: 'COMPLETED', label: '완료' },
  { value: 'FAILED', label: '실패' },
]

const PAGE_SIZE = 20
const POLL_INTERVAL_MS = 4000

export default function HistoryPage() {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [query, setQuery] = useState('')
  const [filename, setFilename] = useState('')
  const [page, setPage] = useState(0)
  const [result, setResult] = useState<AnalysisJobPageResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = query.trim()
      setFilename((current) => {
        if (current === next) return current
        setPage(0)
        return next
      })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    let inFlight = false
    let sawActiveJobs = false
    let timer: number | undefined

    function clearTimer() {
      if (timer == null) return
      window.clearTimeout(timer)
      timer = undefined
    }

    function schedule() {
      clearTimer()
      timer = window.setTimeout(() => {
        timer = undefined
        void load({ silent: true })
      }, POLL_INTERVAL_MS)
    }

    async function load(options: { silent: boolean }) {
      if (!active || inFlight) return
      inFlight = true
      if (!options.silent) {
        setLoading(true)
        setError(null)
      }

      try {
        const pageResult = await listAnalysisJobs(
          {
            page,
            size: PAGE_SIZE,
            status: toStatusParam(filter),
            filename,
          },
          controller.signal,
        )
        if (!active) return
        setResult(pageResult)
        sawActiveJobs = hasActiveAnalysisJob(pageResult.content)
        if (sawActiveJobs) schedule()
        else clearTimer()
      } catch (cause) {
        if (!active || controller.signal.aborted) return
        if (options.silent) {
          if (sawActiveJobs) schedule()
          return
        }
        setResult(null)
        setError(toHistoryErrorMessage(cause))
        clearTimer()
      } finally {
        inFlight = false
        if (active && !options.silent) setLoading(false)
      }
    }

    void load({ silent: false })

    return () => {
      active = false
      clearTimer()
      controller.abort()
    }
  }, [filter, filename, page, requestId])

  const rows = result?.content ?? []
  const totalPages = result?.totalPages ?? 0
  const currentPage = result?.page ?? page

  function changeFilter(next: Filter) {
    setFilter(next)
    setPage(0)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">분석 내역</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            업로드한 모든 영상의 분석 이력을 확인합니다.
          </p>
        </div>
        <Button nativeButton={false} render={<Link href="/upload" />}>
          <Upload className="size-4" />새 영상 분석
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={filter} onValueChange={(value) => changeFilter(value as Filter)}>
          <TabsList>
            {FILTERS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="파일명 검색"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              분석 내역을 불러오는 중입니다.
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p className="text-sm font-medium">분석 내역을 불러오지 못했습니다.</p>
              <p className="max-w-md px-6 text-sm text-muted-foreground">{error}</p>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRequestId((current) => current + 1)}
              >
                <RotateCw className="size-4" />
                다시 시도
              </Button>
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Video className="size-6" />
              </div>
              <p className="text-sm text-muted-foreground">
                조건에 맞는 분석 내역이 없습니다.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>파일명</TableHead>
                  <TableHead className="hidden md:table-cell">재생 시간</TableHead>
                  <TableHead>상태</TableHead>
                  <TableHead>결과</TableHead>
                  <TableHead className="hidden sm:table-cell">업로드 시각</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item) => {
                  const uploadedAt = Date.parse(item.uploadedAt)
                  const href = `/analysis/${item.jobId}`
                  return (
                    <TableRow
                      key={item.jobId}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell>
                        <Link
                          href={href}
                          aria-label={`${item.originalFilename} 분석 상세`}
                          className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <span className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <Video className="size-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block max-w-[180px] truncate text-sm font-medium">
                                {item.originalFilename}
                              </span>
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                        {item.durationSeconds == null
                          ? '—'
                          : formatDuration(item.durationSeconds)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={item.status} />
                      </TableCell>
                      <TableCell>
                        <ViolationBadge analysis={toBadgeAnalysis(item)} />
                      </TableCell>
                      <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                        {Number.isNaN(uploadedAt)
                          ? item.uploadedAt
                          : formatDateTime(uploadedAt)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {!loading && !error && result && result.totalElements > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            총 {result.totalElements}건 · {currentPage + 1} / {Math.max(totalPages, 1)}페이지
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.first || loading}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              이전
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={result.last || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              다음
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function hasActiveAnalysisJob(items: AnalysisJobListItem[]): boolean {
  return items.some(
    (item) => item.status === 'PENDING' || item.status === 'PROCESSING',
  )
}

function toStatusParam(filter: Filter): AnalysisJobStatusFilter | undefined {
  if (filter === 'ALL') return undefined
  if (filter === 'PROCESSING') return 'IN_PROGRESS'
  return filter
}

function toBadgeAnalysis(item: AnalysisJobListItem): Analysis {
  const createdAt = Date.parse(item.uploadedAt)
  return {
    id: item.jobId,
    userId: '',
    fileName: item.originalFilename,
    fileSizeBytes: 0,
    durationSec: item.durationSeconds ?? 0,
    location: '',
    cameraId: '',
    createdAt: Number.isNaN(createdAt) ? 0 : createdAt,
    updatedAt: Number.isNaN(createdAt) ? 0 : createdAt,
    status: item.status,
    progress: 0,
    result:
      item.status === 'COMPLETED' && item.violationDetected != null
        ? {
            violation: item.violationDetected,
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

function toHistoryErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.message) return error.message
  if (error instanceof Error && error.message) return error.message
  return '분석 내역을 불러오지 못했습니다.'
}
