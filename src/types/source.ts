export type SourceCategory =
  | '官方一手资料'
  | '当事方原始材料'
  | '独立媒体报道'
  | '第三方调查资料'
  | '社交媒体内容'
  | '匿名爆料'
  | 'AI 推断';

export interface SourceItem {
  id: string;
  title: string;
  publisher: string;
  category: SourceCategory;
  url?: string;
  publishedAt: string;
  fetchedAt: string;
  verifiedAt: string;
  independentGroup: string;
  note?: string;
}

export type StakeholderRole =
  | '官方或监管机构'
  | '涉事主体'
  | '相关当事方'
  | '媒体报道'
  | '行业观察者'
  | '普通网友';

export interface StakeholderView {
  id: string;
  role: StakeholderRole;
  name: string;
  stance: string;
  publishedAt: string;
  sourceNote: string;
  sourceUrl?: string;
}
