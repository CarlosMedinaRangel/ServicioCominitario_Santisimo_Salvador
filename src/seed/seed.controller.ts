import { Controller, Get } from '@nestjs/common';
import { SeedService } from './seed.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth } from 'src/auth/Decorators/auth.decorator';
import { ValidRoles } from 'src/auth/interfaces';

@ApiTags('seed')
@Controller('seed')
export class SeedController {
  constructor(private readonly seedService: SeedService) {}

  @Get()
  @Auth(ValidRoles.admin)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Reiniciar y poblar la base de datos con datos canónicos (Solo Admin, solo desarrollo)',
    description:
      'No requiere body JSON (es GET /api/seed). Inicia sesión primero en POST /api/auth/login con el Admin del sistema (admin@santisimo.edu / Admin123!) y luego ejecuta este endpoint con NODE_ENV=development.',
  })
  @ApiResponse({
    status: 200,
    description: 'Base de datos poblada exitosamente (incluye períodos escolares, asignaciones DOCENTE/ADMINISTRATIVO/OBRERO, horarios, grupos y constancias).',
    schema: {
      type: 'object',
      example: {
        message: 'Database seeded successfully',
        academicPeriodsCount: 2,
        usersCount: 22,
        employeesCount: 21,
        schedulesCount: 16,
        groupsCount: 16,
        activitiesCount: 18,
        documentsCount: 24,
      },
    },
  })
  @ApiResponse({
    status: 403,
    description: 'Requiere rol de administrador y NODE_ENV=development.',
  })
  executeSeed() {
    return this.seedService.runSeed();
  }
}

