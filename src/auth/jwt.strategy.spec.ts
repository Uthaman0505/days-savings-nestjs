import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const previousSecret = process.env.JWT_SECRET;
  let strategy: JwtStrategy;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret';
    strategy = new JwtStrategy(
      { get: () => undefined } as never,
      { findById: jest.fn() } as never,
    );
  });

  afterAll(() => {
    if (previousSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = previousSecret;
    }
  });

  it('rejects refresh tokens presented as access tokens', async () => {
    await expect(
      strategy.validate({ sub: 'user-1', typ: 'refresh' }),
    ).resolves.toBeNull();
  });

  it('rejects unknown token types', async () => {
    await expect(
      strategy.validate({ sub: 'user-1', typ: 'other' }),
    ).resolves.toBeNull();
  });
});
