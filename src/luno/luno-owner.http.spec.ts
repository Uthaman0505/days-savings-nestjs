import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtStrategy } from '../auth/jwt.strategy';
import { UserService } from '../user/user.service';
import { LunoApiService } from './luno-api.service';
import { LunoBtcAccountingService } from './luno-btc-accounting.service';
import { LunoBtcBudgetService } from './luno-btc-budget.service';
import { LunoBtcDecisionService } from './luno-btc-decision.service';
import { LunoBtcExternalRiskService } from './luno-btc-external-risk.service';
import { LunoBtcHarvestService } from './luno-btc-harvest.service';
import { LunoBtcMarketService } from './luno-btc-market.service';
import { LunoConfigService } from './luno-config.service';
import { LunoHealthService } from './luno-health.service';
import { LunoOwnerGuard } from './luno-owner.guard';
import { LunoSyncService } from './luno-sync.service';
import { LunoController } from './luno.controller';

const JWT_SECRET = 'luno-owner-http-test-secret';
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_ID = '22222222-2222-4222-8222-222222222222';

const PRIVATE_ROUTES: Array<{
  method: 'get' | 'post' | 'patch';
  path: string;
}> = [
  { method: 'get', path: '/luno/health' },
  { method: 'post', path: '/luno/sync' },
  { method: 'get', path: '/luno/btc/portfolio' },
  { method: 'get', path: '/luno/btc/accounting-details' },
  { method: 'post', path: '/luno/btc/rebuild-accounting' },
  { method: 'get', path: '/luno/btc/budget/current' },
  { method: 'post', path: '/luno/btc/budget/current' },
  { method: 'patch', path: '/luno/btc/budget/current' },
  { method: 'get', path: '/luno/btc/budget/history' },
  { method: 'get', path: '/luno/btc/money-buckets' },
  { method: 'post', path: '/luno/btc/money-buckets/allocate' },
  { method: 'get', path: '/luno/btc/strategy-context' },
  { method: 'get', path: '/luno/btc/decision/current' },
  { method: 'get', path: '/luno/btc/decision/history' },
  { method: 'post', path: '/luno/btc/decision/recalculate' },
  { method: 'get', path: '/luno/btc/harvest/current' },
  { method: 'get', path: '/luno/btc/harvest/history' },
  { method: 'get', path: '/luno/btc/harvest/settings' },
  { method: 'patch', path: '/luno/btc/harvest/settings' },
  { method: 'post', path: '/luno/btc/harvest/recalculate' },
  { method: 'get', path: '/luno/btc/market-context' },
  { method: 'get', path: '/luno/btc/decision/final' },
  { method: 'get', path: '/luno/btc/external-risk' },
  { method: 'get', path: '/luno/btc/external-risk/events' },
  { method: 'post', path: '/luno/btc/external-risk/sync' },
  { method: 'post', path: '/luno/btc/external-risk/recalculate' },
  { method: 'post', path: '/luno/btc/market-context/recalculate' },
  { method: 'post', path: '/luno/btc/market-data/sync' },
];

function userRecord(id: string) {
  return {
    id,
    email: `${id}@example.com`,
    displayName: null,
    avatarUrl: null,
    avatarKey: null,
    roles: { roles: ['USER'] },
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
}

async function createApp(ownerUserId: string | undefined): Promise<{
  app: INestApplication<App>;
  jwt: JwtService;
}> {
  process.env.JWT_SECRET = JWT_SECRET;
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({
            JWT_SECRET,
            LUNO_ACCOUNT_OWNER_USER_ID: ownerUserId,
            LUNO_ENABLED: 'false',
          }),
        ],
      }),
      PassportModule.register({ defaultStrategy: 'jwt' }),
      JwtModule.register({ secret: JWT_SECRET }),
    ],
    controllers: [LunoController],
    providers: [
      JwtStrategy,
      LunoConfigService,
      LunoOwnerGuard,
      {
        provide: UserService,
        useValue: {
          findById: jest.fn(async (id: string) =>
            id === OWNER_ID || id === OTHER_ID ? userRecord(id) : null,
          ),
        },
      },
      {
        provide: LunoHealthService,
        useValue: {
          getHealth: jest.fn(async () => ({
            connected: true,
            enabled: false,
            lastSyncAt: null,
            lastSyncStatus: null,
            btcAccountFound: false,
            myrAccountFound: false,
            btcBalance: null,
            myrBalance: null,
            myrAvailableBalance: null,
            marketPair: 'XBTMYR',
            lastTradePrice: '100.00',
            transactionsSynced: 0,
            ordersSynced: 0,
            withdrawalsSynced: 0,
            transfersSynced: 0,
            errors: [],
          })),
        },
      },
      {
        provide: LunoApiService,
        useValue: {
          getBtcMyrMarketPrice: jest.fn(async () => ({
            pair: 'XBTMYR',
            last_trade: '100.00',
            bid: '99.00',
            ask: '101.00',
            timestamp: 1,
          })),
        },
      },
      {
        provide: LunoSyncService,
        useValue: {
          runSync: jest.fn(async () => ({
            status: 'SUCCESS',
            startedAt: '2026-09-19T00:00:00.000Z',
            finishedAt: '2026-09-19T00:00:01.000Z',
            btcAccountId: 'btc-1',
            myrAccountId: 'myr-1',
            accountsUpserted: 0,
            transactionsUpserted: 0,
            ordersUpserted: 0,
            withdrawalsUpserted: 0,
            transfersUpserted: 0,
            errors: [],
          })),
        },
      },
      {
        provide: LunoBtcAccountingService,
        useValue: {
          getPortfolio: jest.fn(async () => ({})),
          toUserPortfolio: jest.fn(() => ({ status: 'READY' })),
          getAccountingDetails: jest.fn(async () => ({ ok: true })),
          rebuildBtcAccounting: jest.fn(async () => ({ portfolio: {} })),
        },
      },
      {
        provide: LunoBtcBudgetService,
        useValue: {
          getCurrentBudget: jest.fn(async () => ({ ok: true })),
          upsertCurrentBudget: jest.fn(async () => ({ ok: true })),
          patchCurrentBudget: jest.fn(async () => ({ ok: true })),
          getBudgetHistory: jest.fn(async () => []),
          getMoneyBuckets: jest.fn(async () => []),
          allocateMoneyBucket: jest.fn(async () => ({ ok: true })),
          getStrategyContext: jest.fn(async () => ({ ok: true })),
        },
      },
      {
        provide: LunoBtcDecisionService,
        useValue: {
          getCurrentDecision: jest.fn(async () => ({ action: 'WAIT' })),
          getDecisionHistory: jest.fn(async () => []),
          recalculateCurrentBtcDecision: jest.fn(async () => ({
            action: 'WAIT',
          })),
        },
      },
      {
        provide: LunoBtcHarvestService,
        useValue: {
          getCurrentHarvest: jest.fn(async () => ({ action: 'HOLD' })),
          getHarvestHistory: jest.fn(async () => []),
          getSettings: jest.fn(async () => ({ ok: true })),
          patchSettings: jest.fn(async () => ({ ok: true })),
          recalculateCurrentHarvest: jest.fn(async () => ({ action: 'HOLD' })),
        },
      },
      {
        provide: LunoBtcMarketService,
        useValue: {
          getMarketContext: jest.fn(async () => ({ ok: true })),
          calculateBtcMarketSnapshot: jest.fn(async () => ({ ok: true })),
          syncBtcMarketData: jest.fn(async () => ({ ok: true })),
        },
      },
      {
        provide: LunoBtcExternalRiskService,
        useValue: {
          getFinalDecision: jest.fn(async () => ({
            finalDecision: { action: 'WAIT' },
          })),
          getExternalRisk: jest.fn(async () => ({ ok: true })),
          getExternalRiskEvents: jest.fn(async () => []),
          syncExternalRisk: jest.fn(async () => ({ ok: true })),
          recalculateExternalRisk: jest.fn(async () => ({ ok: true })),
          composeFromCachedDecision: jest.fn(async () => ({
            finalDecision: { action: 'WAIT' },
          })),
        },
      },
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  await app.init();
  return { app, jwt: moduleRef.get(JwtService) };
}

function accessToken(
  jwt: JwtService,
  userId: string,
  expiresIn: string | number = '120h',
): string {
  return jwt.sign(
    { sub: userId, typ: 'access' },
    { secret: JWT_SECRET, expiresIn },
  );
}

describe('Luno owner HTTP authorization', () => {
  it('covers all 28 private Luno routes', () => {
    expect(PRIVATE_ROUTES).toHaveLength(28);
  });

  it('returns 401 for unauthenticated private Luno requests', async () => {
    const { app } = await createApp(OWNER_ID);
    try {
      for (const route of PRIVATE_ROUTES) {
        const res = await request(app.getHttpServer())[route.method](
          route.path,
        );
        expect(res.status).toBe(401);
        expect(JSON.stringify(res.body)).not.toContain(OWNER_ID);
      }
    } finally {
      await app.close();
    }
  });

  it('returns 401 for an expired JWT', async () => {
    const { app, jwt } = await createApp(OWNER_ID);
    try {
      const expired = accessToken(jwt, OWNER_ID, -10);
      const res = await request(app.getHttpServer())
        .get('/luno/health')
        .set('Authorization', `Bearer ${expired}`);
      expect(res.status).toBe(401);
      expect(JSON.stringify(res.body)).not.toContain(OWNER_ID);
    } finally {
      await app.close();
    }
  });

  it('returns 403 for an authenticated non-owner', async () => {
    const { app, jwt } = await createApp(OWNER_ID);
    try {
      const token = accessToken(jwt, OTHER_ID);
      for (const route of PRIVATE_ROUTES) {
        const res = await request(app.getHttpServer())
          [route.method](route.path)
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(403);
        expect(JSON.stringify(res.body)).not.toContain(OWNER_ID);
      }
    } finally {
      await app.close();
    }
  });

  it('allows the configured owner to access private Luno routes', async () => {
    const { app, jwt } = await createApp(OWNER_ID);
    try {
      const token = accessToken(jwt, OWNER_ID);
      for (const route of PRIVATE_ROUTES) {
        const res = await request(app.getHttpServer())
          [route.method](route.path)
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBeGreaterThanOrEqual(200);
        expect(res.status).toBeLessThan(300);
      }
    } finally {
      await app.close();
    }
  });

  it('denies private Luno access when owner configuration is missing', async () => {
    const { app, jwt } = await createApp(undefined);
    try {
      const token = accessToken(jwt, OWNER_ID);
      const res = await request(app.getHttpServer())
        .get('/luno/health')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(JSON.stringify(res.body)).not.toContain(OWNER_ID);
    } finally {
      await app.close();
    }
  });

  it('keeps GET /luno/ticker public and limited to market data', async () => {
    const { app } = await createApp(OWNER_ID);
    try {
      const res = await request(app.getHttpServer()).get('/luno/ticker');
      const body = res.body as {
        pair: string;
        lastTrade: string;
        bid: string;
        ask: string;
        timestamp: number;
      };
      expect(res.status).toBe(200);
      expect(body).toEqual({
        pair: 'XBTMYR',
        lastTrade: '100.00',
        bid: '99.00',
        ask: '101.00',
        timestamp: 1,
      });
      expect(Object.keys(body).sort()).toEqual(
        ['ask', 'bid', 'lastTrade', 'pair', 'timestamp'].sort(),
      );
    } finally {
      await app.close();
    }
  });
});
