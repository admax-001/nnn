import type { VerificationStatus } from '@/types/analysis';
import type { EventStatus } from '@/types/event';

export interface StatusMeta {
  label: string;
  tone: 'verified' | 'doubt' | 'unverified';
  fg: string;
  bg: string;
  desc: string;
}

export const VERIFICATION_META: Record<VerificationStatus, StatusMeta> = {
  '已有可靠证据支持': {
    label: '已有可靠证据支持',
    tone: 'verified',
    fg: '#1E7A50',
    bg: '#EEF8F2',
    desc: '存在可核验的原始材料或独立信源交叉印证。',
  },
  '已有权威来源证实': {
    label: '已有权威来源证实',
    tone: 'verified',
    fg: '#1E7A50',
    bg: '#EEF8F2',
    desc: '已由官方通报、监管公告或当事人公开文件明确确认。',
  },
  '部分属实': {
    label: '部分属实',
    tone: 'doubt',
    fg: '#B85D0E',
    bg: '#FFF6EB',
    desc: '核心画面或部分事实存在，但细节、语境或结论有夸大或缺失。',
  },
  '多方说法存在冲突': {
    label: '多方说法存在冲突',
    tone: 'doubt',
    fg: '#B85D0E',
    bg: '#FFF6EB',
    desc: '不同当事方或来源给出了相互矛盾的陈述，需继续核实。',
  },
  '证据不足': {
    label: '证据不足',
    tone: 'unverified',
    fg: '#666B73',
    bg: '#F3F4F6',
    desc: '当前公开材料尚不足以支撑确定结论。',
  },
  '已被可靠证据否定': {
    label: '已被可靠证据否定',
    tone: 'doubt',
    fg: '#B91C1C',
    bg: '#FEF2F2',
    desc: '已被原始数据、官方说明或独立查证直接推翻。',
  },
  '暂时无法判断': {
    label: '暂时无法判断',
    tone: 'unverified',
    fg: '#666B73',
    bg: '#F3F4F6',
    desc: '缺乏可追溯的一手信息，暂不作倾向性判断。',
  },
};

export const EVENT_STATUS_META: Record<EventStatus, StatusMeta> = {
  '事件已基本明朗': {
    label: '事件已基本明朗',
    tone: 'verified',
    fg: '#1E7A50',
    bg: '#EEF8F2',
    desc: '关键事实与主要时间线已有较完整印证。',
  },
  '部分信息已核实': {
    label: '部分信息已核实',
    tone: 'verified',
    fg: '#1E7A50',
    bg: '#EEF8F2',
    desc: '部分节点已获证实，仍有核心细节待确认。',
  },
  '已有官方回应': {
    label: '已有官方回应',
    tone: 'verified',
    fg: '#1E7A50',
    bg: '#EEF8F2',
    desc: '相关机构或主管单位已发布正式声明，仍需结合后续进展观察。',
  },
  '多方说法不一致': {
    label: '多方说法不一致',
    tone: 'doubt',
    fg: '#B85D0E',
    bg: '#FFF6EB',
    desc: '不同信源或当事方存在明显分歧，请勿急于站队。',
  },
  '持续发展中': {
    label: '持续发展中',
    tone: 'doubt',
    fg: '#B85D0E',
    bg: '#FFF6EB',
    desc: '事件仍在发酵，新信息可能随时修正现有认知。',
  },
  '暂无可靠证据': {
    label: '暂无可靠证据',
    tone: 'unverified',
    fg: '#666B73',
    bg: '#F3F4F6',
    desc: '暂未检索到可独立核验的一手信源。',
  },
};

export function getVerificationMeta(status: VerificationStatus): StatusMeta {
  return VERIFICATION_META[status] || VERIFICATION_META['暂时无法判断'];
}

export function getEventStatusMeta(status: EventStatus): StatusMeta {
  return EVENT_STATUS_META[status] || EVENT_STATUS_META['持续发展中'];
}
