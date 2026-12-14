/**
 * [INPUT]: 依赖 update-source.ts 单一公网请求边界与注入的 fetch 桩。
 * [OUTPUT]: 验证无凭据限时请求、响应形状与限流分类。
 * [POS]: 更新网络合同；宿主 CSP/实际公网连通性需在 Desktop 独立验收。
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadReleaseTags } from '../src/client/update-source.ts';

test('自动版本探测只访问固定公共 tags URL，不发送凭据', async () => {
  const tags = [{ name: 'v0.1.0', commit: { sha: 'a'.repeat(40) } }];
  const actual = await loadReleaseTags(async (url, options) => {
    assert.equal(url, 'https://api.github.com/repos/daftAI2026/PDSH/tags?per_page=100');
    assert.equal(options?.credentials, 'omit');
    assert.equal(options?.cache, 'no-store');
    assert.ok(options?.signal instanceof AbortSignal);
    return { ok: true, async json() { return tags; } } as Response;
  });
  assert.deepEqual(actual, tags);
});

test('网络失败或非数组响应不能假装最新', async () => {
  await assert.rejects(loadReleaseTags(async () => ({ ok: false } as Response)));
  await assert.rejects(loadReleaseTags(async () => ({ ok: true, async json() { return {}; } } as Response)));
});

test('429 或明确耗尽配额的 403 才提示限流，其他拒绝不猜测原因', async () => {
  for (const [status, remaining, limited] of [[429, null, true], [403, '0', true], [403, null, false], [500, '0', false]] as const) {
    const headers = new Headers();
    if (remaining) headers.set('x-ratelimit-remaining', remaining);
    await assert.rejects(loadReleaseTags(async () => new Response(null, { status, headers })),
      error => (error instanceof Error && error.name === 'ReleaseRateLimitError') === limited);
  }
});
