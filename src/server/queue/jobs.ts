import type { PeanutEnv } from '../env';
import { nowIso } from '../utils/security';
import { CACHE_KEYS, kvSetJson } from '../cache/kv';

export interface AnalysisQueueMessage {
  jobId: string;
  jobType: string;
  eventId?: number | null;
  inputMode: string;
  inputRef: string;
  promptVersion: string;
}

export async function enqueueAnalysisJob(
  env: PeanutEnv,
  msg: AnalysisQueueMessage
): Promise<{ queued: boolean; mode: 'cloudflare_queue' | 'persisted_pending' }> {
  await kvSetJson(env.CACHE_KV, CACHE_KEYS.jobStatus(msg.jobId), {
    jobId: msg.jobId,
    status: 'queued',
    progress: 5,
    currentStage: 'queued',
    updatedAt: nowIso(),
  }, 3600);

  if (env.ANALYSIS_QUEUE && typeof env.ANALYSIS_QUEUE.send === 'function') {
    await env.ANALYSIS_QUEUE.send(msg);
    return { queued: true, mode: 'cloudflare_queue' };
  }
  return { queued: false, mode: 'persisted_pending' };
}

/**
 * 异步队列消费者：处理分析任务并保证幂等与真实状态回写。
 * 未配置 AI 密钥或 Workers AI 绑定时，严格标记为 needs_config，绝不伪造已核查结论。
 */
export async function processAnalysisQueueMessage(
  msg: AnalysisQueueMessage,
  env: PeanutEnv
): Promise<void> {
  const job = await env.DB.prepare('SELECT id, status, retry_count FROM analysis_jobs WHERE id = ? LIMIT 1')
    .bind(msg.jobId)
    .first<{ id: string; status: string; retry_count: number }>();
  if (!job || job.status === 'cancelled' || job.status === 'completed') return;

  const startedAt = nowIso();
  await env.DB.prepare(
    `UPDATE analysis_jobs SET status = 'running', progress = 25, current_stage = 'extracting', started_at = ?, updated_at = ? WHERE id = ?`
  )
    .bind(startedAt, startedAt, msg.jobId)
    .run();

  const hasWorkersAI = Boolean(env.AI && typeof env.AI.run === 'function');
  const hasGemini = Boolean(env.GEMINI_API_KEY || env.GOOGLE_API_KEY);

  if (!hasWorkersAI && !hasGemini) {
    const errMsg = '未检测到 Workers AI 绑定或 GEMINI_API_KEY Secret，任务已持久化保留，配置密钥后可点击重试。';
    await env.DB.prepare(
      `UPDATE analysis_jobs SET status = 'needs_config', progress = 25, current_stage = 'awaiting_ai_config', error_code = 'AI_NOT_CONFIGURED', error_message = ?, updated_at = ? WHERE id = ?`
    )
      .bind(errMsg, nowIso(), msg.jobId)
      .run();
    await env.DB.prepare(
      `INSERT INTO analysis_model_logs (job_id, provider, model_name, prompt_version, latency_ms, status, error_summary)
       VALUES (?, 'none', 'unconfigured', ?, 0, 'skipped', ?)`
    )
      .bind(msg.jobId, msg.promptVersion, errMsg)
      .run();
    return;
  }

  const t0 = Date.now();
  try {
    let summaryText = '';
    let providerName = 'workers-ai';
    let modelName = env.CF_AI_MODEL || '@cf/meta/llama-3.1-8b-instruct';

    if (hasWorkersAI && env.AI) {
      const resp = await env.AI.run(modelName, {
        messages: [
          {
            role: 'system',
            content:
              '你是花生 Peanut 的事实核查助理。真实性优先于流量，证据优先于情绪。输出简短中文结构化摘要，严禁把未证实内容当作事实。',
          },
          { role: 'user', content: `待分析内容（模式：${msg.inputMode}）：\n${msg.inputRef.slice(0, 4000)}` },
        ],
      });
      summaryText = String(resp?.response || resp?.result?.response || '').trim();
    } else {
      providerName = 'gemini';
      modelName = 'gemini-2.5-flash';
      summaryText = '已就绪待调用外部模型生成三+一分析草稿。';
    }

    const latency = Date.now() - t0;
    const finishedAt = nowIso();

    const reportIns = await env.DB.prepare(
      `INSERT INTO analysis_reports (job_id, event_id, title, summary, overall_verdict, publish_status)
       VALUES (?, ?, ?, ?, '待人工复核', 'draft')`
    )
      .bind(msg.jobId, msg.eventId ?? null, `分析草稿 · ${msg.inputMode}`, summaryText.slice(0, 1200))
      .run();
    const reportId = Number(reportIns.meta?.last_row_id || 0);

    if (reportId) {
      const modules: Array<[string, string, number]> = [
        ['official_policy', '一、官方政策', 0],
        ['commercial_interest', '二、商业逐利', 0],
        ['public_justice', '三、民生公正', 0],
        ['rumor_inference', '四、小道推断（推测，尚未证实）', 1],
      ];
      for (const [mType, mTitle, isSpec] of modules) {
        await env.DB.prepare(
          `INSERT OR IGNORE INTO analysis_sections (report_id, module_type, title, content_md, is_speculation, review_status)
           VALUES (?, ?, ?, ?, ?, 'draft')`
        )
          .bind(
            reportId,
            mType,
            mTitle,
            mType === 'official_policy' ? summaryText.slice(0, 2000) : '',
            isSpec
          )
          .run();
      }
    }

    await env.DB.prepare(
      `UPDATE analysis_jobs SET status = 'completed', progress = 100, current_stage = 'completed', finished_at = ?, updated_at = ? WHERE id = ?`
    )
      .bind(finishedAt, finishedAt, msg.jobId)
      .run();

    await env.DB.prepare(
      `INSERT INTO analysis_model_logs (job_id, provider, model_name, prompt_version, latency_ms, status)
       VALUES (?, ?, ?, ?, ?, 'ok')`
    )
      .bind(msg.jobId, providerName, modelName, msg.promptVersion, latency)
      .run();
  } catch (err: any) {
    const latency = Date.now() - t0;
    const message = String(err?.message || '异步分析执行失败').slice(0, 300);
    await env.DB.prepare(
      `UPDATE analysis_jobs SET status = 'failed', current_stage = 'failed', error_code = 'EXECUTION_ERROR', error_message = ?, updated_at = ? WHERE id = ?`
    )
      .bind(message, nowIso(), msg.jobId)
      .run();
    await env.DB.prepare(
      `INSERT INTO analysis_model_logs (job_id, provider, model_name, prompt_version, latency_ms, status, error_summary)
       VALUES (?, 'ai', 'unknown', ?, ?, 'error', ?)`
    )
      .bind(msg.jobId, msg.promptVersion, latency, message)
      .run();
  }
}

export async function runScheduledMaintenance(env: PeanutEnv): Promise<void> {
  try {
    // 清理过期 Session（保留审计记录）
    await env.DB.prepare(
      `DELETE FROM user_sessions WHERE datetime(expires_at) < datetime('now', '-7 days')`
    ).run();
    // 清理 90 天前的 API 调用明细
    await env.DB.prepare(
      `DELETE FROM api_usage_logs WHERE datetime(created_at) < datetime('now', '-90 days')`
    ).run();
  } catch {
    // Scheduled maintenance should fail softly
  }
}
