import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateEmpleadoDto } from '../dto/create-empleado.dto';
import { UpdateEmpleadoDto } from '../dto/update-empleado.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In, Brackets, IsNull } from 'typeorm';
import { Employee } from '../entities/employee.entity';
import { EmployeeType } from '../entities/employee-period-assignment.entity';
import { Schedule } from '../entities/schedule.entity';
import { Group } from '../entities/group.entity';
import { Activity } from '../entities/activity.entity';
import { User } from 'src/auth/entities/auth.entity';
import {
  hasAdminAccess,
  isSuperUserRole,
} from 'src/auth/interfaces/valid-roles';
import { IErrorsTypeORM } from 'src/interfaces/error.response';
import { CryptoService } from 'src/crypto/crypto.service';
import { AcademicPeriodsService } from 'src/academic-periods/academic-periods.service';
import { EmployeeUpsertService } from './employee-upsert.service';
import { toEmployeeResponse } from '../mappers/employee-response.mapper';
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
    @InjectRepository(Schedule)
    private readonly scheduleRepository: Repository<Schedule>,
    @InjectRepository(Group)
    private readonly groupRepository: Repository<Group>,
    @InjectRepository(Activity)
    private readonly activityRepository: Repository<Activity>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly cryptoService: CryptoService,
    private readonly dataSource: DataSource,
    private readonly activityService: ActivityService,
    private readonly employeeUpsertService: EmployeeUpsertService,
    private readonly academicPeriodsService: AcademicPeriodsService,
  ) {}

  async create(createEmpleadoDto: CreateEmpleadoDto) {
    const user = await this.userRepository.findOneBy({
      id: createEmpleadoDto.userId,
    });

    if (!user) {
      throw new BadRequestException(
        `No existe un usuario con id ${createEmpleadoDto.userId}`,
      );
    }

    if (isSuperUserRole(user.roles)) {
      throw new ForbiddenException(
        'La cuenta del Administrador del Sistema no puede vincularse a una ficha laboral de empleado.',
      );
    }

    const targetType = createEmpleadoDto.employeeType ?? EmployeeType.DOCENTE;
    if (
      targetType !== EmployeeType.DOCENTE &&
      createEmpleadoDto.schedules?.length
    ) {
      throw new BadRequestException(
        'Solo el personal DOCENTE puede tener materias y horarios asignados.',
      );
    }

    return await this.dataSource.transaction(async (manager) => {
      const { employee, academicPeriod } =
        await this.employeeUpsertService.upsertWithPeriodAssignment(manager, {
          userId: user.id,
          academicPeriodId: createEmpleadoDto.academicPeriodId,
          start_date: createEmpleadoDto.start_date,
          employeeType: targetType,
          position: createEmpleadoDto.position,
          work_time: createEmpleadoDto.work_time,
          hours_per_day: createEmpleadoDto.hours_per_day,
          work_schedule: createEmpleadoDto.work_schedule,
        });

      if (
        targetType === EmployeeType.DOCENTE &&
        createEmpleadoDto.schedules?.length
      ) {
        for (const scheduleDto of createEmpleadoDto.schedules) {
          const { groups, ...scheduleData } = scheduleDto;

          const schedule = manager.create(Schedule, {
            ...scheduleData,
            employeeId: employee.userId,
            academicPeriodId: academicPeriod.id,
          });
          await manager.save(schedule);

          if (groups?.length) {
            const newGroups = manager.create(
              Group,
              groups.map((g) => ({
                ...g,
                employeeId: employee.userId,
                scheduleId: schedule.id,
                academicPeriodId: academicPeriod.id,
              })),
            );
            await manager.save(newGroups);
          }
        }
      }

      const fullEmployee = await manager.findOne(Employee, {
        where: { userId: employee.userId },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
          schedules: {
            groups: true,
          },
        },
      });

      return fullEmployee
        ? toEmployeeResponse(fullEmployee, academicPeriod.id)
        : null;
    });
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
      const data = rows.map((emp) => toEmployeeResponse(emp, targetPeriodId));

      return {
        data,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      };
    }

    // Modo array completo
    const rows = await qb.getMany();
    return rows.map((emp) => toEmployeeResponse(emp, targetPeriodId));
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
          schedules: {
            groups: true,
          },
        },
      });
    }

    // Try cedula lookup
    if (!employee) {
      let cedulaLimpia = id.replace(/\./g, '').toUpperCase();
      if (!cedulaLimpia.startsWith('V')) {
        cedulaLimpia = 'V' + cedulaLimpia;
      }
      const user = await this.userRepository.findOneBy({
        cedula: cedulaLimpia,
      });
      if (user) {
        employee = await this.employeeRepository.findOne({
          where: { userId: user.id },
          relations: {
            user: true,
            periodAssignments: { academicPeriod: true },
            schedules: {
              groups: true,
            },
          },
        });
      }
    }

    if (!employee) {
      throw new BadRequestException(`No hay empleado con este "${id}" ID`);
    }

    const view = toEmployeeResponse(employee, academicPeriodId);
    const targetPeriodId = academicPeriodId ?? view.academicPeriodId ?? undefined;
    if (targetPeriodId && view.schedules) {
      view.schedules = view.schedules.filter(
        (s) => !s.academicPeriodId || s.academicPeriodId === targetPeriodId,
      );
    }

    const digitalIdToken = this.cryptoService.encryptPayload(
      {
        employeeId: view.userId,
        userId: view.user!.id,
        cedula: view.user!.cedula || '',
        fullName: view.user!.fullName,
        cargo: view.position,
        issuedAt: new Date().toISOString(),
      },
      'EDID',
    );

    return {
      ...view,
      digitalIdToken,
    };
  }

  async findSchedules(employeeId: string, academicPeriodId?: string) {
    const targetPeriodId =
      academicPeriodId ??
      (await this.academicPeriodsService.findActiveOptional())?.id;

    return this.scheduleRepository.find({
      where: targetPeriodId
        ? [
            { employeeId, academicPeriodId: targetPeriodId },
            { employeeId, academicPeriodId: IsNull() },
          ]
        : { employeeId },
      order: { dias: 'ASC', horaInicio: 'ASC' },
    });
  }

  async findGroups(employeeId: string, academicPeriodId?: string) {
    const targetPeriodId =
      academicPeriodId ??
      (await this.academicPeriodsService.findActiveOptional())?.id;

    return this.groupRepository.find({
      where: targetPeriodId
        ? [
            { employeeId, academicPeriodId: targetPeriodId },
            { employeeId, academicPeriodId: IsNull() },
          ]
        : { employeeId },
    });
  }

  async findActivities(employeeId: string) {
    return this.activityRepository.find({
      where: { employeeId },
      order: { timestamp: 'DESC' },
    });
  }

  async update(id: string, updateEmpleadoDto: UpdateEmpleadoDto) {
    const employee = await this.findOne(id, updateEmpleadoDto.academicPeriodId);
    const targetType =
      updateEmpleadoDto.employeeType ?? employee.employeeType;

    if (
      targetType !== EmployeeType.DOCENTE &&
      updateEmpleadoDto.schedules?.length
    ) {
      throw new BadRequestException(
        'Solo el personal DOCENTE puede tener materias y horarios asignados.',
      );
    }

    const activities: LogActivityInput[] = [];

    const result = await this.dataSource.transaction(async (manager) => {
      const { assignment, academicPeriod } =
        await this.employeeUpsertService.upsertWithPeriodAssignment(manager, {
          userId: employee.userId,
          academicPeriodId: updateEmpleadoDto.academicPeriodId,
          start_date: updateEmpleadoDto.start_date,
          employeeType: updateEmpleadoDto.employeeType,
          position: updateEmpleadoDto.position,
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
        updateEmpleadoDto.work_schedule &&
        updateEmpleadoDto.work_schedule !== employee.work_schedule
      ) {
        activities.push({
          tipo: 'Actualización Laboral',
          descripcion: 'Horario laboral actualizado',
          detalle: `Nuevo horario: ${updateEmpleadoDto.work_schedule}`,
        });
      }

      if (
        updateEmpleadoDto.hours_per_day !== undefined &&
        updateEmpleadoDto.hours_per_day !== employee.hours_per_day
      ) {
        activities.push({
          tipo: 'Actualización Laboral',
          descripcion: 'Horas por día actualizadas',
          detalle: `Horas cambiadas a ${updateEmpleadoDto.hours_per_day}h/día`,
        });
      }

      if (updateEmpleadoDto.schedules !== undefined) {
        const periodSchedules = await manager.find(Schedule, {
          where: { employeeId: employee.userId },
        });
        const existingSchedules = periodSchedules.filter(
          (s) => !s.academicPeriodId || s.academicPeriodId === academicPeriod.id,
        );

        const incomingIds = updateEmpleadoDto.schedules
          .filter((s) => s.id)
          .map((s) => s.id!);

        const toDelete = existingSchedules.filter(
          (s) => !incomingIds.includes(s.id),
        );

        if (toDelete.length) {
          const scheduleIds = toDelete.map((s) => s.id);

          for (const s of toDelete) {
            activities.push({
              tipo: 'Materia Eliminada',
              descripcion: s.nombre,
              detalle: `Aula: ${s.aula}`,
            });
          }
          await manager.delete(Group, { scheduleId: In(scheduleIds) });
          await manager.delete(Schedule, { id: In(scheduleIds) });
        }

        for (const scheduleDto of updateEmpleadoDto.schedules) {
          const { groups, id: scheduleId, ...scheduleData } = scheduleDto;

          let schedule: Schedule;

          if (scheduleId) {
            await manager.update(
              Schedule,
              { id: scheduleId },
              {
                ...scheduleData,
                employeeId: employee.userId,
                academicPeriodId: academicPeriod.id,
              },
            );
            schedule = (await manager.findOne(Schedule, {
              where: { id: scheduleId },
            }))!;
          } else {
            schedule = manager.create(Schedule, {
              ...scheduleData,
              employeeId: employee.userId,
              academicPeriodId: academicPeriod.id,
            });
            activities.push({
              tipo: 'Nueva Materia',
              descripcion: scheduleDto?.nombre ?? '',
              detalle: `Aula: ${scheduleDto.aula}`,
              destacada: true,
            });
            await manager.save(schedule);
          }

          if (groups !== undefined) {
            const existingGroups = await manager.find(Group, {
              where: { scheduleId: schedule.id },
            });

            const incomingGroupIds = groups
              .filter((g) => g.id)
              .map((g) => g.id!);

            const groupsToDelete = existingGroups.filter(
              (g) => !incomingGroupIds.includes(g.id),
            );

            // ← aquí va, usando groupsToDelete (no toDelete)
            if (groupsToDelete.length) {
              for (const g of groupsToDelete) {
                activities.push({
                  tipo: 'Grupo Eliminado',
                  descripcion: g.nombre,
                  detalle: `${g.cantidadEstudiantes} estudiantes`,
                });
              }
              await manager.delete(Group, {
                id: In(groupsToDelete.map((g) => g.id)),
              });
            }

            for (const groupDto of groups) {
              const { id: groupId, ...groupData } = groupDto;

              if (groupId) {
                await manager.update(
                  Group,
                  { id: groupId },
                  {
                    ...groupData,
                    employeeId: employee.userId,
                    scheduleId: schedule.id,
                    academicPeriodId: academicPeriod.id,
                  },
                );
              } else {
                const newGroup = manager.create(Group, {
                  ...groupData,
                  employeeId: employee.userId,
                  scheduleId: schedule.id,
                  academicPeriodId: academicPeriod.id,
                });
                activities.push({
                  tipo: 'Nuevo Grupo',
                  descripcion: groupDto.nombre ?? '',
                  detalle: `${groupDto.cantidadEstudiantes} estudiantes`,
                  destacada: false,
                });
                await manager.save(newGroup);
              }
            }
          }
        }
      }

      const fullEmployee = await manager.findOne(Employee, {
        where: { userId: employee.userId },
        relations: {
          user: true,
          periodAssignments: { academicPeriod: true },
          schedules: { groups: true },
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
      relations: { schedules: true, groups: true },
    });

    if (!employee) {
      throw new NotFoundException('No tienes datos de empleado registrados');
    }

    // Reutiliza el método update existente con el id real del empleado
    return this.update(employee.userId, dto);
  }

  private async ensureAnotherActiveAdminRemains(targetUser: User) {
    if (!hasAdminAccess(targetUser.roles)) return;
    if (typeof this.userRepository.find !== 'function') return;

    const activeUsers = await this.userRepository.find({
      where: { isActive: true },
    });
    const activeAdminsCount = activeUsers.filter((u) =>
      hasAdminAccess(u.roles),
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
