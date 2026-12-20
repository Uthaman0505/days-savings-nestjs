import { ConfigService } from '@nestjs/config';
import { isAllowedLunoGetPath, LUNO_GET_PATHS } from './luno.constants';
import { LunoConfigService } from './luno-config.service';

function config(env: Record<string, string>): LunoConfigService {
  return new LunoConfigService({
    get: (key: string) => env[key],
  } as ConfigService);
}

describe('LunoConfigService', () => {
  it('builds HTTP Basic Auth from key id and secret', () => {
    const service = config({
      LUNO_ENABLED: 'true',
      LUNO_API_KEY_ID: 'key-id',
      LUNO_API_KEY_SECRET: 'key-secret',
    });
    const header = service.basicAuthHeader();
    expect(header.startsWith('Basic ')).toBe(true);
    const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
    expect(decoded).toBe('key-id:key-secret');
  });

  it('fails startup when Luno is enabled without credentials', () => {
    const service = config({ LUNO_ENABLED: 'true' });
    expect(() => service.onModuleInit()).toThrow(/credentials are missing/);
  });

  it('does not require credentials when Luno is disabled', () => {
    const service = config({ LUNO_ENABLED: 'false' });
    expect(() => service.onModuleInit()).not.toThrow();
    expect(service.enabled).toBe(false);
  });

  it('auto-enables when credentials are present and LUNO_ENABLED is unset', () => {
    const service = config({
      LUNO_API_KEY_ID: 'key-id',
      LUNO_API_KEY_SECRET: 'key-secret',
    });
    expect(service.enabled).toBe(true);
    expect(() => service.onModuleInit()).not.toThrow();
  });

  it('stays disabled when LUNO_ENABLED=false even if credentials exist', () => {
    const service = config({
      LUNO_ENABLED: 'false',
      LUNO_API_KEY_ID: 'key-id',
      LUNO_API_KEY_SECRET: 'key-secret',
    });
    expect(service.enabled).toBe(false);
  });

  it('defaults harvest minimum to RM5 and estimated sell fee to 0', () => {
    const service = config({ LUNO_ENABLED: 'false' });
    expect(service.minHarvestMyr).toBe('5');
    expect(service.estimatedSellFeeMyr).toBe('0');
  });

  it('treats a missing or blank owner id as unset', () => {
    expect(config({ LUNO_ENABLED: 'false' }).portfolioOwnerUserId).toBeNull();
    expect(
      config({
        LUNO_ENABLED: 'false',
        LUNO_ACCOUNT_OWNER_USER_ID: '   ',
      }).portfolioOwnerUserId,
    ).toBeNull();
  });

  it('reads the configured owner id without exposing it through other getters', () => {
    const service = config({
      LUNO_ENABLED: 'false',
      LUNO_ACCOUNT_OWNER_USER_ID: ' owner-1 ',
    });
    expect(service.portfolioOwnerUserId).toBe('owner-1');
  });
});

describe('isAllowedLunoGetPath', () => {
  it('allows official read-only endpoints and account transactions', () => {
    expect(isAllowedLunoGetPath(`${LUNO_GET_PATHS.ticker}?pair=XBTMYR`)).toBe(
      true,
    );
    expect(
      isAllowedLunoGetPath(
        `${LUNO_GET_PATHS.candles}?pair=XBTMYR&since=1&duration=3600`,
      ),
    ).toBe(true);
    expect(isAllowedLunoGetPath(LUNO_GET_PATHS.balances)).toBe(true);
    expect(isAllowedLunoGetPath(LUNO_GET_PATHS.orders)).toBe(true);
    expect(isAllowedLunoGetPath(`${LUNO_GET_PATHS.trades}?pair=XBTMYR`)).toBe(
      true,
    );
    expect(isAllowedLunoGetPath(LUNO_GET_PATHS.withdrawals)).toBe(true);
    expect(
      isAllowedLunoGetPath(`${LUNO_GET_PATHS.transfers}?account_id=1`),
    ).toBe(true);
    expect(isAllowedLunoGetPath('/api/1/accounts/123/transactions')).toBe(true);
  });

  it('rejects write and unknown Luno paths', () => {
    expect(isAllowedLunoGetPath('/api/1/postorder')).toBe(false);
    expect(isAllowedLunoGetPath('/api/1/marketorder')).toBe(false);
    expect(isAllowedLunoGetPath('/api/1/send')).toBe(false);
    expect(isAllowedLunoGetPath('/api/1/withdrawals/123')).toBe(false);
  });
});
