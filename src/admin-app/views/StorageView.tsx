import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type { StorageObjectDTO, StorageStatusDTO } from '@/shared/types';
import { apiFetch, formatBytes } from '../api';

export function StorageView() {
  const [status, setStatus] = useState<StorageStatusDTO | null>(null);
  const [files, setFiles] = useState<StorageObjectDTO[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; testUrl?: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [regUrl, setRegUrl] = useState('https://tk.wyzshy.dpdns.org/file/s-z/1796069596782_bb.mp4');
  const [regName, setRegName] = useState('1796069596782_bb.mp4');
  const [regMime, setRegMime] = useState('video/mp4');
  const [previewVideo, setPreviewVideo] = useState<string | null>(null);

  const load = async () => {
    const [stRes, adminRes] = await Promise.all([
      apiFetch<StorageStatusDTO>('/api/v1/storage/status'),
      apiFetch<{ files: StorageObjectDTO[]; logs: any[] }>('/api/v1/admin/storage'),
    ]);
    if (stRes.success && stRes.data) setStatus(stRes.data);
    if (adminRes.success && adminRes.data) {
      setFiles(adminRes.data.files || []);
      setLogs(adminRes.data.logs || []);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await apiFetch<{ ok: boolean; message: string; testUrl?: string }>(
      '/api/v1/storage/test-connection',
      { method: 'POST' }
    );
    if (res.data) {
      setTestResult(res.data);
    } else {
      setTestResult({ ok: false, message: res.error?.message || '连接测试请求失败' });
    }
    setTesting(false);
    load();
  };

  const handleUpload = async (file: File, kind: 'image' | 'video') => {
    setUploading(true);
    setUploadMsg(null);
    const form = new FormData();
    form.append('file', file);
    form.append('purpose', kind === 'video' ? 'admin_video' : 'admin_image');
    const endpoint = kind === 'video' ? '/api/v1/storage/upload/video' : '/api/v1/storage/upload/image';
    const res = await apiFetch<{ url: string }>(endpoint, { method: 'POST', body: form });
    if (res.success && res.data) {
      setUploadMsg({ ok: true, text: `上传成功：${res.data.url}` });
      load();
    } else {
      setUploadMsg({ ok: false, text: `[${res.error?.code || 'ERROR'}] ${res.error?.message || '上传失败'}` });
    }
    setUploading(false);
  };

  const handleRegisterUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadMsg(null);
    const res = await apiFetch('/api/v1/storage/files/register', {
      method: 'POST',
      body: JSON.stringify({
        externalUrl: regUrl.trim(),
        fileName: regName.trim() || 'external-media',
        mimeType: regMime,
        purpose: 'manual_register',
        accessLevel: 'public',
      }),
    });
    if (res.success) {
      setUploadMsg({ ok: true, text: '已安全登记外部存储文件 URL 到 D1 元数据表。' });
      load();
    } else {
      setUploadMsg({ ok: false, text: res.error?.message || '登记失败' });
    }
  };

  const handleDelete = async (id: string) => {
    const res = await apiFetch<{ note: string }>(`/api/v1/storage/files/${id}`, { method: 'DELETE' });
    if (res.success) {
      setUploadMsg({ ok: true, text: res.data?.note || '已软删除记录' });
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">外部图床与存储管理</h2>
          <p className="text-xs text-[var(--adm-muted)]">
            通过 Worker Secret 安全对接外部图床 API（Token 不对前端明文暴露，D1 仅存储元数据）
          </p>
        </div>
        <button
          type="button"
          onClick={handleTest}
          disabled={testing}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F52F4F] px-3.5 text-xs font-semibold text-white hover:bg-[#DE2342] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${testing ? 'animate-spin' : ''}`} />
          <span>{testing ? '探针上传测试中…' : '真实上传连接测试'}</span>
        </button>
      </div>

      {status && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="admin-card rounded-xl p-4">
            <p className="text-xs text-[var(--adm-muted)]">存储服务</p>
            <p className="mt-1 text-sm font-semibold">{status.providerName}</p>
            <p className="mt-1 truncate font-mono text-[11px] text-[var(--adm-muted)]">{status.apiUrl}</p>
          </div>
          <div className="admin-card rounded-xl p-4">
            <p className="text-xs text-[var(--adm-muted)]">IMG_API_TOKEN 状态</p>
            <p className={`mt-1 inline-flex items-center gap-1 text-sm font-semibold ${status.tokenConfigured ? 'text-emerald-600' : 'text-amber-600'}`}>
              {status.tokenConfigured ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {status.tokenConfigured ? '已配置（Secret 保护）' : '未配置'}
            </p>
            <p className="mt-1 text-[11px] text-[var(--adm-muted)]">连接状态：{status.connectionStatus}</p>
          </div>
          <div className="admin-card rounded-xl p-4">
            <p className="text-xs text-[var(--adm-muted)]">累计上传统计</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
              共 {status.totalUploads} 个（图 {status.imageUploads} / 视频 {status.videoUploads}）
            </p>
            <p className="mt-1 text-[11px] text-[var(--adm-muted)] tabular-nums">
              占用 {formatBytes(status.totalBytes)} · 失败 {status.failedUploads} 次
            </p>
          </div>
          <div className="admin-card rounded-xl p-4">
            <p className="text-xs text-[var(--adm-muted)]">大小限制</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">
              图 ≤ {Math.round(status.limits.maxImageBytes / 1024 / 1024)}MB · 视频 ≤ {Math.round(status.limits.maxVideoBytes / 1024 / 1024)}MB
            </p>
            <p className="mt-1 truncate text-[11px] text-[var(--adm-muted)]">
              最近错误：{status.lastError || '无'}
            </p>
          </div>
        </div>
      )}

      {testResult && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            testResult.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <p className="font-semibold">{testResult.message}</p>
          {testResult.testUrl && (
            <a href={testResult.testUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 underline">
              查看探针文件：{testResult.testUrl} <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {status && status.pendingConfigEndpoints.length > 0 && (
        <div className="admin-card rounded-xl border-dashed p-3.5 text-xs text-[var(--adm-muted)]">
          <p className="font-semibold text-[var(--adm-ink)]">待外部图床确认的能力：</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {status.pendingConfigEndpoints.map(ep => <li key={ep}>{ep}</li>)}
          </ul>
        </div>
      )}

      {/* 上传与手动登记 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="admin-card rounded-xl p-4 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Upload className="h-4 w-4 text-[#F52F4F]" /> 代理上传到外部图床
          </h3>
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--adm-border)] px-3 text-xs font-medium hover:opacity-80">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{uploading ? '上传中…' : '上传图片 (≤5MB)'}</span>
              <input
                type="file"
                accept="image/*"
                hidden
                disabled={uploading}
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f, 'image');
                }}
              />
            </label>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--adm-border)] px-3 text-xs font-medium hover:opacity-80">
              <Film className="h-3.5 w-3.5" />
              <span>{uploading ? '上传中…' : '上传视频 (≤25MB)'}</span>
              <input
                type="file"
                accept="video/*"
                hidden
                disabled={uploading}
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) handleUpload(f, 'video');
                }}
              />
            </label>
          </div>
          {uploadMsg && (
            <p className={`rounded-lg px-3 py-2 text-xs ${uploadMsg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {uploadMsg.text}
            </p>
          )}
        </div>

        <form onSubmit={handleRegisterUrl} className="admin-card rounded-xl p-4 space-y-2.5">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Link2 className="h-4 w-4 text-[#F52F4F]" /> 手动登记已有存储文件 URL（域名白名单校验）
          </h3>
          <input
            type="url"
            value={regUrl}
            onChange={e => setRegUrl(e.target.value)}
            placeholder="https://tk.wyzshy.dpdns.org/file/..."
            className="h-9 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={regName}
              onChange={e => setRegName(e.target.value)}
              placeholder="文件名称"
              className="h-10 w-full min-w-0 flex-1 rounded-lg border border-[var(--adm-border)] bg-transparent px-3 text-xs sm:h-9"
            />
            <select
              value={regMime}
              onChange={e => setRegMime(e.target.value)}
              className="h-10 w-full rounded-lg border border-[var(--adm-border)] bg-transparent px-2 text-xs sm:h-9 sm:w-auto"
            >
              <option value="video/mp4">video/mp4</option>
              <option value="image/jpeg">image/jpeg</option>
              <option value="image/png">image/png</option>
            </select>
            <button type="submit" className="h-10 w-full shrink-0 rounded-lg bg-[#303030] px-3.5 text-xs font-medium text-white sm:h-9 sm:w-auto">
              登记
            </button>
          </div>
        </form>
      </div>

      {previewVideo && (
        <div className="admin-card rounded-xl p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold">HTML5 视频预览（支持 Range 拖动）</span>
            <button type="button" onClick={() => setPreviewVideo(null)} className="text-xs text-[#F52F4F]">
              关闭预览
            </button>
          </div>
          <video src={previewVideo} controls preload="metadata" className="max-h-72 w-full rounded-lg bg-black" />
        </div>
      )}

      {/* D1 文件元数据表 */}
      <div className="admin-card overflow-hidden rounded-xl">
        <div className="border-b border-[var(--adm-border)] px-4 py-3 text-sm font-semibold">
          D1 文件元数据记录（{files.length}）
        </div>
        {files.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--adm-muted)]">
            暂无文件记录。配置 IMG_API_TOKEN 后上传，或登记现有外部存储 URL。
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--adm-border)] text-[var(--adm-muted)]">
                <tr>
                  <th className="px-4 py-2.5">文件名称</th>
                  <th className="px-4 py-2.5">类型</th>
                  <th className="px-4 py-2.5">大小</th>
                  <th className="px-4 py-2.5">来源策略</th>
                  <th className="px-4 py-2.5">外部地址</th>
                  <th className="px-4 py-2.5">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--adm-border)]">
                {files.map(f => (
                  <tr key={f.id}>
                    <td className="px-4 py-2.5 font-medium">{(f as any).file_name || f.fileName}</td>
                    <td className="px-4 py-2.5">{(f as any).mime_type || f.mimeType}</td>
                    <td className="px-4 py-2.5 tabular-nums">{formatBytes(Number((f as any).size_bytes ?? f.sizeBytes ?? 0))}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{(f as any).provider_key || f.providerKey}</td>
                    <td className="px-4 py-2.5 max-w-[240px] truncate">
                      <a
                        href={(f as any).external_url || f.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        {(f as any).external_url || f.externalUrl}
                      </a>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        {String((f as any).mime_type || f.mimeType).startsWith('video/') && (
                          <button
                            type="button"
                            onClick={() => setPreviewVideo((f as any).external_url || f.externalUrl)}
                            className="text-[#F52F4F] hover:underline"
                          >
                            播放
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(f.id)}
                          className="text-[var(--adm-muted)] hover:text-red-600"
                          aria-label="删除记录"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 最近操作日志 */}
      {logs.length > 0 && (
        <div className="admin-card rounded-xl p-4">
          <h3 className="mb-2 text-sm font-semibold">存储操作记录</h3>
          <div className="divide-y divide-[var(--adm-border)] text-xs">
            {logs.slice(0, 12).map(l => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${l.result_status === 'success' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                    {l.result_status}
                  </span>
                  <strong className="mr-1">{l.operation}</strong>
                  <span className="text-[var(--adm-muted)]">{l.detail_summary}</span>
                </span>
                <span className="tabular-nums text-[var(--adm-muted)]">{String(l.created_at || '').slice(0, 19).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
