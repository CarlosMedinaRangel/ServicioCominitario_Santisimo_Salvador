import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../casl/decorators/auth-policies.decorator';
import { EmployeeType } from '../empleados/entities/employee-period-assignment.entity';
import { AvecCatalogsService } from './avec-catalogs.service';
import { CreateAvecCatalogDto } from './dto/create-avec-catalog.dto';
import { UpdateAvecCatalogDto } from './dto/update-avec-catalog.dto';
import { AvecCatalog, AvecCatalogType } from './entities/avec-catalog.entity';

@ApiTags('AVEC Catalogs')
@ApiBearerAuth()
@Controller('avec-catalogs')
export class AvecCatalogsController {
  constructor(private readonly avecCatalogsService: AvecCatalogsService) {}

  @Get()
  @Authorize((ability) => ability.can('manage', 'AvecCatalog'))
  @ApiOperation({
    summary: 'Listar diccionarios editables AVEC (Solo Administrador)',
    description:
      'Retorna cargos, niveles educativos y títulos académicos filtrables por tipo, alcance, estado de verificación o texto.',
  })
  @ApiQuery({ name: 'catalogType', enum: AvecCatalogType, required: false })
  @ApiQuery({ name: 'staffTypeScope', enum: EmployeeType, required: false })
  @ApiQuery({ name: 'isVerified', required: false, type: Boolean })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiResponse({
    status: 200,
    description: 'Lista de entradas del catálogo AVEC.',
    type: [AvecCatalog],
  })
  findAll(
    @Query('catalogType', new ParseEnumPipe(AvecCatalogType, { optional: true }))
    catalogType?: AvecCatalogType,
    @Query('staffTypeScope', new ParseEnumPipe(EmployeeType, { optional: true }))
    staffTypeScope?: EmployeeType,
    @Query('isVerified') isVerifiedRaw?: string,
    @Query('search') search?: string,
  ): Promise<AvecCatalog[]> {
    const isVerified =
      isVerifiedRaw === 'true'
        ? true
        : isVerifiedRaw === 'false'
          ? false
          : undefined;

    return this.avecCatalogsService.findAll({
      catalogType,
      staffTypeScope,
      isVerified,
      search,
    });
  }

  @Get(':id')
  @Authorize((ability) => ability.can('manage', 'AvecCatalog'))
  @ApiOperation({
    summary: 'Obtener una entrada de catálogo AVEC por UUID (Solo Administrador)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: AvecCatalog })
  @ApiResponse({ status: 404, description: 'Entrada no encontrada.' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AvecCatalog> {
    return this.avecCatalogsService.findOne(id);
  }

  @Post()
  @Authorize((ability) => ability.can('manage', 'AvecCatalog'))
  @ApiOperation({
    summary: 'Crear una nueva entrada en el diccionario AVEC (Solo Administrador)',
  })
  @ApiResponse({ status: 201, type: AvecCatalog })
  @ApiResponse({ status: 400, description: 'Datos inválidos.' })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({ status: 409, description: 'Código duplicado.' })
  create(@Body() dto: CreateAvecCatalogDto): Promise<AvecCatalog> {
    return this.avecCatalogsService.create(dto);
  }

  @Patch(':id')
  @Authorize((ability) => ability.can('manage', 'AvecCatalog'))
  @ApiOperation({
    summary: 'Editar etiquetas M/F, alcance o verificar código AVEC (Solo Administrador)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: AvecCatalog })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({ status: 404, description: 'Entrada no encontrada.' })
  @ApiResponse({ status: 409, description: 'Colisión de alcance.' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAvecCatalogDto,
  ): Promise<AvecCatalog> {
    return this.avecCatalogsService.update(id, dto);
  }

  @Delete(':id')
  @Authorize((ability) => ability.can('manage', 'AvecCatalog'))
  @ApiOperation({
    summary: 'Eliminar entrada de catálogo AVEC si no está referenciada (Solo Administrador)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Entrada eliminada.' })
  @ApiResponse({ status: 403, description: 'Requiere rol de administrador.' })
  @ApiResponse({ status: 404, description: 'Entrada no encontrada.' })
  @ApiResponse({
    status: 409,
    description: 'Código referenciado en registros de personal activos.',
  })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ deleted: true; id: string }> {
    return this.avecCatalogsService.remove(id);
  }
}
