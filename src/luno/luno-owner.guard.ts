import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JwtUser } from '../auth/jwt.strategy';
import { LunoConfigService } from './luno-config.service';

type AuthedRequest = Request & { user?: JwtUser };

/**
 * Restricts deployment-wide Luno account data and account operations to
 * the configured owner. An unset owner fails closed. The rejection does
 * not include the owner identifier.
 */
@Injectable()
export class LunoOwnerGuard implements CanActivate {
  constructor(private readonly config: LunoConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const userId = request.user?.id;
    if (!userId) {
      throw new UnauthorizedException();
    }
    const owner = this.config.portfolioOwnerUserId;
    if (!owner || owner !== userId) {
      throw new ForbiddenException(
        'Luno portfolio is limited to the account owner.',
      );
    }
    return true;
  }
}
