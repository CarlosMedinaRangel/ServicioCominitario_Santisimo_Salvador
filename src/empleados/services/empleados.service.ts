import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { subject } from '@casl/ability';
import * as bcrypt from 'bcrypt';
import { CreateEmpleadoDto } from '../dto/create-empleado.dto';
import { CreateCompleteEmployeeDto } from '../dto/create-complete-employee.dto';
import { UpdateEmpleadoDto } from '../dto/update-empleado.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, Brackets } from 'typeorm';
import { Employee } from '../entities/employee.entity';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
import { Activity } from '../entities/activity.entity';
import { User } from 'src/auth/entities/auth.entity';
import { CaslAbilityFactory } from 'src/casl/casl-ability.factory';
import { IErrorsTypeORM } from 'src/interfaces/error.response';
import { CryptoService } from 'src/crypto/crypto.service';
import { AcademicPeriodsService } from 'src/academic-periods/academic-periods.service';
import { AvecCatalogsService } from 'src/avec-catalogs/avec-catalogs.service';
import { EmployeeUpsertService } from './employee-upsert.service';
import { toEmployeeResponse } from '../mappers/employee-response.mapper';
import { formatCedulaLookupCandidates } from '../utils/excel-parser.util';
import {
  ActivityService,
  LogActivityInput,
} from '../activity-service/activity-service.service';

@Injectable()
export class EmpleadosService {
  private readonly logger = new Logger('EmpleadosService');

  constructor(
    @InjectRepository(Employee)
    private readonly employeeRepository: Repository<Employee>,
    @InjectRepository(Activity)
    private readonly activityRepository: Repository<Activity>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly cryptoService: CryptoService,
    private readonly dataSource: DataSource,
    private readonly activityService: ActivityService,
    private readonly employeeUpsertService: EmployeeUpsertService,
    private readonly academicPeriodsService: AcademicPeriodsService,
    @Optional()
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
    @Optional()
    private readonly avecCatalogsService?: AvecCatalogsService,
  ) {}

  private async resolveViewPositions<
    T extends {
      position: string;
      cargoCode?: string | null;
      employeeType?: string;
      user?: { sexo?: string | null };
    },
  >(views: T[]): Promise<T[]> {
    if (!this.avecCatalogsService || views.length === 0) return views;
    const resolver = await this.avecCatalogsService.getCargoLabelResolver();
    for (const view of views) {
      const code = view.cargoCode ?? view.position;
      const resolved = resolver(code, view.user?.sexo, view.employeeType);
      if (resolved) {
        view.position = resolved;
      }
    }
    return views;
  }

  async create(createEmpleadoDto: CreateEmpleadoDto) {
    const user = await this.userRepository.findOneBy({
      id: createEmpleadoDto.userId,
    });

    if (!user) {
      throw new BadRequestException(
        `No existe un usuario con id ${createEmpleadoDto.userId}`,
      );
    }

    if (
      !this.caslAbilityFactory
        .createForUser(user)
        .can('linkEmployee', subject('User', { id: user.id, roles: user.roles }))
    ) {
      throw new ForbiddenException(
        'La cuenta del Administrador del Sistema no puede vincularse a una ficha laboral de empleado.',
      );
    }

    const targetType = createEmpleadoDto.employeeType ?? EmployeeType.DOCENTE;

    return await this.dataSource.transaction(async (manager) => {
      const { employee, academicPeriod } =
        await this.employeeUpsertService.upsertWithPeriodAssignment(manager, {
          userId: user.id,
          academicPeriodId: createEmpleadoDto.academicPeriodId,
          hireDate: createEmpleadoDto.hireDate,
          religion: createEmpleadoDto.religion,
          hireDateAvec: createEmpleadoDto.hireDateAvec,
          academicTitleCode: createEmpleadoDto.academicTitleCode,
          postgraduateLevel: createEmpleadoDto.postgraduateLevel,
          employeeType: targetType,
          position: createEmpleadoDto.position,
          cargoCode: createEmpleadoDto.cargoCode,
          educationLevelCode: createEmpleadoDto.educationLevelCode,
          categorySystem: createEmpleadoDto.categorySystem,
          weeklyHours: createEmpleadoDto.weeklyHours,
          work_time: createEmpleadoDto.work_time,
          hours_per_day: createEmpleadoDto.hours_per_day,
          work_schedule: createEmpleadoDto.work_schedule,
        });

      const fullEmployee = await manager.findOne(Employee, {
        where: { userId: employee.userId },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
        },
      });

      return fullEmployee
        ? toEmployeeResponse(fullEmployee, academicPeriod.id)
        : null;
    });
  }

  async createComplete(
    dto: CreateCompleteEmployeeDto,
    secureUrl?: string,
    publicId?: string,
  ) {
    const targetType = dto.employeeType ?? EmployeeType.DOCENTE;
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    try {
      return await this.dataSource.transaction(async (manager) => {
        const user = manager.create(User, {
          email: dto.email.toLowerCase().trim(),
          password: hashedPassword,
          fullName: dto.fullName.trim(),
          cedula: dto.cedula.trim().toUpperCase(),
          telefono: dto.telefono.trim(),
          sexo: dto.sexo,
          imagen: secureUrl,
          publicId,
        });
        await manager.save(User, user);

        const { employee, academicPeriod } =
          await this.employeeUpsertService.upsertWithPeriodAssignment(manager, {
            userId: user.id,
            academicPeriodId: dto.academicPeriodId,
            hireDate: dto.hireDate,
            religion: dto.religion,
            hireDateAvec: dto.hireDateAvec,
            academicTitleCode: dto.academicTitleCode,
            postgraduateLevel: dto.postgraduateLevel,
            employeeType: targetType,
            position: dto.position,
            cargoCode: dto.cargoCode,
            educationLevelCode: dto.educationLevelCode,
            categorySystem: dto.categorySystem,
            weeklyHours: dto.weeklyHours,
            work_time: dto.work_time,
            hours_per_day: dto.hours_per_day,
            work_schedule: dto.work_schedule,
          });

        const fullEmployee = await manager.findOne(Employee, {
          where: { userId: employee.userId },
          relations: {
            user: true,
            periodAssignments: { academicPeriod: true },
          },
        });

        return fullEmployee
          ? toEmployeeResponse(fullEmployee, academicPeriod.id)
          : null;
      });
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      if (error?.code === '23505') {
        throw new BadRequestException(
          error.detail || 'Ya existe un usuario con ese correo o cédula.',
        );
      }
      this.logger.error(error);
      throw new InternalServerErrorException(
        'Error al registrar el empleado de forma atómica.',
      );
    }
  }

  async findAll(
    status?: string,
    page?: number,
    limit?: number,
    search?: string,
    position?: string,
    employeeType?: string,
    academicPeriodId?: string,
  ) {
    const targetPeriodId =
      academicPeriodId ??
      (await this.academicPeriodsService.findActiveOptional())?.id;

    const qb = this.employeeRepository
      .createQueryBuilder('emp')
      .leftJoinAndSelect('emp.user', 'user');

    if (targetPeriodId) {
      qb.leftJoinAndSelect(
        'emp.periodAssignments',
        'assignment',
        'assignment.academicPeriodId = :targetPeriodId',
        { targetPeriodId },
      );
    } else {
      qb.leftJoinAndSelect('emp.periodAssignments', 'assignment');
    }

    qb.leftJoinAndSelect('assignment.academicPeriod', 'period');

    if (status === 'inactive') {
      qb.andWhere('user.isActive = :isActive', { isActive: false });
    } else if (status !== 'all') {
      qb.andWhere('user.isActive = :isActive', { isActive: true });
    }

    if (position && position !== 'Todos') {
      qb.andWhere('assignment.position = :position', { position });
    }

    if (employeeType && employeeType !== 'Todos') {
      qb.andWhere('assignment.employeeType = :employeeType', { employeeType });
    }

    const trimmedSearch = search?.trim();
    if (trimmedSearch) {
      const cleanSearch = `%${trimmedSearch}%`;
      const isCedulaPattern =
        /^[VEJG]?[-.\s]*\d[\d.\s]*$/i.test(trimmedSearch);
      const rawDigits = trimmedSearch.replace(/\D/g, '');

      qb.andWhere(
        new Brackets((subQb) => {
          subQb
            .where('user.fullName ILIKE :cleanSearch', { cleanSearch })
            .orWhere('user.email ILIKE :cleanSearch', { cleanSearch })
            .orWhere('user.cedula ILIKE :cleanSearch', { cleanSearch });
          if (isCedulaPattern && rawDigits) {
            subQb.orWhere('user.cedula ILIKE :rawDigitsSearch', {
              rawDigitsSearch: `%${rawDigits}%`,
            });
          }
        }),
      );
    }

    qb.orderBy('user.fullName', 'ASC');

    // Modo paginado si se pasa 'page'
    if (page !== undefined && page !== null) {
      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.max(1, Math.min(100, Number(limit) || 20));
      const skip = (pageNum - 1) * limitNum;

      const [rows, total] = await qb.skip(skip).take(limitNum).getManyAndCount();
      const data = await this.resolveViewPositions(
        rows.map((emp) => toEmployeeResponse(emp, targetPeriodId)),
      );

      return {
        data,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      };
    }

    // Modo array completo
    const rows = await qb.getMany();
    return this.resolveViewPositions(
      rows.map((emp) => toEmployeeResponse(emp, targetPeriodId)),
    );
  }

  async getCounts() {
    const total = await this.employeeRepository.count();
    const active = await this.employeeRepository.count({
      where: { user: { isActive: true } },
    });
    const inactive = await this.employeeRepository.count({
      where: { user: { isActive: false } },
    });

    return { total, active, inactive };
  }

  async findOne(id: string, academicPeriodId?: string) {
    let employee: Employee | null = null;

    // Try UUID format (userId)
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (uuidRegex.test(id)) {
      employee = await this.employeeRepository.findOne({
        where: { userId: id },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
        },
      });
    }

    // Try cedula lookup
    if (!employee) {
      const candidates = formatCedulaLookupCandidates(id);
      let user: User | null = null;
      for (const candidate of candidates) {
        user = await this.userRepository.findOneBy({ cedula: candidate });
        if (user) break;
      }
      if (user) {
        employee = await this.employeeRepository.findOne({
          where: { userId: user.id },
          relations: {
            user: true,
            periodAssignments: { academicPeriod: true },
          },
        });
      }
    }

    if (!employee) {
      throw new BadRequestException(`No hay empleado con este "${id}" ID`);
    }

    const [view] = await this.resolveViewPositions([
      toEmployeeResponse(employee, academicPeriodId),
    ]);

    let digitalIdToken: string | null = employee.digitalIdToken ?? null;
    if (!digitalIdToken && typeof this.employeeRepository.findOne === 'function') {
      const tokenRow = await this.employeeRepository.findOne({
        where: { userId: employee.userId },
        select: { userId: true, digitalIdToken: true },
      });
      digitalIdToken = tokenRow?.digitalIdToken ?? null;
    }

    if (!digitalIdToken) {
      digitalIdToken = this.cryptoService.encryptPayload(
        {
          employeeId: view.userId,
          userId: view.user!.id,
          cedula: view.user!.cedula || '',
          fullName: view.user!.fullName,
          issuedAt: new Date().toISOString(),
        },
        'EDID',
      );
      if (typeof this.employeeRepository.update === 'function') {
        await this.employeeRepository.update(employee.userId, {
          digitalIdToken,
        });
      }
    }

    return {
      ...view,
      digitalIdToken,
    };
  }

  async findActivities(employeeId: string) {
    return this.activityRepository.find({
      where: { employeeId },
      order: { timestamp: 'DESC' },
    });
  }

  async update(id: string, updateEmpleadoDto: UpdateEmpleadoDto) {
    const employee = await this.findOne(id, updateEmpleadoDto.academicPeriodId);

    const activities: LogActivityInput[] = [];

    const result = await this.dataSource.transaction(async (manager) => {
      const { assignment, academicPeriod } =
        await this.employeeUpsertService.upsertWithPeriodAssignment(manager, {
          userId: employee.userId,
          academicPeriodId: updateEmpleadoDto.academicPeriodId,
          hireDate: updateEmpleadoDto.hireDate,
          religion: updateEmpleadoDto.religion,
          hireDateAvec: updateEmpleadoDto.hireDateAvec,
          academicTitleCode: updateEmpleadoDto.academicTitleCode,
          postgraduateLevel: updateEmpleadoDto.postgraduateLevel,
          employeeType: updateEmpleadoDto.employeeType,
          position: updateEmpleadoDto.position,
          cargoCode: updateEmpleadoDto.cargoCode,
          educationLevelCode: updateEmpleadoDto.educationLevelCode,
          categorySystem: updateEmpleadoDto.categorySystem,
          weeklyHours: updateEmpleadoDto.weeklyHours,
          work_time: updateEmpleadoDto.work_time,
          hours_per_day: updateEmpleadoDto.hours_per_day,
          work_schedule: updateEmpleadoDto.work_schedule,
        });

      if (
        updateEmpleadoDto.employeeType &&
        updateEmpleadoDto.employeeType !== employee.employeeType
      ) {
        activities.push({
          tipo: 'Actualización Laboral',
          descripcion: 'Tipo de empleado actualizado',
          detalle: `Clasificación cambiada a "${assignment.employeeType}"`,
        });
      }

      if (
        updateEmpleadoDto.position &&
        updateEmpleadoDto.position !== employee.position
      ) {
        activities.push({
          tipo: 'Actualización Laboral',
          descripcion: 'Cargo actualizado',
          detalle: `Cargo cambiado a "${updateEmpleadoDto.position}"`,
        });
      }

      if (
        updateEmpleadoDto.weeklyHours !== undefined &&
        updateEmpleadoDto.weeklyHours !== employee.weeklyHours
      ) {
        activities.push({
          tipo: 'Actualización Laboral',
          descripcion: 'Horas semanales actualizadas',
          detalle: `Carga horaria cambiada a ${updateEmpleadoDto.weeklyHours}h/sem`,
        });
      }

      const fullEmployee = await manager.findOne(Employee, {
        where: { userId: employee.userId },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
        },
      });

      return fullEmployee
        ? toEmployeeResponse(fullEmployee, academicPeriod.id)
        : null;
    });

    void this.activityService.logMany(employee.userId, activities);
    return result;
  }

  async updateByUserId(userId: string, dto: UpdateEmpleadoDto) {
    const employee = await this.employeeRepository.findOne({
      where: { userId },
    });

    if (!employee) {
      throw new NotFoundException('No tienes datos de empleado registrados');
    }

    // Reutiliza el método update existente con el id real del empleado
    return this.update(employee.userId, dto);
  }

  private async ensureAnotherActiveAdminRemains(targetUser: User) {
    if (!this.caslAbilityFactory.createForUser(targetUser).can('manage', 'Employee')) {
      return;
    }
    if (typeof this.userRepository.find !== 'function') return;

    const activeUsers = await this.userRepository.find({
      where: { isActive: true },
    });
    const activeAdminsCount = activeUsers.filter((u) =>
      this.caslAbilityFactory.createForUser(u).can('manage', 'Employee'),
    ).length;

    if (activeAdminsCount <= 1) {
      throw new BadRequestException(
        'Debe permanecer al menos un administrador activo en el sistema.',
      );
    }
  }

  async remove(id: string) {
    const employee = await this.findOne(id);
    const user = await this.userRepository.findOneBy({ id: employee.userId });
    if (!user) {
      throw new NotFoundException(`Usuario no encontrado para el empleado ${id}`);
    }

    await this.ensureAnotherActiveAdminRemains(user);

    try {
      user.isActive = false;
      await this.userRepository.save(user);
      if (typeof this.userRepository.increment === 'function') {
        await this.userRepository.increment({ id: user.id }, 'tokenVersion', 1);
      }
      return {
        message: `Empleado ${user.fullName} desactivado exitosamente (eliminación lógica)`,
        userId: user.id,
        isActive: false,
      };
    } catch (error: any) {
      this.handleExceptions(error);
    }
  }

  async toggleStatus(id: string) {
    const employee = await this.findOne(id);
    const user = await this.userRepository.findOneBy({ id: employee.userId });
    if (!user) {
      throw new NotFoundException(`Usuario no encontrado para el empleado ${id}`);
    }

    if (user.isActive) {
      await this.ensureAnotherActiveAdminRemains(user);
    }

    try {
      user.isActive = !user.isActive;
      await this.userRepository.save(user);
      if (!user.isActive && typeof this.userRepository.increment === 'function') {
        await this.userRepository.increment({ id: user.id }, 'tokenVersion', 1);
      }
      return {
        message: `Empleado ${user.fullName} ${user.isActive ? 'activado' : 'desactivado'} exitosamente`,
        userId: user.id,
        isActive: user.isActive,
      };
    } catch (error: any) {
      this.handleExceptions(error);
    }
  }

  private handleExceptions(error: IErrorsTypeORM) {
    if (error.code === '23505') throw new BadRequestException(error.detail);
    this.logger.error(error);
    throw new InternalServerErrorException('Revisar el LOG');
  }
}
