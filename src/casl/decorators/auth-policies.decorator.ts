import { UseGuards, applyDecorators } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import {
  CheckPolicies,
  PolicyHandler,
} from './check-policies.decorator';
import { PoliciesGuard } from '../guards/policies.guard';

/**
 * Combines JWT authentication with declarative CASL policy evaluation.
 */
export function Authorize(...handlers: PolicyHandler[]) {
  return applyDecorators(
    CheckPolicies(...handlers),
    UseGuards(AuthGuard('jwt'), PoliciesGuard),
  );
}
