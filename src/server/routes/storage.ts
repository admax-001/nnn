import { Hono } from 'hono';
import { z } from 'zod';
import type { PeanutHonoEnv } from '../env';
import type { StorageStatusDTO } from '../../shared/types';
import { errPayload, okPayload } from '../../shared/response';
import { logAdminAudit, requireAuth, requirePermission } from '../auth/security';
import { ImgbedStorageProvider } from '../storage/imgbedProvider';
import { CustomStorageProvider } from '../storage/customProvider';
import { StorageAdapterError } from '../storage/adapter';
import { nowIso, parseAllowedHosts, sha256Hex, validateExternalHttpsUrl } from '../utils/security';

const registerUrlSchema = z.object({
  externalUrl: z.string().trim().url(),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().max(100).default('video/mp4'),
  sizeBytes: z.number().int().min(0).default(0),
  purpose: z.string().trim().max(80).default('event_media'),
  accessLevel: z.enum(['public', 'private']).default('public'),
  eventId: z.number().int().positive().nullable().optional(),
});

export const storageRoutes = new Hono<PeanutHonoEnv>();

async function recordStorageOp(
  env: PeanutHonoEnv['Bindings'],
  params: {
    providerKey: string;
    operation: string;
    objectId?: string;
    actorId?: number | null;
    resultStatus: 'success' | 'failed';
    errorCode?: string;
    detailSummary?: string;
    requestId: string;
  }
) {
  try {
    await env.DB.prepare(
      `INSERT INTO storage_operation_logs
       (provider_key, operation, object_id, actor_id, result_status, error_code, detail_summary, request_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        params.providerKey,
        params.operation,
        params.objectId || null,
        params.actorId ?? null,
        params.resultStatus,
        params.errorCode || '',
        (params.detailSummary || '').slice(0, 300),
        params.requestId
      )
      .run();
  } catch {
    // ignore log failure
  }
}

async function saveStorageObject(
  env: PeanutHonoEnv['Bindings'],
  params: {
    id: string;
    providerKey: string;
    externalUrl: string;
    objectPath: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    fileHash: string;
    purpose: string;
    accessLevel: 'public' | 'private';
    eventId: number | null;
    uploaderId: number | null;
  }
) {
  const now = nowIso();
  await env.DB.prepare(
    `INSERT INTO storage_objects
     (id, provider_key, external_url, object_path, file_name, mime_type, size_bytes, file_hash, purpose, access_level, event_id, uploader_id, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
  )
    .bind(
      params.id,
      params.providerKey,
      params.externalUrl,
      params.objectPath,
      params.fileName,
      params.mimeType,
      params.sizeBytes,
      params.fileHash,
      params.purpose,
      params.accessLevel,
      params.eventId,
      params.uploaderId,
      now
    )
    .run();
  return env.DB.prepare('SELECT * FROM storage_objects WHERE id = ?').bind(params.id).first();
}

async function handleSingleUpload(
  c: any,
  kind: 'image' | 'video' | 'any'
) {
  const provider = new ImgbedStorageProvider(c.env);
  const user = c.get('user');
  const reqId = c.get('requestId');

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json(errPayload('INVALID_FORM_DATA', '请求必须为 multipart/form-data。', reqId), 400);
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return c.json(errPayload('FILE_REQUIRED', '缺少 file 上传字段。', reqId), 400);
  }
  const purpose = String(form.get('purpose') || (kind === 'video' ? 'event_video' : 'event_image')).slice(0, 60);
  const eventIdRaw = Number(form.get('eventId') || 0);
  const eventId = Number.isSafeInteger(eventIdRaw) && eventIdRaw > 0 ? eventIdRaw : null;
  const accessLevel = form.get('accessLevel') === 'private' ? 'private' : 'public';

  try {
    const uploaded = await provider.upload({ file, kind, purpose });
    const buf = await file.arrayBuffer();
    const fileHash = await sha256Hex(buf);
    const id = `obj-${crypto.randomUUID().slice(0, 12)}`;

    const row = await saveStorageObject(c.env, {
      id,
      providerKey: uploaded.providerKey,
      externalUrl: uploaded.externalUrl,
      objectPath: uploaded.objectPath,
      fileName: uploaded.fileName,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      fileHash,
      purpose,
      accessLevel,
      eventId,
      uploaderId: user?.id ?? null,
    });

    await recordStorageOp(c.env, {
      providerKey: uploaded.providerKey,
      operation: `upload_${kind}`,
      objectId: id,
      actorId: user?.id ?? null,
      resultStatus: 'success',
      detailSummary: `${uploaded.fileName} (${uploaded.sizeBytes}B)`,
      requestId: reqId,
    });

    return c.json(
      okPayload(
        {
          id,
          url: uploaded.externalUrl,
          externalUrl: uploaded.externalUrl,
          objectPath: uploaded.objectPath,
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          fileHash,
          purpose,
          accessLevel,
          record: row,
        },
        reqId
      ),
      201
    );
  } catch (err: any) {
    const code = err instanceof StorageAdapterError ? err.code : 'NETWORK_ERROR';
    const status = err instanceof StorageAdapterError ? err.httpStatus : 502;
    const msg = err?.message || '上传失败，请检查图床服务配置。';

    await recordStorageOp(c.env, {
      providerKey: provider.providerKey,
      operation: `upload_${kind}`,
      actorId: user?.id ?? null,
      resultStatus: 'failed',
      errorCode: code,
      detailSummary: msg,
      requestId: reqId,
    });
    return c.json(errPayload(code, msg, reqId), status);
  }
}

storageRoutes.get('/status', async c => {
  const provider = new ImgbedStorageProvider(c.env);
  const provRow = await c.env.DB.prepare(
    "SELECT * FROM storage_providers WHERE provider_key = 'imgbed-api' LIMIT 1"
  ).first<Record<string, any>>();

  const stats = await c.env.DB.prepare(
    `SELECT
       COUNT(*) AS total,
       COALESCE(SUM(CASE WHEN mime_type LIKE 'image/%' THEN 1 ELSE 0 END), 0) AS images,
       COALESCE(SUM(CASE WHEN mime_type LIKE 'video/%' THEN 1 ELSE 0 END), 0) AS videos,
       COALESCE(SUM(size_bytes), 0) AS total_bytes,
       MAX(created_at) AS last_upload_at
     FROM storage_objects WHERE status = 'active'`
  ).first<Record<string, any>>();

  const failRow = await c.env.DB.prepare(
    `SELECT COUNT(*) AS failed FROM storage_operation_logs WHERE result_status = 'failed'`
  ).first<{ failed: number }>();

  const lastErrRow = await c.env.DB.prepare(
    `SELECT detail_summary FROM storage_operation_logs WHERE result_status = 'failed' ORDER BY id DESC LIMIT 1`
  ).first<{ detail_summary: string }>();

  const statusDto: StorageStatusDTO = {
    providerKey: provider.providerKey,
    providerName: provider.providerName,
    strategy: String(c.env.IMAGE_UPLOAD_STRATEGY || 'imgbed-api'),
    apiUrl: provider.getApiUrl(),
    baseUrl: provider.getBaseUrl(),
    connectionStatus: (provRow?.connection_status as StorageStatusDTO['connectionStatus']) || 'untested',
    tokenConfigured: provider.isTokenConfigured(), // 绝不返回明文 Token
    lastUploadAt: stats?.last_upload_at || null,
    totalUploads: Number(stats?.total || 0),
    imageUploads: Number(stats?.images || 0),
    videoUploads: Number(stats?.videos || 0),
    failedUploads: Number(failRow?.failed || 0),
    totalBytes: Number(stats?.total_bytes || 0),
    lastError: lastErrRow?.detail_summary || provRow?.last_error || null,
    capabilities: provider.getCapabilities(),
    limits: provider.getLimits(),
    pendingConfigEndpoints: provider.getPendingEndpoints(),
  };

  return c.json(okPayload(statusDto, c.get('requestId')));
});

storageRoutes.get('/providers', requirePermission('storage:manage'), async c => {
  const imgbed = new ImgbedStorageProvider(c.env);
  const custom = new CustomStorageProvider(c.env);
  const dbRows = await c.env.DB.prepare('SELECT * FROM storage_providers ORDER BY is_default DESC, id ASC').all();
  return c.json(
    okPayload(
      {
        providers: (dbRows.results || []).map((row: any) => ({
          ...row,
          tokenConfigured:
            row.provider_key === 'imgbed-api'
              ? imgbed.isTokenConfigured()
              : Boolean(c.env.STORAGE_API_TOKEN),
          pendingEndpoints:
            row.provider_key === 'imgbed-api'
              ? imgbed.getPendingEndpoints()
              : custom.getPendingEndpoints(),
        })),
      },
      c.get('requestId')
    )
  );
});

storageRoutes.post('/test-connection', requirePermission('storage:manage'), async c => {
  const provider = new ImgbedStorageProvider(c.env);
  const reqId = c.get('requestId');
  const result = await provider.testConnection();
  const now = nowIso();

  await c.env.DB.prepare(
    `UPDATE storage_providers SET connection_status = ?, last_test_at = ?, last_error = ?, updated_at = ? WHERE provider_key = 'imgbed-api'`
  )
    .bind(result.ok ? 'connected' : 'error', now, result.ok ? '' : result.message, now)
    .run();

  await recordStorageOp(c.env, {
    providerKey: provider.providerKey,
    operation: 'test_connection',
    actorId: c.get('user')?.id ?? null,
    resultStatus: result.ok ? 'success' : 'failed',
    errorCode: result.errorCode,
    detailSummary: result.ok ? `探针上传成功: ${result.testUrl}` : result.message,
    requestId: reqId,
  });

  await logAdminAudit(c.env, {
    actor: c.get('user'),
    action: 'storage.test_connection',
    targetType: 'storage_provider',
    targetId: 'imgbed-api',
    afterSummary: result.ok ? '探针上传验证成功' : result.message,
    requestId: reqId,
    resultStatus: result.ok ? 'success' : 'failed',
  });

  return c.json(okPayload(result, reqId), result.ok ? 200 : 502);
});

// 真实上传路由
storageRoutes.post('/upload/image', requireAuth, c => handleSingleUpload(c, 'image'));
storageRoutes.post('/upload/video', requireAuth, c => handleSingleUpload(c, 'video'));

storageRoutes.post('/upload/multiple', requireAuth, async c => {
  const provider = new ImgbedStorageProvider(c.env);
  const reqId = c.get('requestId');
  const user = c.get('user');
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json(errPayload('INVALID_FORM_DATA', '请求必须为 multipart/form-data。', reqId), 400);
  }
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (!files.length) {
    return c.json(errPayload('FILE_REQUIRED', '缺少 files 上传字段。', reqId), 400);
  }
  const results: unknown[] = [];
  const errors: Array<{ fileName: string; code: string; message: string }> = [];

  for (const file of files.slice(0, 10)) {
    try {
      const up = await provider.upload({ file, kind: 'any' });
      const id = `obj-${crypto.randomUUID().slice(0, 12)}`;
      const fileHash = await sha256Hex(await file.arrayBuffer());
      await saveStorageObject(c.env, {
        id,
        providerKey: up.providerKey,
        externalUrl: up.externalUrl,
        objectPath: up.objectPath,
        fileName: up.fileName,
        mimeType: up.mimeType,
        sizeBytes: up.sizeBytes,
        fileHash,
        purpose: 'multi_upload',
        accessLevel: 'public',
        eventId: null,
        uploaderId: user?.id ?? null,
      });
      results.push({ id, url: up.externalUrl, fileName: up.fileName, mimeType: up.mimeType, sizeBytes: up.sizeBytes });
    } catch (err: any) {
      errors.push({
        fileName: file.name,
        code: err instanceof StorageAdapterError ? err.code : 'NETWORK_ERROR',
        message: err?.message || '上传失败',
      });
    }
  }
  return c.json(okPayload({ uploaded: results, failed: errors }, reqId), results.length ? 201 : 502);
});

// 手动登记已有外部存储文件 URL（如已知视频 https://tk.wyzshy.dpdns.org/file/s-z/...mp4）
storageRoutes.post('/files/register', requirePermission('storage:manage'), async c => {
  const parsed = registerUrlSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json(errPayload('VALIDATION_ERROR', '登记文件参数无效。', c.get('requestId')), 400);
  const d = parsed.data;
  const allowedHosts = parseAllowedHosts(c.env.STORAGE_ALLOWED_HOSTS);
  const check = validateExternalHttpsUrl(d.externalUrl, allowedHosts);
  if (!check.ok) {
    return c.json(errPayload('API_URL_INVALID', `禁止登记非白名单 URL：${check.reason}`, c.get('requestId')), 400);
  }
  const id = `obj-${crypto.randomUUID().slice(0, 12)}`;
  const row = await saveStorageObject(c.env, {
    id,
    providerKey: 'custom-storage',
    externalUrl: check.url.toString(),
    objectPath: check.url.pathname,
    fileName: d.fileName,
    mimeType: d.mimeType,
    sizeBytes: d.sizeBytes,
    fileHash: '',
    purpose: d.purpose,
    accessLevel: d.accessLevel,
    eventId: d.eventId ?? null,
    uploaderId: c.get('user')?.id ?? null,
  });
  await recordStorageOp(c.env, {
    providerKey: 'custom-storage',
    operation: 'manual_register',
    objectId: id,
    actorId: c.get('user')?.id ?? null,
    resultStatus: 'success',
    detailSummary: d.fileName,
    requestId: c.get('requestId'),
  });
  return c.json(okPayload(row, c.get('requestId')), 201);
});

// 分片/任务化上传生命周期（初始化、完成、中止）
storageRoutes.post('/upload/init', requireAuth, async c => {
  const body = (await c.req.json().catch(() => ({}))) as { fileName?: string; mimeType?: string; sizeBytes?: number; purpose?: string; eventId?: number };
  const taskId = `upt-${crypto.randomUUID().slice(0, 12)}`;
  await c.env.DB.prepare(
    `INSERT INTO storage_upload_tasks (id, provider_key, file_name, mime_type, expected_size, purpose, event_id, uploader_id, status)
     VALUES (?, 'imgbed-api', ?, ?, ?, ?, ?, ?, 'init')`
  ).bind(taskId, body.fileName || 'upload', body.mimeType || '', Number(body.sizeBytes || 0), body.purpose || 'general', body.eventId ?? null, c.get('user')?.id ?? null).run();
  return c.json(okPayload({ taskId, status: 'init', uploadEndpoint: '/api/v1/storage/upload/image' }, c.get('requestId')), 201);
});

storageRoutes.post('/upload/complete', requireAuth, async c => {
  const body = (await c.req.json().catch(() => ({}))) as { taskId?: string; storageObjectId?: string };
  if (!body.taskId) return c.json(errPayload('VALIDATION_ERROR', '缺少 taskId。', c.get('requestId')), 400);
  await c.env.DB.prepare("UPDATE storage_upload_tasks SET status = 'completed', storage_object_id = ?, updated_at = ? WHERE id = ?")
    .bind(body.storageObjectId || null, nowIso(), body.taskId).run();
  return c.json(okPayload({ taskId: body.taskId, status: 'completed' }, c.get('requestId')));
});

storageRoutes.post('/upload/abort', requireAuth, async c => {
  const body = (await c.req.json().catch(() => ({}))) as { taskId?: string };
  if (!body.taskId) return c.json(errPayload('VALIDATION_ERROR', '缺少 taskId。', c.get('requestId')), 400);
  await c.env.DB.prepare("UPDATE storage_upload_tasks SET status = 'aborted', updated_at = ? WHERE id = ?").bind(nowIso(), body.taskId).run();
  return c.json(okPayload({ taskId: body.taskId, status: 'aborted' }, c.get('requestId')));
});

storageRoutes.get('/files', requirePermission('storage:manage'), async c => {
  const kind = c.req.query('kind') || '';
  const where = ["status = 'active'"];
  const params: unknown[] = [];
  if (kind === 'image') where.push("mime_type LIKE 'image/%'");
  if (kind === 'video') where.push("mime_type LIKE 'video/%'");
  const rows = await c.env.DB.prepare(
    `SELECT * FROM storage_objects WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 100`
  ).bind(...params).all();
  return c.json(
    okPayload(
      {
        source: 'd1_metadata',
        items: rows.results || [],
        note: '当前文件列表来源于 D1 storage_objects 元数据表；外部图床未确认提供列表 API。',
      },
      c.get('requestId')
    )
  );
});

storageRoutes.get('/files/:id', requireAuth, async c => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare("SELECT * FROM storage_objects WHERE id = ? AND status != 'deleted' LIMIT 1").bind(id).first();
  if (!row) return c.json(errPayload('NOT_FOUND', '文件记录不存在。', c.get('requestId')), 404);
  return c.json(okPayload(row, c.get('requestId')));
});

storageRoutes.get('/files/:id/access', async c => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare("SELECT id, external_url, access_level, mime_type FROM storage_objects WHERE id = ? AND status = 'active' LIMIT 1")
    .bind(id)
    .first<{ id: string; external_url: string; access_level: string; mime_type: string }>();
  if (!row) return c.json(errPayload('NOT_FOUND', '文件不存在。', c.get('requestId')), 404);
  if (row.access_level === 'private' && !c.get('user')) {
    return c.json(errPayload('UNAUTHORIZED', '私有文件需登录后访问。', c.get('requestId')), 401);
  }
  return c.json(okPayload({ id: row.id, url: row.external_url, accessLevel: row.access_level, mimeType: row.mime_type }, c.get('requestId')));
});

storageRoutes.delete('/files/:id', requirePermission('storage:manage'), async c => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM storage_objects WHERE id = ?').bind(id).first<Record<string, any>>();
  if (!existing) return c.json(errPayload('NOT_FOUND', '文件记录不存在。', c.get('requestId')), 404);

  const custom = new CustomStorageProvider(c.env);
  const externalRes =
    existing.provider_key === 'custom-storage'
      ? await custom.deleteExternal(existing.object_path || existing.external_url)
      : { supported: false, deleted: false, reason: '外部图床未确认删除 API，仅执行 D1 元数据软删除。' };

  await c.env.DB.prepare("UPDATE storage_objects SET status = 'deleted', deleted_at = ? WHERE id = ?")
    .bind(nowIso(), id)
    .run();

  await recordStorageOp(c.env, {
    providerKey: existing.provider_key,
    operation: 'delete_file',
    objectId: id,
    actorId: c.get('user')?.id ?? null,
    resultStatus: 'success',
    detailSummary: externalRes.deleted ? '已同步删除远端与 D1 记录' : externalRes.reason || '已软删除 D1 记录',
    requestId: c.get('requestId'),
  });

  return c.json(
    okPayload(
      {
        id,
        d1Deleted: true,
        externalDeleted: externalRes.deleted,
        externalDeleteSupported: externalRes.supported,
        note: externalRes.reason || '删除完成',
      },
      c.get('requestId')
    )
  );
});

storageRoutes.get('/usage', requirePermission('storage:manage'), async c => {
  const row = await c.env.DB.prepare(
    `SELECT COUNT(*) AS fileCount, COALESCE(SUM(size_bytes), 0) AS totalBytes,
     COALESCE(SUM(CASE WHEN mime_type LIKE 'image/%' THEN size_bytes ELSE 0 END), 0) AS imageBytes,
     COALESCE(SUM(CASE WHEN mime_type LIKE 'video/%' THEN size_bytes ELSE 0 END), 0) AS videoBytes
     FROM storage_objects WHERE status = 'active'`
  ).first();
  return c.json(okPayload(row, c.get('requestId')));
});
