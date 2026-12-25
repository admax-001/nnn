import { readStorage, writeStorage } from '@/utils/storage';

export interface UserProfile {
  nickname: string;
  bio: string;
  avatarText: string;
  showMockBanner: boolean;
  defaultFeedSort: 'recommended' | 'latest' | 'heat';
}

const KEY = 'peanut-user-profile-v1';

const DEFAULT_PROFILE: UserProfile = {
  nickname: '理性吃瓜观察员',
  bio: '先看时间线与证据，再决定要不要表达态度。',
  avatarText: '花',
  showMockBanner: true,
  defaultFeedSort: 'recommended',
};

export function getUserProfile(): UserProfile {
  return { ...DEFAULT_PROFILE, ...readStorage<Partial<UserProfile>>(KEY, {}) };
}

export function saveUserProfile(patch: Partial<UserProfile>): UserProfile {
  const next = { ...getUserProfile(), ...patch };
  writeStorage(KEY, next);
  return next;
}
