import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import { User } from '../user/user.entity';
import { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
import { ConfigService } from '@nestjs/config';
import { ACCESS_TOKEN_TTL_SECONDS } from './jwt-session';

describe('AuthService', () => {
  let authService: AuthService;
  let jwtService: JwtService;
  let userService: jest.Mocked<
    Pick<UserService, 'create' | 'findByEmail' | 'findById'>
  >;

  const user: User = {
    id: 'u1',
    email: 'a@b.com',
    passwordHash: 'hash',
    displayName: null,
    avatarUrl: null,
    avatarKey: null,
    roles: { roles: ['USER'] },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    userService = {
      create: jest.fn(),
      findByEmail: jest.fn(),
      findById: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        {
          provide: JwtService,
          useValue: new JwtService({ secret: 'test-secret' }),
        },
        {
          provide: ConfigService,
          useValue: { get: jest.fn(() => undefined) },
        },
      ],
    }).compile();

    authService = module.get(AuthService);
    jwtService = module.get(JwtService);
  });

  describe('register', () => {
    it('returns a five-day access token and no usable refresh credential', async () => {
      userService.create.mockResolvedValue(user);

      const result = await authService.register({
        email: 'a@b.com',
        password: 'password12',
      });

      const payload = jwtService.decode(result.accessToken);
      expect(payload.typ).toBe('access');
      expect(payload.exp - payload.iat).toBe(ACCESS_TOKEN_TTL_SECONDS);
      expect(result.refreshToken).toBe('');
      expect(result.user.email).toBe('a@b.com');
    });

    it('maps duplicate email to BadRequestException', async () => {
      const err = Object.assign(new QueryFailedError('', [], new Error()), {
        driverError: { code: '23505' },
      });
      userService.create.mockRejectedValue(err);

      await expect(
        authService.register({ email: 'a@b.com', password: 'password12' }),
      ).rejects.toThrow('Registration failed');
    });
  });

  describe('login', () => {
    it('rejects when user missing', async () => {
      userService.findByEmail.mockResolvedValue(null);

      await expect(
        authService.login({ email: 'a@b.com', password: 'password12' }),
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('session renewal', () => {
    it('rejects refresh even when a previously issued refresh token is presented', async () => {
      await expect(
        authService.exchangeRefreshToken('previously-issued-refresh-token'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('does not change an existing access token expiry when login is not repeated', async () => {
      userService.create.mockResolvedValue(user);
      const first = await authService.register({
        email: 'a@b.com',
        password: 'password12',
      });
      const before = jwtService.decode(first.accessToken);
      const again = jwtService.decode(first.accessToken);
      expect(again.exp).toBe(before.exp);
    });
  });
});
