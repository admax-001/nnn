export type EventCategory =
  | '推荐'
  | '正在吃瓜'
  | '社会'
  | '娱乐'
  | '财经'
  | '民生'
  | '科技'
  | '国际';

export type EventStatus =
  | '持续发展中'
  | '已有官方回应'
  | '多方说法不一致'
  | '部分信息已核实'
  | '暂无可靠证据'
  | '事件已基本明朗';

export type TimeKind =
  | '事件实际发生时间'
  | '内容首次发布时间'
  | '媒体报道时间'
  | '官方回应时间'
  | '时间待核实';

export interface TimelineNode {
  id: string;
  stage: string;
  timeLabel: string;
  timeKind: TimeKind;
  description: string;
  sourceName: string;
  sourcePublishedAt: string;
  sourceUrl?: string;
  evidenceNote: string;
  credibility: '高' | '中' | '待核实';
}

export interface EventUpdateItem {
  id: string;
  updatedAt: string;
  headline: string;
  publisher: string;
  sourceUrl?: string;
  verified: boolean;
  relationToPrevious: string;
  revisionReason?: string;
}

export interface CommentItem {
  id: string;
  author: string;
  createdAt: string;
  content: string;
  likes: number;
}

export interface HotEvent {
  id: string;
  title: string;
  summary: string;
  cover: string;
  coverAspect: '4/3' | '3/4' | '1/1';
  category: Exclude<EventCategory, '推荐' | '正在吃瓜'>;
  isHotGossip: boolean;
  tags: string[];
  firstPublicAt: string;
  updatedAt: string;
  status: EventStatus;
  sourceCount: number;
  followCount: number;
  commentCount: number;
  heatScore: number;
  completeness: number; // 0-100 信息完整度
  isMock: boolean; // 明确标注是否为示例数据
  sourceKind?: 'sample' | 'analysis' | 'post';
  analysisId?: number;
  blogSlug?: string;
  subjects: string[];
  mainDisputes: string[];
  overviewNarrative: string;
  whyViral: string;
  knownFacts: string[];
  stillUnconfirmed: string[];
  timeline: TimelineNode[];
  analysis: import('./analysis').ThreePlusOneAnalysis;
  verifications: import('./analysis').VerificationClaim[];
  stakeholders: import('./source').StakeholderView[];
  sources: import('./source').SourceItem[];
  updates: EventUpdateItem[];
}
