import { JwtService } from '@nestjs/jwt';
import { verify } from 'jsonwebtoken';
import {
  ACCESS_TOKEN_TTL,
  ACCESS_TOKEN_TTL_SECONDS,
  assertJwtSecretConfigured,
} from './jwt-session';

describe('jwt session policy', () => {
  const jwt = new JwtService({ secret: 'test-secret' });

  it('issues an access token that lasts five days', async () => {
    const issuedAt = Math.floor(Date.now() / 1000);
    const token = await jwt.signAsync(
      { sub: 'user-1', typ: 'access' },
      { expiresIn: ACCESS_TOKEN_TTL },
    );
    const payload = jwt.decode(token);
    expect(payload.exp - payload.iat).toBe(ACCESS_TOKEN_TTL_SECONDS);
    expect(payload.exp).toBeGreaterThanOrEqual(
      issuedAt + ACCESS_TOKEN_TTL_SECONDS - 2,
    );
  });

  it('rejects an access token after its original expiry', async () => {
    const token = await jwt.signAsync(
      { sub: 'user-1', typ: 'access' },
      { expiresIn: ACCESS_TOKEN_TTL },
    );
    const payload = jwt.decode(token);
    expect(() =>
      verify(token, 'test-secret', { clockTimestamp: payload.exp + 1 }),
    ).toThrow(/expired/i);
  });

  it('does not treat a missing secret as configured', () => {
    expect(() => assertJwtSecretConfigured('')).toThrow(
      'JWT_SECRET is required',
    );
    expect(() => assertJwtSecretConfigured('configured')).not.toThrow();
  });
});
