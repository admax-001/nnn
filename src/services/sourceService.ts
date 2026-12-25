import type { SourceCategory, SourceItem } from '@/types/source';

export const SOURCE_CATEGORY_DESC: Record<SourceCategory, string> = {
  '官方一手资料': '监管通报、政府公告、判决文书或机构正式文件',
  '当事方原始材料': '当事人发布的完整视频、小票、截图或正式声明',
  '独立媒体报道': '具有采访核实流程的媒体公开报道',
  '第三方调查资料': '检测机构报告、行业数据库或学术研究数据',
  '社交媒体内容': '微博、短视频、论坛等平台的公开讨论帖子',
  '匿名爆料': '无法验证发布者身份与一手接触程度的匿名线索',
  'AI 推断': '模型基于已有公开线索整理的待核实推测，不代表事实',
};

export function countIndependentGroups(sources: SourceItem[]): number {
  const groups = new Set<string>();
  for (const s of sources) {
    const key = (s.independentGroup || s.publisher || s.id).trim();
    if (key) groups.add(key);
  }
  return groups.size;
}

export function groupSourcesByCategory(
  sources: SourceItem[]
): Array<{ category: SourceCategory; items: SourceItem[] }> {
  const order: SourceCategory[] = [
    '官方一手资料',
    '当事方原始材料',
    '独立媒体报道',
    '第三方调查资料',
    '社交媒体内容',
    '匿名爆料',
    'AI 推断',
  ];
  const buckets = new Map<SourceCategory, SourceItem[]>();
  for (const s of sources) {
    const cur = buckets.get(s.category) || [];
    cur.push(s);
    buckets.set(s.category, cur);
  }
  return order
    .filter(cat => (buckets.get(cat)?.length || 0) > 0)
    .map(category => ({ category, items: buckets.get(category)! }));
}
