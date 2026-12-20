import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import type { SignOptions } from 'jsonwebtoken';
import { QueryFailedError } from 'typeorm';
import { User } from '../user/user.entity';
import { UserService } from '../user/user.service';
import { LoginInput } from './dto/login.input';
import { RegisterInput } from './dto/register.input';
import { ACCESS_TOKEN_TTL } from './jwt-session';
import { AuthPayloadModel } from './models/auth-payload.model';
import { UserModel } from '../user/models/user.model';
import { resolveClientAvatarUrl } from '../profile-media/client-avatar-url';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(input: RegisterInput): Promise<AuthPayloadModel> {
    const passwordHash = await bcrypt.hash(input.password, 10);
    try {
      const user = await this.userService.create({
        email: input.email,
        passwordHash,
        displayName: input.displayName ?? null,
      });
      return this.issueTokens(user);
    } catch (e) {
      if (
        e instanceof QueryFailedError &&
        (e as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new BadRequestException('Registration failed');
      }
      throw e;
    }
  }

  async login(input: LoginInput): Promise<AuthPayloadModel> {
    const user = await this.userService.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const ok = await bcrypt.compare(input.password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.issueTokens(user);
  }

  exchangeRefreshToken(_refreshToken: string): Promise<AuthPayloadModel> {
    return Promise.reject(
      new UnauthorizedException(
        'Session renewal is disabled. Please log in again.',
      ),
    );
  }

  private async issueTokens(user: User): Promise<AuthPayloadModel> {
    const accessSign = { expiresIn: ACCESS_TOKEN_TTL } as SignOptions;
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        typ: 'access',
        roles: user.roles?.roles ?? ['USER'],
      },
      accessSign,
    );

    return {
      accessToken,
      // GraphQL field stays for compatibility. It is not a usable credential.
      refreshToken: '',
      user: this.toGqlUser(user),
    };
  }

  private toGqlUser(user: User): UserModel {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: resolveClientAvatarUrl(
        user,
        this.configService.get<string>('PUBLIC_APP_URL'),
      ),
      createdAt: user.createdAt,
    };
  }
}
