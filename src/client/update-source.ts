/**
 * [INPUT]: 依赖 GitHub 公开 tags API 与浏览器 fetch；不发送凭据、不读取用户 profile。
 * [OUTPUT]: 提供固定仓库和 ReleaseTag。loadReleaseTags 用 ReleaseRateLimitError 标记限流。
 * [POS]: Client 更新来源适配器；更新决策不直接发请求，失败不携带响应正文。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
export interface ReleaseTag { name: string; commit: { sha: string } }

export const REPOSITORY = 'daftAI2026/PDSH';
const TAGS_URL = `https://api.github.com/repos/${REPOSITORY}/tags?per_page=100`;
const TAGS_TIMEOUT_MS = 15_000;

export class ReleaseRateLimitError extends Error {
  override name = 'ReleaseRateLimitError';
}

export async function loadReleaseTags(request: typeof fetch = fetch): Promise<ReleaseTag[]> {
  const response = await request(TAGS_URL, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(TAGS_TIMEOUT_MS), headers: { Accept: 'application/vnd.github+json' } });
  if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
    throw new ReleaseRateLimitError();
  }
  if (!response.ok) throw new Error('release tag request failed');
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error('release tags invalid');
  return data as ReleaseTag[];
}
