import { ExecutionContext } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { RolePdfThrottleGuard } from '../user-throttler.guard';
import { createMockAdminUser, createMockUser } from '../../../../test/fixtures/user.fixture';

function createHttpContext(user: ReturnType<typeof createMockUser>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user, ip: '127.0.0.1' }),
    }),
  } as ExecutionContext;
}

describe('RolePdfThrottleGuard (Role-Aware Per-User Rate Limiting)', () => {
  it('should allow up to 10 requests/min for standard employees and block the 11th', async () => {
    const guard = new RolePdfThrottleGuard();
    const employee = createMockUser({ id: 'emp-rate-1' });
    const ctx = createHttpContext(employee);

    for (let i = 0; i < 10; i++) {
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    await expect(guard.canActivate(ctx)).rejects.toThrow(ThrottlerException);
  });

  it('should allow up to 30 requests/min for admins and block the 31st', async () => {
    const guard = new RolePdfThrottleGuard();
    const admin = createMockAdminUser({ id: 'admin-rate-1' });
    const ctx = createHttpContext(admin);

    for (let i = 0; i < 30; i++) {
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    }

    await expect(guard.canActivate(ctx)).rejects.toThrow(ThrottlerException);
  });
});
