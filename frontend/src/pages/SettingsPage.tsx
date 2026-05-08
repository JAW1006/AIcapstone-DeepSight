/**
 * 설정 페이지
 *
 * 세 섹션:
 * 1. 시스템 정보  — 백엔드 상태·임계값·보관기간 등 읽기 전용
 * 2. 디바이스 관리 — 연결된 엣지 디바이스 목록과 마지막 상태
 * 3. 화면 설정    — 다크/라이트 모드 토글
 */

import { useQuery } from '@tanstack/react-query'
import { Moon, Sun, Server, Cpu, HardDrive, Wifi, WifiOff } from 'lucide-react'
import clsx from 'clsx'
import { fetchEdgeDevices, fetchStats } from '@/api/inspectionApi'
import { useTheme } from '@/hooks/useTheme'

// ── 시스템 정보 (현재는 정적 + 백엔드 ping) ─────────────────────────────────

const SYSTEM_INFO = [
  { key: 'retentionDays',      label: '검사 이력 보관기간',  value: '60일 (자동 삭제)' },
  { key: 'cleanupSchedule',    label: '자동 정리 스케줄',    value: '매일 03:00 (서버 시각)' },
  { key: 'pollingInterval',    label: '대시보드 폴링 간격',  value: '5초' },
  { key: 'maxDeskewAngle',     label: '정렬 한도 각도',      value: '45° (초과 시 FAIL)' },
  { key: 'modelArch',          label: 'YOLO 모델',           value: 'YOLOv8n / best.pt' },
] as const

// ── 메인 컴포넌트 ─────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme()

  /* 백엔드 상태 — stats 호출이 200이면 live */
  const statsQ = useQuery({
    queryKey: ['inspections', 'stats'],
    queryFn: fetchStats,
    refetchInterval: 10_000,
  })

  /* 연결된 엣지 디바이스 */
  const devicesQ = useQuery({
    queryKey: ['edge-devices'],
    queryFn: fetchEdgeDevices,
    refetchInterval: 5_000,
  })

  const devices = devicesQ.data ?? []
  const connectedCount = devices.filter((d) => d.connected).length

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div>
        <h2 className="text-lg font-bold text-white">설정</h2>
        <p className="text-xs text-gray-500 mt-0.5">시스템 정보 · 디바이스 관리 · 화면 모드</p>
      </div>

      {/* 1. 시스템 정보 ─────────────────────────────────────────────────── */}
      <section className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Server size={16} className="text-indigo-400" />
          <h3 className="text-sm font-semibold text-gray-200">시스템 정보</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3 text-sm">
          {/* 백엔드 상태 */}
          <InfoRow
            label="백엔드 서버"
            value={
              statsQ.isError ? (
                <span className="text-red-400">연결 실패</span>
              ) : statsQ.isLoading ? (
                <span className="text-gray-500">확인 중...</span>
              ) : (
                <span className="text-emerald-400">정상</span>
              )
            }
          />

          {/* 누적 검사 건수 */}
          <InfoRow
            label="누적 검사 건수"
            value={
              <span className="text-gray-200 font-mono">
                {statsQ.data?.totalCount ?? '—'} 건
              </span>
            }
          />

          {/* 정적 항목들 */}
          {SYSTEM_INFO.map((item) => (
            <InfoRow key={item.key} label={item.label} value={item.value} />
          ))}
        </div>
      </section>

      {/* 2. 디바이스 관리 ───────────────────────────────────────────────── */}
      <section className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-indigo-400" />
            <h3 className="text-sm font-semibold text-gray-200">디바이스 관리</h3>
          </div>
          <span className="text-xs text-gray-500">
            연결됨 {connectedCount} / 전체 {devices.length}
          </span>
        </div>

        {devicesQ.isLoading ? (
          <p className="text-sm text-gray-500">디바이스 정보를 불러오는 중...</p>
        ) : devices.length === 0 ? (
          <p className="text-sm text-gray-500">
            연결된 엣지 디바이스가 없습니다. 라즈베리파이가 켜져 있는지 확인하세요.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-800">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-800/60 text-left">
                  {['디바이스 ID', '상태', '연결 시각', '마지막 응답'].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/60">
                {devices.map((d) => (
                  <tr key={d.deviceId} className="bg-gray-900/60">
                    <td className="px-4 py-3 font-mono text-xs text-gray-200">
                      {d.deviceId}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={clsx(
                          'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium',
                          d.connected
                            ? 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30'
                            : 'bg-slate-500/15 text-slate-400 ring-1 ring-slate-500/30'
                        )}
                      >
                        {d.connected ? <Wifi size={10} /> : <WifiOff size={10} />}
                        {d.connected ? '연결됨' : '끊김'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                      {d.connectedAt ? new Date(d.connectedAt).toLocaleString('ko-KR') : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">
                      {d.lastSeenAt ? new Date(d.lastSeenAt).toLocaleString('ko-KR') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3. 화면 설정 ───────────────────────────────────────────────────── */}
      <section className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <div className="flex items-center gap-2 mb-4">
          <HardDrive size={16} className="text-indigo-400" />
          <h3 className="text-sm font-semibold text-gray-200">화면 설정</h3>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-300">테마</p>
            <p className="text-xs text-gray-500 mt-0.5">
              현재 모드: <span className="font-medium text-gray-300">
                {theme === 'dark' ? '다크' : '라이트'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="테마 전환"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm font-medium text-gray-200 transition-colors"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'}
          </button>
        </div>
      </section>
    </div>
  )
}

// ── 작은 행 컴포넌트 ─────────────────────────────────────────────────────────

function InfoRow({
  label,
  value,
}: {
  label: string
  value: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between border-b border-gray-800/60 py-2">
      <span className="text-xs text-gray-500">{label}</span>
      <span className="text-sm">{value}</span>
    </div>
  )
}
