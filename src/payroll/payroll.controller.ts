import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { subject } from '@casl/ability';
import { GetUser } from '../auth/Decorators/get-user.decorator';
import { User } from '../auth/entities/auth.entity';
import { Authorize } from '../casl/decorators/auth-policies.decorator';
import {
  PayrollImportResponseDto,
  PayrollSnapshotResponseDto,
} from './dto/payroll-response.dto';
import { PayrollService } from './payroll.service';

@ApiTags('Payroll')
@ApiBearerAuth()
@Controller('payroll')
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get('imports')
  @Authorize((ability) => ability.can('manage', 'PayrollImport'))
  @ApiOperation({ summary: 'Listar historial reciente de cargas de nómina' })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiResponse({ status: 200, type: [PayrollImportResponseDto] })
  findRecentImports(@Query('limit') limit?: string) {
    const parsedLimit = limit ? Math.min(Math.max(Number(limit) || 20, 1), 100) : 20;
    return this.payrollService.findRecentImports(parsedLimit);
  }

  @Get('snapshots/me')
  @Authorize((ability) => ability.can('read', 'PayrollSnapshot'))
  @ApiOperation({ summary: 'Consultar mis cortes salariales mensuales importados' })
  @ApiResponse({ status: 200, type: [PayrollSnapshotResponseDto] })
  findMySnapshots(@GetUser() user: User) {
    return this.payrollService.findSnapshotsByEmployee(user.id);
  }

  @Get('snapshots/employee/:employeeId')
  @Authorize((ability) => ability.can('manage', 'PayrollSnapshot'))
  @ApiOperation({ summary: 'Consultar cortes salariales de un empleado (Admin)' })
  @ApiResponse({ status: 200, type: [PayrollSnapshotResponseDto] })
  findEmployeeSnapshots(
    @Param('employeeId', ParseUUIDPipe) employeeId: string,
  ) {
    return this.payrollService.findSnapshotsByEmployee(employeeId);
  }
}
