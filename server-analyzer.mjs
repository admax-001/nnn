import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI } from '@google/genai';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIpv4(ip) {
  const parts = ip.split('.').map(n => Number(n));
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) return isPrivateIpv4(lower.slice(7));
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw Object.assign(new Error('链接格式无效，请输入完整的 http:// 或 https:// 链接。'), { status: 422, code: 422001 });
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw Object.assign(new Error('仅支持抓取 http 或 https 协议的公开网页链接。'), { status: 422, code: 422001 });
  }
  if (parsed.username || parsed.password) {
    throw Object.assign(new Error('链接不能包含账号密码凭据。'), { status: 422, code: 422001 });
  }
  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw Object.assign(new Error('不允许访问本机或内网地址。'), { status: 422, code: 422002 });
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw Object.assign(new Error('不允许访问私有或保留 IP 地址。'), { status: 422, code: 422002 });
    }
    return parsed;
  }
  let records;
  try {
    if (typeof dns?.lookup === 'function') {
      records = await dns.lookup(hostname, { all: true });
    } else {
      return parsed;
    }
  } catch (err) {
    if (err?.code === 'ERR_METHOD_NOT_IMPLEMENTED' || err?.code === 'ENOTFOUND' && /not implemented/i.test(String(err?.message || ''))) {
      return parsed;
    }
    throw Object.assign(new Error('无法解析该链接的域名，请检查链接是否可访问。'), { status: 422, code: 422003 });
  }
  if (!records || !records.length || records.some(r => isPrivateIp(r.address))) {
    throw Object.assign(new Error('目标域名指向非公开地址，已拒绝抓取。'), { status: 422, code: 422002 });
  }
  return parsed;
}

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 1114112 ? String.fromCodePoint(n) : '';
    });
}

function extractMetaTag(html, pattern) {
  const match = html.match(pattern);
  return match ? decodeHtmlEntities(match[1].trim()).slice(0, 500) : '';
}

function parseHtmlSummary(html, finalUrl) {
  const title =
    extractMetaTag(html, /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    extractMetaTag(html, /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:title["']/i) ||
    decodeHtmlEntities((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim()).slice(0, 240);

  const description =
    extractMetaTag(html, /<meta[^>]+(?:property|name)=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
    extractMetaTag(html, /<meta[^>]+(?:property|name)=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    extractMetaTag(html, /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']description["']/i);

  const siteName =
    extractMetaTag(html, /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ||
    new URL(finalUrl).hostname;

  const publishedTime =
    extractMetaTag(html, /<meta[^>]+(?:property|name)=["'](?:article:published_time|publish_time|pubdate|date)["'][^>]+content=["']([^"']+)["']/i) ||
    (html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1] || '').slice(0, 64);

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');
  const textSnippet = decodeHtmlEntities(stripped).trim().slice(0, 6000);

  return {
    url: finalUrl,
    hostname: new URL(finalUrl).hostname,
    siteName,
    title: title || new URL(finalUrl).hostname,
    description,
    publishedTime,
    textSnippet,
  };
}

export async function fetchSafeUrlContext(rawUrl) {
  let currentUrl = String(rawUrl || '').trim();
  for (let hop = 0; hop < 4; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const res = await fetch(safeUrl.href, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SuyuanContentChecker/1.0)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.7',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      currentUrl = new URL(res.headers.get('location'), safeUrl.href).href;
      continue;
    }
    if (!res.ok) {
      throw Object.assign(new Error(`目标网页返回状态码 ${res.status}，暂时无法直接读取正文。`), { status: 502, code: 502001 });
    }
    const contentType = String(res.headers.get('content-type') || '').toLowerCase();
    const reader = res.body?.getReader();
    const chunks = [];
    let total = 0;
    const maxBytes = 1200000;
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    const merged = new Uint8Array(total > maxBytes ? maxBytes : total);
    let offset = 0;
    for (const part of chunks) {
      merged.set(part, offset);
      offset += part.byteLength;
    }
    const text = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    if (contentType.includes('text/html') || contentType.includes('xhtml')) {
      return parseHtmlSummary(text, safeUrl.href);
    }
    if (contentType.startsWith('text/') || contentType.includes('json')) {
      return {
        url: safeUrl.href,
        hostname: safeUrl.hostname,
        siteName: safeUrl.hostname,
        title: safeUrl.hostname + safeUrl.pathname.slice(0, 60),
        description: '',
        publishedTime: '',
        textSnippet: text.trim().slice(0, 6000),
      };
    }
    return {
      url: safeUrl.href,
      hostname: safeUrl.hostname,
      siteName: safeUrl.hostname,
      title: safeUrl.pathname.split('/').pop() || safeUrl.hostname,
      description: `非文本媒体资源（${contentType || '未知类型'}），已记录链接地址供核查。`,
      publishedTime: '',
      textSnippet: '',
    };
  }
  throw Object.assign(new Error('链接重定向次数过多，已停止抓取。'), { status: 502, code: 502002 });
}

const ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: '简洁中文标题，概括本次核查对象。' },
    contentType: { type: 'string', enum: ['video', 'joke', 'article', 'image'] },
    summary: { type: 'string', description: '2-3句客观中文总结，直指核心事实与不确定处。' },
    coreClaim: { type: 'string', description: '提炼内容试图让人相信的核心论断。' },
    overallVerdict: { type: 'string', description: '例如：基本可信 / 存疑需核实 / 存在断章风险 / 疑似旧闻或段子。' },
    authenticity: {
      type: 'object',
      properties: {
        score: { type: 'integer' },
        verdict: { type: 'string' },
        rationale: { type: 'string' },
      },
      required: ['score', 'verdict', 'rationale'],
    },
    timeliness: {
      type: 'object',
      properties: {
        score: { type: 'integer' },
        verdict: { type: 'string' },
        eventDate: { type: 'string' },
        rationale: { type: 'string' },
      },
      required: ['score', 'verdict', 'eventDate', 'rationale'],
    },
    accuracy: {
      type: 'object',
      properties: {
        score: { type: 'integer' },
        verdict: { type: 'string' },
        rationale: { type: 'string' },
      },
      required: ['score', 'verdict', 'rationale'],
    },
    trafficAudit: {
      type: 'object',
      properties: {
        outOfContext: {
          type: 'object',
          properties: {
            level: { type: 'string', description: '只能填写：低、中、高 之一。' },
            note: { type: 'string' },
          },
          required: ['level', 'note'],
        },
        distortion: {
          type: 'object',
          properties: {
            level: { type: 'string', description: '只能填写：低、中、高 之一。' },
            note: { type: 'string' },
          },
          required: ['level', 'note'],
        },
        polarization: {
          type: 'object',
          properties: {
            level: { type: 'string', description: '只能填写：低、中、高 之一。' },
            note: { type: 'string' },
          },
          required: ['level', 'note'],
        },
        originalIntentNote: { type: 'string', description: '提醒读者与创作者如何避免为了流量断章取义、制造对立。' },
      },
      required: ['outOfContext', 'distortion', 'polarization', 'originalIntentNote'],
    },
    timeline: {
      type: 'array',
      description: '按时间先后梳理的三+一视角时间轴，至少包含 official、commercial、public 三个主角度和 rumor 一个补充推断。',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string', description: '时间点或阶段，如 2026-11 / 事件发生前 / 发酵阶段。' },
          stage: { type: 'string' },
          track: { type: 'string', enum: ['official', 'commercial', 'public', 'rumor'] },
          headline: { type: 'string' },
          detail: { type: 'string' },
          confidence: { type: 'string', description: '只能填写：高、中、低、未证实 之一；rumor 轨道必须填 低 或 未证实。' },
          sourceHint: { type: 'string' },
        },
        required: ['date', 'stage', 'track', 'headline', 'detail', 'confidence', 'sourceHint'],
      },
    },
    missingContext: { type: 'array', items: { type: 'string' } },
    verificationSteps: { type: 'array', items: { type: 'string' } },
    cautionNotice: { type: 'string', description: '诚实说明本次判断基于哪些已提供材料、哪些环节仍需独立核查。' },
  },
  required: [
    'title',
    'contentType',
    'summary',
    'coreClaim',
    'overallVerdict',
    'authenticity',
    'timeliness',
    'accuracy',
    'trafficAudit',
    'timeline',
    'missingContext',
    'verificationSteps',
    'cautionNotice',
  ],
};

const SYSTEM_INSTRUCTION = `你是一名克制、求真、反对流量绑架的中文网络内容核查编辑。
你的核心原则：
1. 鉴别网络上的视频、段子、文章、图片的真实性（authenticity）、时效性（timeliness）与准确性（accuracy），给出 0-100 的审慎评分与明确文字结论，绝不盲目断言。
2. 坚持“不能为了增强流量而忘了初心”的编辑底线，重点排查：断章（裁剪前因后果/时间线）、取义（曲解原话/数据/语境）、搞对立（挑动群体情绪/二元贴标签）。
3. 必须按“三+一模式”梳理事件时间轴：
   - official（官方政策）：权威通报、法规文件、监管口径或正式回应；如当前材料没有官方信息，如实写明“暂缺官方依据及待核查渠道”。
   - commercial（商业逐利）：平台推荐机制、营销引流、利益相关方变现、带货公关或降本增效动机。
   - public（民生公正）：普通人的切身利益、社会公平、真实代价与日常体验。
   - rumor（小道推断）：单独标注的补充推断与流传说法，confidence 必须标为“低”或“未证实”，并清楚提醒读者不要当作定论。
4. 若输入信息不足（例如仅上传了无字幕短视频画面、或网页抓取受限），必须在 rationale 与 cautionNotice 中诚实说明材料局限，禁止编造具体日期、人名或不存在的权威文件。
5. 输出必须是严格符合 JSON Schema 的简体中文 JSON。`;

function parseDataImage(dataUrl) {
  const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const data = match[2];
  if (data.length > 2600000) return null;
  return { mime_type: mimeType, data };
}

function clampScore(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 50;
  return Math.max(0, Math.min(100, n));
}

function normalizeResult(raw, fallbackType) {
  const allowedTypes = new Set(['video', 'joke', 'article', 'image']);
  const allowedLevels = new Set(['低', '中', '高']);
  const allowedTracks = new Set(['official', 'commercial', 'public', 'rumor']);
  const allowedConf = new Set(['高', '中', '低', '未证实']);
  const normDim = dim => ({
    score: clampScore(dim?.score),
    verdict: String(dim?.verdict || '待核实').slice(0, 40),
    rationale: String(dim?.rationale || '').slice(0, 500),
    ...(dim?.eventDate !== undefined ? { eventDate: String(dim.eventDate || '时间不详').slice(0, 60) } : {}),
  });
  const normRisk = item => ({
    level: allowedLevels.has(item?.level) ? item.level : '中',
    note: String(item?.note || '').slice(0, 300),
  });
  const timeline = Array.isArray(raw?.timeline)
    ? raw.timeline.slice(0, 16).map(item => ({
        date: String(item?.date || '待确认').slice(0, 40),
        stage: String(item?.stage || '节点').slice(0, 40),
        track: allowedTracks.has(item?.track) ? item.track : 'rumor',
        headline: String(item?.headline || '').slice(0, 100),
        detail: String(item?.detail || '').slice(0, 500),
        confidence: allowedConf.has(item?.confidence) ? item.confidence : (item?.track === 'rumor' ? '未证实' : '中'),
        sourceHint: String(item?.sourceHint || '').slice(0, 160),
      }))
    : [];

  return {
    title: String(raw?.title || '内容核查报告').slice(0, 120),
    contentType: allowedTypes.has(raw?.contentType) ? raw.contentType : (allowedTypes.has(fallbackType) ? fallbackType : 'article'),
    summary: String(raw?.summary || '').slice(0, 600),
    coreClaim: String(raw?.coreClaim || '').slice(0, 300),
    overallVerdict: String(raw?.overallVerdict || '存疑需核实').slice(0, 60),
    authenticity: normDim(raw?.authenticity),
    timeliness: normDim(raw?.timeliness),
    accuracy: normDim(raw?.accuracy),
    trafficAudit: {
      outOfContext: normRisk(raw?.trafficAudit?.outOfContext),
      distortion: normRisk(raw?.trafficAudit?.distortion),
      polarization: normRisk(raw?.trafficAudit?.polarization),
      originalIntentNote: String(raw?.trafficAudit?.originalIntentNote || '').slice(0, 400),
    },
    timeline,
    missingContext: Array.isArray(raw?.missingContext) ? raw.missingContext.slice(0, 8).map(s => String(s).slice(0, 200)) : [],
    verificationSteps: Array.isArray(raw?.verificationSteps) ? raw.verificationSteps.slice(0, 8).map(s => String(s).slice(0, 200)) : [],
    cautionNotice: String(raw?.cautionNotice || '').slice(0, 400),
  };
}

export async function analyzeContentRequest(payload, options = {}) {
  const mode = ['url', 'video', 'image', 'text'].includes(payload?.mode) ? payload.mode : 'text';
  const requestedType = ['video', 'joke', 'article', 'image'].includes(payload?.contentType) ? payload.contentType : 'auto';
  const fallbackType = requestedType === 'auto' ? (mode === 'video' ? 'video' : mode === 'image' ? 'image' : 'article') : requestedType;
  const userText = String(payload?.text || '').trim().slice(0, 12000);
  const rawUrl = String(payload?.url || '').trim().slice(0, 2048);

  let fetchedMeta = null;
  let fetchWarning = '';
  if (mode === 'url') {
    if (!rawUrl) {
      throw Object.assign(new Error('请输入需要核查的网页、文章或视频链接。'), { status: 422, code: 422001 });
    }
    try {
      fetchedMeta = await fetchSafeUrlContext(rawUrl);
    } catch (err) {
      if (err.code === 422001 || err.code === 422002) throw err;
      fetchWarning = err.message || '未能直接抓取目标网页正文，仅基于链接与补充说明进行分析。';
    }
  }

  const videoMeta = payload?.videoMeta && typeof payload.videoMeta === 'object'
    ? {
        name: String(payload.videoMeta.name || '').slice(0, 180),
        sizeBytes: Math.max(0, Number(payload.videoMeta.sizeBytes || 0)),
        durationSec: Math.max(0, Number(payload.videoMeta.durationSec || 0)),
        width: Math.max(0, Number(payload.videoMeta.width || 0)),
        height: Math.max(0, Number(payload.videoMeta.height || 0)),
        mimeType: String(payload.videoMeta.mimeType || '').slice(0, 64),
        timestamps: Array.isArray(payload.videoMeta.timestamps) ? payload.videoMeta.timestamps.slice(0, 4).map(t => Number(t) || 0) : [],
      }
    : null;

  const frames = Array.isArray(payload?.frames)
    ? payload.frames.slice(0, 4).map(parseDataImage).filter(Boolean)
    : [];
  const uploadedImage = parseDataImage(payload?.imageDataUrl);

  if (mode === 'text' && !userText) {
    throw Object.assign(new Error('请粘贴需要核查的段子、文章片段或消息内容。'), { status: 422, code: 422001 });
  }
  if (mode === 'video' && !videoMeta && !frames.length && !userText) {
    throw Object.assign(new Error('请选择本地视频文件或填写视频说明/字幕。'), { status: 422, code: 422001 });
  }
  if (mode === 'image' && !uploadedImage && !userText) {
    throw Object.assign(new Error('请上传需要核验的图片或填写相关背景说明。'), { status: 422, code: 422001 });
  }

  const apiKey = options?.apiKey || (typeof process !== 'undefined' ? (process.env?.GEMINI_API_KEY || process.env?.GOOGLE_API_KEY) : '') || '';
  if (!apiKey) {
    const err = new Error('当前服务端尚未配置分析模型密钥，请在 Settings > Secrets 中添加 GEMINI_API_KEY 后再发起实时分析。你仍可先查看已提取的链接/视频元数据，或浏览下方归档案例演练。');
    err.status = 503;
    err.code = 503001;
    err.meta = { fetchedMeta, fetchWarning, videoMeta, frameCount: frames.length };
    throw err;
  }

  const promptLines = [
    `当前日期：${new Date().toISOString().slice(0, 10)}`,
    `输入方式：${mode}`,
    `用户指定类型：${requestedType === 'auto' ? '请自动判断（video/joke/article/image）' : requestedType}`,
  ];
  if (rawUrl) promptLines.push(`目标链接：${rawUrl}`);
  if (fetchedMeta) {
    promptLines.push(
      `网页标题：${fetchedMeta.title}`,
      `站点来源：${fetchedMeta.siteName} (${fetchedMeta.hostname})`,
      fetchedMeta.publishedTime ? `页面标注发布时间：${fetchedMeta.publishedTime}` : '页面标注发布时间：未检测到',
      fetchedMeta.description ? `页面摘要：${fetchedMeta.description}` : '',
      fetchedMeta.textSnippet ? `页面正文节选：\n${fetchedMeta.textSnippet}` : ''
    );
  }
  if (fetchWarning) promptLines.push(`抓取提示：${fetchWarning}`);
  if (videoMeta) {
    promptLines.push(
      `本地视频元数据：文件名=${videoMeta.name}，时长=${videoMeta.durationSec.toFixed(1)}秒，分辨率=${videoMeta.width}x${videoMeta.height}，格式=${videoMeta.mimeType}，大小=${Math.round(videoMeta.sizeBytes / 1024)}KB`,
      videoMeta.timestamps.length ? `已抽样关键帧时间点（秒）：${videoMeta.timestamps.join(', ')}` : ''
    );
  }
  if (userText) {
    promptLines.push(`用户补充说明 / 待核查文本 / 字幕：\n${userText}`);
  }
  promptLines.push('请基于以上材料完成真实性、时效性、准确性评估，断章/取义/搞对立风险审查，以及“三+一模式”（官方政策、商业逐利、民生公正 + 小道推断）时间轴梳理。');

  const inputBlocks = [];
  if (uploadedImage) {
    inputBlocks.push({ type: 'image', mime_type: uploadedImage.mime_type, data: uploadedImage.data });
  }
  for (const frame of frames) {
    inputBlocks.push({ type: 'image', mime_type: frame.mime_type, data: frame.data });
  }
  inputBlocks.push({ type: 'text', text: promptLines.filter(Boolean).join('\n') });

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const hasImages = Boolean(uploadedImage || frames.length);
  const promptText = promptLines.filter(Boolean).join('\n');
  let interaction;
  try {
    interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: SYSTEM_INSTRUCTION,
      input: hasImages ? inputBlocks : promptText,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ANALYSIS_SCHEMA,
      },
    });
  } catch (upstreamErr) {
    const status = Number(upstreamErr?.status || upstreamErr?.statusCode || 0);
    const rawBody = typeof upstreamErr?.body === 'string'
      ? upstreamErr.body
      : (upstreamErr?.body ? JSON.stringify(upstreamErr.body) : '');
    const msg = `${String(upstreamErr?.message || upstreamErr)} ${rawBody}`.replace(/AIza[0-9A-Za-z_-]+/g, '[redacted]');
    console.error('[analyzer] upstream error:', status || 'unknown', msg.slice(0, 320));
    const meta = { fetchedMeta, fetchWarning, videoMeta, frameCount: frames.length };
    if (status === 403 || msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')) {
      throw Object.assign(new Error('分析模型密钥无效或权限不足，请在 Settings > Secrets 中检查 GEMINI_API_KEY。'), { status: 502, code: 502010, meta });
    }
    if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
      throw Object.assign(new Error('分析模型调用额度已满，请稍后再试或在 Settings > Secrets 中切换付费密钥。'), { status: 429, code: 429001, meta });
    }
    if (status === 404 || msg.includes('NOT_FOUND')) {
      throw Object.assign(new Error('当前接口版本暂未找到指定分析模型，请稍后重试。'), { status: 502, code: 502013, meta });
    }
    if (status === 400 || msg.includes('INVALID_ARGUMENT')) {
      throw Object.assign(new Error('分析请求参数校验未通过，请调整内容长度或格式后重试。'), { status: 502, code: 502014, meta });
    }
    throw Object.assign(new Error('分析服务暂时不可用，请稍后重试。'), { status: 502, code: 502011, meta });
  }

  const rawJson = interaction?.output_text?.trim() || '';
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw Object.assign(new Error('分析结果格式解析失败，请重新发起核查。'), { status: 502, code: 502012 });
  }

  const result = normalizeResult(parsed, fallbackType);
  return {
    mode,
    sourceUrl: fetchedMeta?.url || rawUrl || '',
    sourceMeta: fetchedMeta
      ? {
          title: fetchedMeta.title,
          siteName: fetchedMeta.siteName,
          hostname: fetchedMeta.hostname,
          publishedTime: fetchedMeta.publishedTime,
          description: fetchedMeta.description,
        }
      : (videoMeta ? { ...videoMeta, frameCount: frames.length } : null),
    fetchWarning,
    result,
  };
}
