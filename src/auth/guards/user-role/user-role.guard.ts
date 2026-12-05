import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { Observable } from 'rxjs';
import { META_ROLES } from 'src/auth/Decorators/role-protected.decorator';
import { ValidRoles } from 'src/auth/interfaces';

@Injectable()
export class UserRoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    const validRoles: string[] = this.reflector.get(
      META_ROLES,
      context.getHandler(),
    );

    if (!validRoles) return true;
    if (validRoles.length == 0) return true;
    const req = context.switchToHttp().getRequest();
    const user = req.user;

    if (!user) {
      throw new BadRequestException(`User Not found (Request)`);
    }

    for (const role of user.roles) {
      if (
        validRoles.includes(role) ||
        (role === ValidRoles.superUser && validRoles.includes(ValidRoles.admin))
      ) {
        return true;
      }
    }

    throw new ForbiddenException(
      `USer ${user.fullName} need a valid role: Admin`,
    );
  }
}
