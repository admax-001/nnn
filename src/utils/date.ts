export function formatShortTime(input?: string): string {
  if (!input) return '时间待核实';
  if (input.includes('待核实') || input.includes('不详') || input.includes('示例')) return input;
  const parsed = new Date(input.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return input.slice(0, 16);
  const diffMs = Date.now() - parsed.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin >= 0 && diffMin < 2) return '刚刚';
  if (diffMin >= 2 && diffMin < 60) return `${diffMin} 分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour >= 1 && diffHour < 24) return `${diffHour} 小时前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay >= 1 && diffDay < 7) return `${diffDay} 天前`;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
}

export function formatFullDateTime(input?: string): string {
  if (!input) return '时间待核实';
  const parsed = new Date(input.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return input;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function nowIso(): string {
  return new Date().toISOString();
}
