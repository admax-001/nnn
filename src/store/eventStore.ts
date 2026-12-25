import { readStorage, writeStorage } from '@/utils/storage';
import type { CommentItem } from '@/types/event';
import { nowIso } from '@/utils/date';

const KEYS = {
  follows: 'peanut-follows-v1',
  bookmarks: 'peanut-bookmarks-v1',
  history: 'peanut-history-v1',
  comments: 'peanut-comments-v1',
  readNotices: 'peanut-read-notices-v1',
};

export interface HistoryEntry {
  eventId: string;
  title: string;
  cover: string;
  viewedAt: string;
}

export function getFollows(): string[] {
  return readStorage<string[]>(KEYS.follows, ['evt-coffee-packaging', 'evt-ai-phone-update']);
}

export function toggleFollow(eventId: string): string[] {
  const cur = getFollows();
  const next = cur.includes(eventId) ? cur.filter(id => id !== eventId) : [eventId, ...cur];
  writeStorage(KEYS.follows, next);
  return next;
}

export function getBookmarks(): string[] {
  return readStorage<string[]>(KEYS.bookmarks, ['evt-subsidy-rumor']);
}

export function toggleBookmark(eventId: string): string[] {
  const cur = getBookmarks();
  const next = cur.includes(eventId) ? cur.filter(id => id !== eventId) : [eventId, ...cur];
  writeStorage(KEYS.bookmarks, next);
  return next;
}

export function getHistory(): HistoryEntry[] {
  return readStorage<HistoryEntry[]>(KEYS.history, []);
}

export function recordHistory(entry: Omit<HistoryEntry, 'viewedAt'>): HistoryEntry[] {
  const cur = getHistory().filter(item => item.eventId !== entry.eventId);
  const next = [{ ...entry, viewedAt: nowIso() }, ...cur].slice(0, 40);
  writeStorage(KEYS.history, next);
  return next;
}

export function clearHistory(): void {
  writeStorage(KEYS.history, []);
}

export function getCommentsMap(): Record<string, CommentItem[]> {
  return readStorage<Record<string, CommentItem[]>>(KEYS.comments, {
    'evt-coffee-packaging': [
      {
        id: 'c1',
        author: '慢慢喝美式',
        createdAt: '2026-12-25 12:18',
        content: '希望品牌能直接把同批次留样检测放出来，大家其实更容易接受透明解释。',
        likes: 18,
      },
    ],
    'evt-video-cut': [
      {
        id: 'c2',
        author: '先看完整版',
        createdAt: '2026-12-25 10:42',
        content: '看到只有十几秒直接吵起来的剪辑，还是先等完整录像和属地通报吧。',
        likes: 27,
      },
    ],
  });
}

export function addComment(eventId: string, author: string, content: string): CommentItem[] {
  const map = getCommentsMap();
  const list = map[eventId] || [];
  const nextItem: CommentItem = {
    id: `c-${Date.now().toString(36)}`,
    author: author.trim() || '花生用户',
    createdAt: nowIso(),
    content: content.trim(),
    likes: 0,
  };
  const nextList = [nextItem, ...list];
  map[eventId] = nextList;
  writeStorage(KEYS.comments, map);
  return nextList;
}

export function getUserAllComments(): Array<CommentItem & { eventId: string }> {
  const map = getCommentsMap();
  const out: Array<CommentItem & { eventId: string }> = [];
  for (const [eventId, list] of Object.entries(map)) {
    for (const c of list) {
      out.push({ ...c, eventId });
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
