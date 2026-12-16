import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseFilePipeBuilder,
  BadRequestException,
  ForbiddenException,
  Optional,
  ParseEnumPipe,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { imageFileFilter } from 'src/cloudinary/helpers/fileFilter';
import { EmpleadosService } from './services/empleados.service';
import { ConstanciaService } from './services/constancia.service';
import { ExcelUploadService } from './services/excel-upload.service';
import { CreateEmpleadoDto } from './dto/create-empleado.dto';
import { CreateCompleteEmployeeDto } from './dto/create-complete-employee.dto';
import { UpdateEmpleadoDto } from './dto/update-empleado.dto';
import { EmployeeResponseDto } from './dto/employee-response.dto';
import { EmployeeType } from './entities/employee-period-assignment.entity';
import type { Response } from 'express';
import {
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiConsumes,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { subject } from '@casl/ability';
import { Employee } from './entities/employee.entity';
import { Authorize } from 'src/casl/decorators/auth-policies.decorator';
import { CheckPolicies } from 'src/casl/decorators/check-policies.decorator';
import { PoliciesGuard } from 'src/casl/guards/policies.guard';
import { CaslAbilityFactory } from 'src/casl/casl-ability.factory';
import { RolePdfThrottleGuard } from 'src/common/guards/user-throttler.guard';

import 'multer';
import { GetUser } from 'src/auth/Decorators/get-user.decorator';
import { User } from 'src/auth/entities/auth.entity';
import {
  formatCedulaLookupCandidates,
  normalizeCedulaCanonical,
} from './utils/excel-parser.util';
import { DocumentType } from 'src/documents/entities/document-verification.entity';

@ApiTags('empleados')
@Controller('empleados')
export class EmpleadosController {
  constructor(
    private readonly empleadosService: EmpleadosService,
    private readonly constanciaService: ConstanciaService,
    private readonly excelUploadService: ExcelUploadService,
    @Optional()
    private readonly cloudinaryService?: CloudinaryService,
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
  ) {}

  private assertSelfOrAdmin(targetId: string, user: User): void {
    const ability = this.caslAbilityFactory.createForUser(user);
    const userCedulaNorm = user.cedula
      ? normalizeCedulaCanonical(user.cedula)
      : '';
    const candidates = formatCedulaLookupCandidates(targetId);
    const resolvedTargetUserId =
      targetId === user.id ||
      (Boolean(userCedulaNorm) &&
        candidates.some(
          (c) => normalizeCedulaCanonical(c) === userCedulaNorm,
        ))
        ? user.id
        : targetId;

    if (
      ability.can(
        'read',
        subject('Employee', { userId: resolvedTargetUserId }),
      )
    ) {
      return;
    }

    throw new ForbiddenException(
      'No tienes permisos para acceder a la información de otro empleado.',
    );
  }

  @Post()
  @Authorize((ability) => ability.can('create', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Registrar un nuevo empleado' })
  @ApiResponse({
    status: 201,
    description: 'Empleado creado exitosamente',
    type: EmployeeResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Bad Request. Validaciones de DTO fallidas.',
  })
  @ApiResponse({
    status: 401,
    description: 'Acceso denegado, Token inválido o ausente.',
  })
  create(@Body() createEmpleadoDto: CreateEmpleadoDto) {
    return this.empleadosService.create(createEmpleadoDto);
  }

  @Post('register-complete')
  @Authorize(
    (ability) => ability.can('create', 'User') && ability.can('create', 'Employee'),
  )
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      fileFilter: imageFileFilter,
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Registrar usuario y ficha laboral de empleado en una sola transacción',
  })
  @ApiResponse({
    status: 201,
    description: 'Usuario y empleado creados exitosamente en transacción atómica',
    type: EmployeeResponseDto,
  })
  async registerComplete(
    @Body() dto: CreateCompleteEmployeeDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    let secureUrl: string | undefined;
    let publicId: string | undefined;
    if (file && this.cloudinaryService) {
      const uploaded = await this.cloudinaryService.uploadFile(file, 'usuarios');
      secureUrl = uploaded.secureUrl;
      publicId = uploaded.publicId;
    }

    try {
      return await this.empleadosService.createComplete(dto, secureUrl, publicId);
    } catch (error) {
      if (publicId && this.cloudinaryService) {
        await this.cloudinaryService.deleteFile(publicId).catch(() => undefined);
      }
      throw error;
    }
  }

  @Post('upload')
  @Authorize((ability) => ability.can('create', 'Employee'))
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiBearerAuth()
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Cargar archivo Excel/CSV con datos de empleados' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Archivo Excel/CSV + mapeo de columnas en JSON',
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        mapping: {
          type: 'string',
          description: 'JSON con el mapeo: {"campo": "indice_columna", ...}',
        },
        academicPeriodId: {
          type: 'string',
          format: 'uuid',
          description: 'UUID opcional del período académico destino (usa el activo si se omite)',
        },
        sheetName: {
          type: 'string',
          description: 'Nombre de la hoja utilizada',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description:
      'Archivo procesado. Retorna resumen de inserciones/actualizaciones.',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean' },
        created: { type: 'number' },
        updated: { type: 'number' },
        errors: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              row: { type: 'number' },
              field: { type: 'string' },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  })
  async upload(
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addMaxSizeValidator({ maxSize: 50 * 1024 * 1024 })
        .build({ fileIsRequired: true }),
    )
    file: Express.Multer.File,
    @Body('mapping') mappingRaw?: string,
    @Body('academicPeriodId') academicPeriodId?: string,
    @Body('periodYear') periodYearRaw?: string,
    @Body('periodMonth') periodMonthRaw?: string,
    @Body('staffType') staffTypeRaw?: string,
    @Body('uploadMode') uploadModeRaw?: string,
    @GetUser() user?: User,
  ) {
    const ext = file.originalname?.split('.').pop()?.toLowerCase() ?? '';
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      throw new BadRequestException(
        'Formato de archivo no válido. Solo se permiten archivos Excel (.xlsx, .xls) o CSV (.csv).',
      );
    }

    const uploadMode =
      uploadModeRaw?.trim() === 'contact_update' ? 'contact_update' : 'payroll';
    let mapping: Record<string, number> = {};
    if (mappingRaw) {
      try {
        const parsed = JSON.parse(mappingRaw);
        for (const [key, val] of Object.entries(parsed)) {
          mapping[key] = Number(val);
        }
      } catch {
        throw new BadRequestException(
          'El campo "mapping" debe ser un JSON válido',
        );
      }
    }

    const periodYear = periodYearRaw ? Number(periodYearRaw) : undefined;
    if (
      periodYear !== undefined &&
      (!Number.isInteger(periodYear) || periodYear < 2000 || periodYear > 2100)
    ) {
      throw new BadRequestException('El campo "periodYear" es inválido.');
    }

    const periodMonth = periodMonthRaw ? Number(periodMonthRaw) : undefined;
    if (
      periodMonth !== undefined &&
      (!Number.isInteger(periodMonth) || periodMonth < 1 || periodMonth > 12)
    ) {
      throw new BadRequestException('El campo "periodMonth" debe estar entre 1 y 12.');
    }

    const normalizedStaff = staffTypeRaw?.trim().toUpperCase();
    let staffType: EmployeeType | undefined;
    if (normalizedStaff === EmployeeType.DOCENTE) {
      staffType = EmployeeType.DOCENTE;
    } else if (normalizedStaff === EmployeeType.ADMINISTRATIVO) {
      staffType = EmployeeType.ADMINISTRATIVO;
    } else if (normalizedStaff === EmployeeType.OBRERO) {
      staffType = EmployeeType.OBRERO;
    }
    if (staffTypeRaw && !staffType) {
      throw new BadRequestException(
        'El campo "staffType" debe ser DOCENTE, ADMINISTRATIVO u OBRERO.',
      );
    }

    const hasPayrollOptions =
      periodYear !== undefined ||
      periodMonth !== undefined ||
      staffType !== undefined ||
      uploadMode === 'contact_update' ||
      Boolean(user?.id);

    return hasPayrollOptions
      ? this.excelUploadService.uploadFile(file, mapping, academicPeriodId, {
          periodYear,
          periodMonth,
          staffType,
          uploadMode,
          uploadedByUserId: user?.id,
        })
      : this.excelUploadService.uploadFile(file, mapping, academicPeriodId);
  }

  @Patch('me')
  @Authorize((ability) => ability.can('update', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Actualizar mis propios datos de empleado (Solo Administrador)',
  })
  @ApiResponse({
    status: 200,
    description: 'Datos actualizados correctamente',
    type: EmployeeResponseDto,
  })
  @ApiResponse({
    status: 403,
    description: 'Requiere rol de administrador.',
  })
  @ApiResponse({
    status: 404,
    description: 'No tienes datos de empleado registrados',
  })
  async updateMyEmployee(
    @GetUser() user: User,
    @Body() updateEmployeeDto: UpdateEmpleadoDto,
  ) {
    return this.empleadosService.updateByUserId(user.id, updateEmployeeDto);
  }

  @Get('count')
  @Authorize((ability) => ability.can('list', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Conteo total y desglose de empleados (activos, inactivos, total)' })
  @ApiResponse({ status: 200, description: 'Estadísticas numéricas de empleados.' })
  getCounts() {
    return this.empleadosService.getCounts();
  }

  @Get()
  @Authorize((ability) => ability.can('list', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obtener la lista de todos los empleados (con soporte opcional de paginación)' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['active', 'inactive', 'all'],
    description: 'Filtro por estado de actividad (default: all)',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  @ApiQuery({
    name: 'search',
    required: false,
    description: 'Búsqueda por nombre, email o cédula de identidad',
  })
  @ApiQuery({
    name: 'position',
    required: false,
    description: 'Filtro por cargo institucional',
  })
  @ApiQuery({
    name: 'employeeType',
    required: false,
    enum: ['DOCENTE', 'ADMINISTRATIVO', 'OBRERO'],
    description: 'Filtro por clasificación estructural de empleado',
  })
  @ApiQuery({
    name: 'academicPeriodId',
    required: false,
    description: 'UUID del período académico para resolver asignaciones',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de empleados obtenida con éxito.',
    type: [EmployeeResponseDto],
  })
  findAll(
    @Query('status') status?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('position') position?: string,
    @Query('employeeType') employeeType?: string,
    @Query('academicPeriodId') academicPeriodId?: string,
  ) {
    return this.empleadosService.findAll(
      status,
      page,
      limit,
      search,
      position,
      employeeType,
      academicPeriodId,
    );
  }

  @Get(':id')
  @Authorize((ability) => ability.can('read', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obtener la información de un empleado específico' })
  @ApiParam({
    name: 'id',
    description: 'UUID del usuario, cédula o nombre del empleado',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'academicPeriodId',
    required: false,
    description: 'UUID del período académico a consultar (default: activo)',
  })
  @ApiResponse({
    status: 200,
    description: 'Empleado encontrado con éxito.',
    type: EmployeeResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Empleado no encontrado.',
  })
  findOne(
    @Param('id') id: string,
    @GetUser() user: User,
    @Query('academicPeriodId') academicPeriodId?: string,
  ) {
    this.assertSelfOrAdmin(id, user);
    return this.empleadosService.findOne(id, academicPeriodId);
  }

  @Get(':id/activities')
  @Authorize((ability) => ability.can('read', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Obtener actividades de un empleado' })
  @ApiResponse({
    status: 200,
    description: 'Actividades del empleado.',
  })
  findActivities(@Param('id') id: string, @GetUser() user: User) {
    this.assertSelfOrAdmin(id, user);
    return this.empleadosService.findActivities(id);
  }

  @Get('Constancia-Empleado/:id')
  @CheckPolicies((ability) => ability.can('create', 'Document'))
  @UseGuards(AuthGuard('jwt'), PoliciesGuard, RolePdfThrottleGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Descargar constancia de trabajo en formato PDF. Opcional: ?month=YYYY-MM para incluir actividades del mes.',
  })
  @ApiParam({
    name: 'id',
    description: 'UUID (userId) o cédula del empleado',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'month',
    required: false,
    description: 'Mes en formato YYYY-MM (reservado para comprobantes mensuales)',
    example: '2026-07',
  })
  @ApiQuery({
    name: 'documentId',
    required: false,
    description:
      'UUID del registro DocumentVerification para reconstruir documento con su sello criptográfico inalterable',
  })
  @ApiQuery({
    name: 'documentType',
    required: false,
    enum: DocumentType,
    description:
      'Tipo de documento a emitir (default: CONSTANCIA_TRABAJO). Permite compatibilidad futura con comprobantes/recibos mensuales.',
  })
  @ApiProduces('application/pdf')
  @ApiResponse({
    status: 200,
    description:
      'Archivo PDF de la constancia de trabajo generado correctamente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Empleado no encontrado para generar la constancia.',
  })
  async ConstanciaEmpleadoByID(
    @Res() response: Response,
    @Param('id') id: string,
    @GetUser() issuer: User,
    @Query('month') month?: string,
    @Query('documentId') documentId?: string,
    @Query('documentType', new ParseEnumPipe(DocumentType, { optional: true }))
    documentType?: DocumentType,
  ) {
    this.assertSelfOrAdmin(id, issuer);
    const pdfDoc = await this.constanciaService.ConstanciaEmpleadoByID(id, {
      month,
      documentId,
      documentType,
      issuedByUser: issuer,
    });

    response.setHeader('Content-Type', 'application/pdf');
    const [reuseFlag, issuedAtRaw] = (pdfDoc.info?.Keywords || '').split('|');
    const isReused = reuseFlag === 'reused';
    response.setHeader('X-Document-Reused', isReused ? 'true' : 'false');
    if (issuedAtRaw && !Number.isNaN(new Date(issuedAtRaw).getTime())) {
      response.setHeader('X-Document-Issued-At', issuedAtRaw);
    }
    const docTitle =
      pdfDoc.info?.Title && pdfDoc.info.Title !== 'employment-letter.pdf'
        ? pdfDoc.info.Title
        : 'Constancia de Trabajo';
    pdfDoc.info.Title = docTitle;
    const safeFilename = docTitle
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_\-.() ]/g, '')
      .trim();
    const encodedFilename = encodeURIComponent(`${docTitle}.pdf`);
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${safeFilename}.pdf"; filename*=UTF-8''${encodedFilename}`,
    );
    pdfDoc.pipe(response);
    pdfDoc.end();
  }

  @Patch(':id')
  @Authorize((ability) => ability.can('update', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Actualizar los datos de un empleado' })
  @ApiParam({
    name: 'id',
    description: 'UUID del empleado a actualizar',
  })
  @ApiResponse({
    status: 200,
    description: 'Empleado actualizado correctamente.',
    type: EmployeeResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Empleado no encontrado.',
  })
  update(
    @Param('id') id: string,
    @Body() updateEmpleadoDto: UpdateEmpleadoDto,
  ) {
    return this.empleadosService.update(id, updateEmpleadoDto);
  }

  @Patch(':id/toggle-status')
  @Authorize((ability) => ability.can('update', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Alternar estado activo/inactivo de un empleado (desactivación o reactivación lógica)' })
  @ApiParam({
    name: 'id',
    description: 'UUID del empleado a alternar',
  })
  @ApiResponse({
    status: 200,
    description: 'Estado del empleado alternado correctamente.',
  })
  toggleStatus(@Param('id') id: string) {
    return this.empleadosService.toggleStatus(id);
  }

  @Delete(':id')
  @Authorize((ability) => ability.can('delete', 'Employee'))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Desactivar un empleado (eliminación lógica)' })
  @ApiParam({
    name: 'id',
    description: 'UUID del empleado a desactivar',
  })
  @ApiResponse({
    status: 200,
    description: 'Empleado desactivado correctamente.',
  })
  @ApiResponse({
    status: 404,
    description: 'Empleado no encontrado.',
  })
  remove(@Param('id') id: string) {
    return this.empleadosService.remove(id);
  }
}
