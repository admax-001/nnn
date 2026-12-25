import { MOCK_EVENTS } from '@/data/mockEvents';
import type { EventCategory, EventStatus, HotEvent } from '@/types/event';
import type { VerificationStatus } from '@/types/analysis';

/**
 * 预留后端接口地址，方便后续完整接入数据库、消息采集与多端同步。
 */
export const PEANUT_API_ENDPOINTS = {
  events: '/api/v1/analyses',
  analyze: '/api/v1/analyze',
  analysisDetail: (id: number | string) => `/api/v1/analyses/${id}`,
  posts: '/api/v1/posts?page_size=20',
};

interface ServerAnalysisRow {
  id: number;
  mode: string;
  contentType?: string;
  sourceUrl?: string;
  title?: string;
  summary?: string;
  overallVerdict?: string;
  authScore?: number;
  timeScore?: number;
  accScore?: number;
  createdAt?: string;
}

interface ServerAnalysisDetail {
  id: number;
  mode: string;
  sourceUrl?: string;
  createdAt?: string;
  result?: {
    title?: string;
    summary?: string;
    contentType?: string;
    overallVerdict?: string;
    authenticity?: { score?: number; summary?: string };
    timeliness?: { score?: number; summary?: string };
    accuracy?: { score?: number; summary?: string };
    timeline?: Array<{
      stage?: string;
      time?: string;
      detail?: string;
      angle?: string;
      credibility?: string;
    }>;
    riskFlags?: string[];
  };
}

function mapVerdictToEventStatus(verdict?: string): EventStatus {
  const v = verdict || '';
  if (v.includes('可靠') || v.includes('属实') && !v.includes('部分')) return '事件已基本明朗';
  if (v.includes('部分')) return '部分信息已核实';
  if (v.includes('冲突') || v.includes('存疑') || v.includes('断章')) return '多方说法不一致';
  if (v.includes('不实') || v.includes('谣言')) return '暂无可靠证据';
  return '持续发展中';
}

function mapVerdictToClaimStatus(verdict?: string): VerificationStatus {
  const v = verdict || '';
  if (v.includes('可靠') || v.includes('证实')) return '已有权威来源证实';
  if (v.includes('部分')) return '部分属实';
  if (v.includes('冲突') || v.includes('争议')) return '多方说法存在冲突';
  if (v.includes('不实') || v.includes('谣言')) return '已被可靠证据否定';
  if (v.includes('不足')) return '证据不足';
  return '暂时无法判断';
}

function mapServerRowToEvent(row: ServerAnalysisRow): HotEvent {
  const coverPool = [
    '/assets/covers/video-cut.jpg',
    '/assets/covers/article-promo.jpg',
    '/assets/covers/joke-rumor.jpg',
    '/assets/covers/useful-question.jpg',
  ];
  const cover = coverPool[Math.abs(row.id) % coverPool.length];
  const avgScore = Math.round(
    ((Number(row.authScore) || 0) + (Number(row.timeScore) || 0) + (Number(row.accScore) || 0)) / 3
  );
  const created = row.createdAt || new Date().toISOString();
  const verdict = row.overallVerdict || '暂无法判断';

  return {
    id: `srv-${row.id}`,
    title: row.title || `核查记录 #${row.id}`,
    summary: row.summary || '来自本站后端真实核查归档的分析记录，点击查看完整详情。',
    cover,
    coverAspect: '4/3',
    category: '社会',
    isHotGossip: true,
    tags: ['真实归档', row.contentType || row.mode || '核查'],
    firstPublicAt: created.slice(0, 16).replace('T', ' '),
    updatedAt: created.slice(0, 16).replace('T', ' '),
    status: mapVerdictToEventStatus(verdict),
    sourceCount: row.sourceUrl ? 2 : 1,
    followCount: 0,
    commentCount: 0,
    heatScore: Math.max(40, Math.min(92, avgScore || 60)),
    completeness: Math.max(30, Math.min(100, avgScore || 50)),
    isMock: false,
    sourceKind: 'analysis',
    analysisId: row.id,
    subjects: ['用户提交待核查内容'],
    mainDisputes: ['真实性核验', '时效性判断', '表达准确性'],
    overviewNarrative: row.summary || '该条记录来自本站已保存的核查任务。',
    whyViral: '由用户主动提交至花生核查工作台生成。',
    knownFacts: [`综合评估：${verdict}`],
    stillUnconfirmed: ['点击查看详情或补充更多一手来源进行交叉核验。'],
    timeline: [
      {
        id: `srv-${row.id}-t1`,
        stage: '提交并归档核查',
        timeLabel: created.slice(0, 16).replace('T', ' '),
        timeKind: '内容首次发布时间',
        description: row.summary || '已完成基础分析归档。',
        sourceName: '花生核查记录',
        sourcePublishedAt: created.slice(0, 16).replace('T', ' '),
        sourceUrl: row.sourceUrl || undefined,
        evidenceNote: `真实性 ${row.authScore ?? '-'} · 时效性 ${row.timeScore ?? '-'} · 准确性 ${row.accScore ?? '-'}`,
        credibility: avgScore >= 75 ? '高' : avgScore >= 50 ? '中' : '待核实',
      },
    ],
    analysis: {
      officialPolicy: {
        summary: '可在加载完整服务器报告后查看官方政策与规则视角拆解。',
        points: [],
        confirmedFacts: [`当前综合状态：${verdict}`],
        openQuestions: ['是否有更多权威原始出处可补充？'],
      },
      commercialInterest: {
        summary: '需结合内容发布平台、商业诉求与传播路径继续核查。',
        points: [],
        factVsSpeculationNote: '尚未证实的动机仅作为观察假设保留。',
      },
      publicJustice: {
        summary: '关注该内容是否影响公共利益、消费者权益或群体认知。',
        points: [],
        longTermImpact: '避免情绪化传播与断章取义。',
      },
      rumorInference: {
        notice: '推测，尚未证实。未经一手材料证实的推断仅供核查思路参考。',
        items: [],
      },
    },
    verifications: [
      {
        id: `srv-${row.id}-v1`,
        originalClaim: row.title || '提交内容核心表述',
        status: mapVerdictToClaimStatus(verdict),
        evidence: row.summary || '见完整核查记录。',
        source: row.sourceUrl || '用户提交材料',
        analysis: `真实性 ${row.authScore ?? '-'} / 时效性 ${row.timeScore ?? '-'} / 准确性 ${row.accScore ?? '-'}`,
        conclusion: verdict,
      },
    ],
    stakeholders: [],
    sources: row.sourceUrl
      ? [
          {
            id: `srv-${row.id}-s1`,
            title: row.title || '用户提交原始链接',
            publisher: '外部链接',
            category: '社交媒体内容',
            url: row.sourceUrl,
            publishedAt: '时间待核实',
            fetchedAt: created.slice(0, 16).replace('T', ' '),
            verifiedAt: created.slice(0, 16).replace('T', ' '),
            independentGroup: 'submitted',
          },
        ]
      : [],
    updates: [
      {
        id: `srv-${row.id}-u1`,
        updatedAt: created.slice(0, 16).replace('T', ' '),
        headline: '生成核查归档记录',
        publisher: '花生分析服务',
        verified: false,
        relationToPrevious: '首次记录',
      },
    ],
  };
}

export async function fetchAllEvents(): Promise<HotEvent[]> {
  let serverEvents: HotEvent[] = [];
  try {
    const res = await fetch(PEANUT_API_ENDPOINTS.events, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const json = await res.json();
      const items = Array.isArray(json?.data?.items) ? (json.data.items as ServerAnalysisRow[]) : [];
      serverEvents = items.map(mapServerRowToEvent);
    }
  } catch {
    // 离线或无后端时保持优雅降级，仅展示明确标注的示例数据
  }
  return [...serverEvents, ...MOCK_EVENTS];
}

export async function hydrateServerEventDetail(event: HotEvent): Promise<HotEvent> {
  if (!event.analysisId) return event;
  try {
    const res = await fetch(PEANUT_API_ENDPOINTS.analysisDetail(event.analysisId), {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return event;
    const json = await res.json();
    const detail = json?.data as ServerAnalysisDetail | undefined;
    const r = detail?.result;
    if (!r) return event;

    const timelineNodes = Array.isArray(r.timeline) && r.timeline.length > 0
      ? r.timeline.map((item, idx) => ({
          id: `${event.id}-st-${idx}`,
          stage: item.stage || `阶段 ${idx + 1}`,
          timeLabel: item.time || '时间待核实',
          timeKind: '时间待核实' as const,
          description: item.detail || '',
          sourceName: item.angle || '核查时间轴节点',
          sourcePublishedAt: item.time || '时间待核实',
          evidenceNote: '来自后端核查分析输出',
          credibility: (item.credibility === '高' || item.credibility === '中' ? item.credibility : '待核实') as '高' | '中' | '待核实',
        }))
      : event.timeline;

    return {
      ...event,
      title: r.title || event.title,
      summary: r.summary || event.summary,
      overviewNarrative: r.summary || event.overviewNarrative,
      timeline: timelineNodes,
      knownFacts: [
        r.authenticity?.summary ? `真实性：${r.authenticity.summary}` : '',
        r.timeliness?.summary ? `时效性：${r.timeliness.summary}` : '',
        r.accuracy?.summary ? `准确性：${r.accuracy.summary}` : '',
      ].filter(Boolean),
      stillUnconfirmed: Array.isArray(r.riskFlags) && r.riskFlags.length > 0 ? r.riskFlags : event.stillUnconfirmed,
    };
  } catch {
    return event;
  }
}

export function filterAndSortEvents(
  events: HotEvent[],
  options: {
    category?: EventCategory;
    query?: string;
    status?: EventStatus | '全部';
    sort?: 'recommended' | 'latest' | 'heat';
  }
): HotEvent[] {
  const { category = '推荐', query = '', status = '全部', sort = 'recommended' } = options;
  const q = query.trim().toLowerCase();

  const filtered = events.filter(evt => {
    if (category === '正在吃瓜' && !evt.isHotGossip) return false;
    if (category !== '推荐' && category !== '正在吃瓜' && evt.category !== category) return false;
    if (status !== '全部' && evt.status !== status) return false;
    if (q) {
      const hay = [
        evt.title,
        evt.summary,
        evt.category,
        evt.status,
        ...evt.tags,
        ...evt.subjects,
        ...evt.mainDisputes,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (sort === 'latest') {
    sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } else if (sort === 'heat') {
    sorted.sort((a, b) => b.heatScore - a.heatScore);
  } else {
    sorted.sort((a, b) => {
      if (a.isMock !== b.isMock) return a.isMock ? 1 : -1;
      const scoreA = a.heatScore * 0.65 + a.completeness * 0.35;
      const scoreB = b.heatScore * 0.65 + b.completeness * 0.35;
      return scoreB - scoreA;
    });
  }
  return sorted;
}

export function getRelatedEvents(current: HotEvent, all: HotEvent[], limit = 3): HotEvent[] {
  return all
    .filter(e => e.id !== current.id)
    .sort((a, b) => {
      const sameCatA = a.category === current.category ? 1 : 0;
      const sameCatB = b.category === current.category ? 1 : 0;
      if (sameCatA !== sameCatB) return sameCatB - sameCatA;
      return b.heatScore - a.heatScore;
    })
    .slice(0, limit);
}

export function getCategories(): EventCategory[] {
  return ['推荐', '正在吃瓜', '社会', '娱乐', '财经', '民生', '科技', '国际'];
}

export function getEventStatuses(): EventStatus[] {
  return [
    '持续发展中',
    '已有官方回应',
    '多方说法不一致',
    '部分信息已核实',
    '暂无可靠证据',
    '事件已基本明朗',
  ];
}
