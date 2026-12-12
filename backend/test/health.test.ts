import { describe, expect, it } from 'vitest';
import { api } from './helpers';

describe('/api/health', () => {
  it('reports the database and is never cached', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it("isn't rate limited, so an uptime pinger can't use up anyone's quota", async () => {
    const res = await api().get('/api/health');
    expect(res.headers['ratelimit-policy']).toBeUndefined();
    const other = await api().get('/api/meta');
    expect(other.headers['ratelimit-policy']).toBeDefined();
  });

  it('answers HEAD requests too (some pingers use them)', async () => {
    expect((await api().head('/api/health')).status).toBe(200);
  });
});
