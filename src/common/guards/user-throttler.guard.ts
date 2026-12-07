import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerException,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from '@nestjs/throttler';
import { Reflector } from '@nestjs/core';
import { User } from 'src/auth/entities/auth.entity';
import { JwtPayload } from 'src/auth/interfaces';
import { CaslAbilityFactory } from 'src/casl/casl-ability.factory';

/**
 * Global rate-limiter guard that tracks authenticated requests by verified
 * JWT user ID (`user:<uuid>`) and falls back to client IP for anonymous routes.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    @Optional() private readonly jwtService?: JwtService,
    @Optional() private readonly configService?: ConfigService,
  ) {
    super(options, storageService, reflector);
  }

  protected async getTracker(req: Record<string, any>): Promise<string> {
    const attachedUser = req?.user as { id?: string } | undefined;
    if (attachedUser?.id) {
      return `user:${attachedUser.id}`;
    }

    const cookieToken =
      req?.cookies?.['__Host-auth_token'] || req?.cookies?.['auth_token'];
    const authHeader = req?.headers?.authorization;
    const bearerToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;
    const token = cookieToken || bearerToken;

    if (token && this.jwtService) {
      try {
        const secret =
          this.configService?.get<string>('JWT_SECRET') ||
          process.env.JWT_SECRET;
        const payload = this.jwtService.verify<JwtPayload>(
          token,
          secret ? { secret } : undefined,
        );
        if (payload?.id) {
          return `user:${payload.id}`;
        }
      } catch {
        // Invalid or expired JWT falls back cleanly to IP-based tracking
      }
    }

    return super.getTracker(req);
  }
}

/**
 * Route-level guard executed AFTER AuthGuard('jwt') to enforce role-differentiated
 * per-user rate limits on CPU-intensive PDF generation endpoints:
 * - Admin: 30 requests / minute
 * - Regular employee: 10 requests / minute
 */
@Injectable()
export class RolePdfThrottleGuard implements CanActivate {
  private readonly fallbackBuckets = new Map<string, number[]>();

  constructor(
    @Optional()
    @InjectThrottlerStorage()
    private readonly storageService?: ThrottlerStorage,
    @Optional()
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<{ user?: User; ip?: string }>();
    const user = req?.user;
    const isAdmin = this.caslAbilityFactory
      .createForUser(user)
      .can('manage', 'Employee');
    const limit = isAdmin ? 30 : 10;
    const ttlMs = 60_000;
    const key = user?.id
      ? `pdf-gen:user:${user.id}`
      : `pdf-gen:ip:${req?.ip || 'unknown'}`;

    if (this.storageService) {
      const record = await this.storageService.increment(
        key,
        ttlMs,
        limit,
        0,
        'pdf-role',
      );
      if (record.isBlocked) {
        throw new ThrottlerException(
          `Límite de generación de constancias alcanzado (${limit}/min). Intenta nuevamente en unos segundos.`,
        );
      }
      return true;
    }

    const now = Date.now();
    const recent = (this.fallbackBuckets.get(key) ?? []).filter(
      (ts) => now - ts < ttlMs,
    );
    if (recent.length >= limit) {
      throw new ThrottlerException(
        `Límite de generación de constancias alcanzado (${limit}/min). Intenta nuevamente en unos segundos.`,
      );
    }
    recent.push(now);
    this.fallbackBuckets.set(key, recent);
    return true;
  }
}
