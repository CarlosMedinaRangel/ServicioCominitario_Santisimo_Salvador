import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../casl/decorators/auth-policies.decorator';
import { AcademicPeriodsService } from './academic-periods.service';
import { CreateAcademicPeriodDto } from './dto/create-academic-period.dto';
import { UpdateAcademicPeriodDto } from './dto/update-academic-period.dto';
import { AcademicPeriod } from './entities/academic-period.entity';

@ApiTags('Academic Periods')
@ApiBearerAuth()
@Controller('academic-periods')
export class AcademicPeriodsController {
  constructor(
    private readonly academicPeriodsService: AcademicPeriodsService,
  ) {}

  @Get()
  @Authorize((ability) => ability.can('read', 'AcademicPeriod'))
  @ApiOperation({
    summary: 'Listar todos los períodos académicos',
    description:
      'Retorna el historial completo de años escolares ordenados del más reciente al más antiguo.',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de períodos académicos.',
    type: [AcademicPeriod],
  })
  @ApiResponse({ status: 401, description: 'No autenticado.' })
  findAll(): Promise<AcademicPeriod[]> {
    return this.academicPeriodsService.findAll();
  }

  @Get('active')
  @Authorize((ability) => ability.can('read', 'AcademicPeriod'))
  @ApiOperation({
    summary: 'Obtener el período académico activo vigente',
    description:
      'Retorna el año escolar marcado como activo para constancias, carnets y asignaciones.',
  })
  @ApiResponse({
    status: 200,
    description: 'Período académico activo.',
    type: AcademicPeriod,
  })
  @ApiResponse({ status: 401, description: 'No autenticado.' })
  @ApiResponse({
    status: 404,
    description: 'No hay ningún período académico activo.',
  })
  getActive(): Promise<AcademicPeriod> {
    return this.academicPeriodsService.getActive();
  }

  @Post()
  @Authorize((ability) => ability.can('manage', 'AcademicPeriod'))
  @ApiOperation({
    summary: 'Crear un nuevo período académico (Solo Administrador)',
    description:
      'Registra un nuevo año escolar. Si isActive es true, desactiva atómicamente el período vigente anterior.',
  })
  @ApiResponse({
    status: 201,
    description: 'Período académico creado.',
    type: AcademicPeriod,
  })
  @ApiResponse({
    status: 400,
    description: 'Datos inválidos o rango de fechas incoherente.',
  })
  @ApiResponse({ status: 401, description: 'No autenticado.' })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({
    status: 409,
    description: 'Etiqueta de período duplicada.',
  })
  create(@Body() dto: CreateAcademicPeriodDto): Promise<AcademicPeriod> {
    return this.academicPeriodsService.create(dto);
  }

  @Patch(':id')
  @Authorize((ability) => ability.can('manage', 'AcademicPeriod'))
  @ApiOperation({
    summary: 'Actualizar datos de un período académico (Solo Administrador)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID del período' })
  @ApiResponse({
    status: 200,
    description: 'Período académico actualizado.',
    type: AcademicPeriod,
  })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  @ApiResponse({ status: 401, description: 'No autenticado.' })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({ status: 404, description: 'Período no encontrado.' })
  @ApiResponse({ status: 409, description: 'Etiqueta duplicada.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAcademicPeriodDto,
  ): Promise<AcademicPeriod> {
    return this.academicPeriodsService.update(id, dto);
  }

  @Patch(':id/activate')
  @Authorize((ability) => ability.can('manage', 'AcademicPeriod'))
  @ApiOperation({
    summary: 'Activar un período académico (Solo Administrador)',
    description:
      'Marca este período como activo y desactiva el anterior dentro de una transacción atómica.',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'UUID del período' })
  @ApiResponse({
    status: 200,
    description: 'Período activado correctamente.',
    type: AcademicPeriod,
  })
  @ApiResponse({ status: 401, description: 'No autenticado.' })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({ status: 404, description: 'Período no encontrado.' })
  activate(@Param('id', ParseUUIDPipe) id: string): Promise<AcademicPeriod> {
    return this.academicPeriodsService.activate(id);
  }
}
