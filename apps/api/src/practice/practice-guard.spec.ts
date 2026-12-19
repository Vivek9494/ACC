import { practiceTargetRefusal } from './practice-guard';

describe('practiceTargetRefusal', () => {
  it('allows local Postgres and Redis', () => {
    expect(
      practiceTargetRefusal(
        'DATABASE_URL',
        'postgresql://acc:acc@localhost:5435/acc_practice',
        'development',
      ),
    ).toBeNull();
    expect(practiceTargetRefusal('REDIS_URL', 'redis://127.0.0.1:6380/1', undefined)).toBeNull();
  });

  it('refuses Railway, remote hosts, missing URLs and production', () => {
    expect(
      practiceTargetRefusal(
        'DATABASE_URL',
        'postgresql://u:p@hayabusa.proxy.rlwy.net:1234/railway',
        'development',
      ),
    ).toMatch(/Railway/);
    expect(
      practiceTargetRefusal('DATABASE_URL', 'postgresql://u:p@db.example.com/acc', 'development'),
    ).toMatch(/not local/);
    expect(practiceTargetRefusal('DATABASE_URL', undefined, 'development')).toMatch(/not set/);
    expect(
      practiceTargetRefusal(
        'DATABASE_URL',
        'postgresql://acc:acc@localhost:5435/acc_practice',
        'production',
      ),
    ).toMatch(/production/);
  });
});
