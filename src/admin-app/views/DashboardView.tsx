import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Database,
  FileText,
  HardDrive,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardStatsDTO } from '@/shared/types';
import { apiFetch, formatBytes } from '../api';

export function DashboardView() {
  const [days, setDays] = useState(7);
  const [stats, setStats] = useState<DashboardStatsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (d: number) => {
    setLoading(true);
    setError(null);
    const res = await apiFetch<DashboardStatsDTO>(`/api/v1/admin/dashboard?days=${d}`);
    if (res.success && res.data) {
      setStats(res.data);
    } else {
      setError(res.error?.message || '读取仪表盘数据失败');
    }
    setLoading(false);
  };

  useEffect(() => {
    load(days);
  }, [days]);

  if (loading && !stats) {
    return <div className="p-6 text-sm text-[var(--adm-muted)]">正在加载 D1 实时统计数据…</div>;
  }

  if (error && !stats) {
    return (
      <div className="m-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!stats) return null;

  const cards = [
    { label: '总事件数', value: stats.events.total, sub: `今日新增 ${stats.events.todayNew}`, icon: FileText },
    { label: '待审核 / 跟踪 / 已核实', value: `${stats.events.pendingReview} / ${stats.events.tracking} / ${stats.events.verified}`, sub: '实时状态分布', icon: ShieldAlert },
    { label: '待处理分析任务', value: stats.analysis.pendingJobs, sub: `已发布报告 ${stats.analysis.publishedReports}`, icon: Sparkles },
    { label: '用户总数', value: stats.users.total, sub: `今日新增 ${stats.users.todayNew} · 封禁 ${stats.users.banned}`, icon: Users },
    { label: '存储元数据占用', value: formatBytes(stats.storage.totalBytes), sub: `文件 ${stats.storage.totalFiles} · 今日上传 ${stats.storage.todayUploads}`, icon: HardDrive },
    { label: 'API 请求量', value: stats.api.totalCalls, sub: `错误 ${stats.api.errorCount} · 均耗时 ${stats.api.avgLatencyMs}ms`, icon: Activity },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">管理仪表盘</h2>
          <p className="text-xs text-[var(--adm-muted)]">
            全部指标均实时查询自 Cloudflare D1 数据库
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[var(--adm-border)] bg-[var(--adm-card)] p-1 text-xs">
          {[7, 14, 30].map(d => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                days === d ? 'bg-[#F52F4F] text-white' : 'text-[var(--adm-muted)] hover:opacity-80'
              }`}
            >
              近 {d} 天
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(c => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="admin-card rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-[var(--adm-muted)]">
                <span>{c.label}</span>
                <Icon className="h-4 w-4 text-[#F52F4F]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{c.value}</div>
              <div className="mt-1 text-xs text-[var(--adm-muted)] tabular-nums">{c.sub}</div>
            </div>
          );
        })}
      </div>

      <div className="admin-card rounded-xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold">近 {days} 天 API 请求 / 事件 / 上传趋势</h3>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--adm-muted)]">
            <Database className="h-3.5 w-3.5" /> D1 实时聚合
          </span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="apiCalls" name="API 请求" fill="#F52F4F" radius={[4, 4, 0, 0]} />
              <Bar dataKey="events" name="新增事件" fill="#2563EB" radius={[4, 4, 0, 0]} />
              <Bar dataKey="uploads" name="文件上传" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="admin-card rounded-xl p-4">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <h3 className="text-sm font-semibold">最近系统错误</h3>
        </div>
        {stats.recentErrors.length === 0 ? (
          <p className="py-4 text-center text-xs text-[var(--adm-muted)]">暂无系统错误记录</p>
        ) : (
          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {stats.recentErrors.map(e => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="mr-2 rounded bg-red-100 px-1.5 py-0.5 font-mono text-[11px] text-red-700">
                    {e.code}
                  </span>
                  <span className="font-medium">{e.path}</span>
                  <p className="mt-0.5 text-[var(--adm-muted)]">{e.message}</p>
                </div>
                <span className="tabular-nums text-[var(--adm-muted)]">{e.createdAt.slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
