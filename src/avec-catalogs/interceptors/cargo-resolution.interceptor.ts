import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  Optional,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import {
  AvecCatalogsService,
  CargoLabelResolver,
} from '../avec-catalogs.service';

@Injectable()
export class CargoResolutionInterceptor implements NestInterceptor {
  constructor(
    @Optional()
    private readonly avecCatalogsService?: AvecCatalogsService,
  ) {}

  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    if (!this.avecCatalogsService) {
      return next.handle();
    }

    return next.handle().pipe(
      switchMap(async (data) => {
        if (!data || typeof data !== 'object') return data;
        const resolver = await this.avecCatalogsService!.getCargoLabelResolver();
        this.enrichRecursive(data, resolver, new WeakSet());
        return data;
      }),
    );
  }

  private enrichRecursive(
    value: unknown,
    resolver: CargoLabelResolver,
    visited: WeakSet<object>,
  ): void {
    if (!value || typeof value !== 'object') return;
    if (value instanceof Date || Buffer.isBuffer(value)) return;
    if (visited.has(value)) return;
    visited.add(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        this.enrichRecursive(item, resolver, visited);
      }
      return;
    }

    const obj = value as Record<string, unknown>;

    // Employee / EmployeePeriodAssignment shapes
    if ('cargoCode' in obj || 'position' in obj) {
      const rawCode =
        typeof obj.cargoCode === 'string' && obj.cargoCode.trim()
          ? obj.cargoCode.trim()
          : null;
      const rawPos =
        typeof obj.position === 'string' && obj.position.trim()
          ? obj.position.trim()
          : null;
      const userObj =
        obj.user && typeof obj.user === 'object'
          ? (obj.user as Record<string, unknown>)
          : undefined;
      const sexo = typeof userObj?.sexo === 'string' ? userObj.sexo : null;
      const staffType =
        typeof obj.employeeType === 'string' ? obj.employeeType : null;

      const source = rawCode ?? rawPos;
      if (source) {
        const label = resolver(source, sexo, staffType) || source;
        obj.cargoInfo = { code: rawCode ?? source, label };
        if ('position' in obj) {
          obj.position = label;
        }
      }
    }

    // PayrollSnapshot shape
    if ('cargoCodeAtPeriod' in obj && typeof obj.cargoCodeAtPeriod === 'string') {
      const code = obj.cargoCodeAtPeriod.trim();
      const staffType =
        typeof obj.staffType === 'string' ? obj.staffType : null;
      if (code) {
        obj.cargoInfo = {
          code,
          label: resolver(code, null, staffType) || code,
        };
      }
    }

    for (const key of Object.keys(obj)) {
      if (key === 'cargoInfo') continue;
      this.enrichRecursive(obj[key], resolver, visited);
    }
  }
}
