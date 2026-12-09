import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../casl/decorators/auth-policies.decorator';
import { AdminAlertsResponseDto } from './dto/admin-alerts-response.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('admin-alerts')
  @Authorize(
    (ability) =>
      ability.can('manage', 'AvecCatalog') ||
      ability.can('manage', 'InstitutionSettings'),
  )
  @ApiOperation({
    summary: 'Obtener alertas administrativas pendientes (Admin)',
  })
  @ApiResponse({ status: 200, type: AdminAlertsResponseDto })
  getAdminAlerts(): Promise<AdminAlertsResponseDto> {
    return this.notificationsService.getAdminAlerts();
  }
}
