import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { LunoConfigService } from './luno-config.service';
import { LunoOwnerGuard } from './luno-owner.guard';

function contextFor(userId?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user: userId ? { id: userId } : undefined }),
    }),
  } as ExecutionContext;
}

function guardFor(owner: string | null): LunoOwnerGuard {
  return new LunoOwnerGuard({
    portfolioOwnerUserId: owner,
  } as LunoConfigService);
}

describe('LunoOwnerGuard', () => {
  it('rejects a request with no authenticated user', () => {
    expect(() => guardFor('owner-1').canActivate(contextFor())).toThrow(
      UnauthorizedException,
    );
  });

  it('fails closed when the owner is unset', () => {
    expect(() => guardFor(null).canActivate(contextFor('owner-1'))).toThrow(
      ForbiddenException,
    );
    expect(() => guardFor('').canActivate(contextFor('owner-1'))).toThrow(
      ForbiddenException,
    );
  });

  it('rejects an authenticated user who is not the owner', () => {
    expect(() =>
      guardFor('owner-1').canActivate(contextFor('other-user')),
    ).toThrow(ForbiddenException);
  });

  it('allows the configured owner without returning the identifier', () => {
    const owner = guardFor('owner-1');
    expect(owner.canActivate(contextFor('owner-1'))).toBe(true);
    try {
      owner.canActivate(contextFor('other-user'));
    } catch (error) {
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(JSON.stringify(error)).not.toContain('owner-1');
    }
  });
});
