import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Schedule } from '../../empleados/entities/schedule.entity';
import { SeededEmployees } from './employee.seeder';
import { SeededAcademicPeriods } from './academic-period.seeder';

export interface ScheduleSeederResult {
  schedulesCount: number;
  groupsCount: number;
}

@Injectable()
export class ScheduleSeeder {
  constructor(
    @InjectRepository(Schedule)
    private readonly scheduleRepository: Repository<Schedule>,
  ) {}

  async run(
    employees: SeededEmployees,
    periods: SeededAcademicPeriods,
  ): Promise<ScheduleSeederResult> {
    let totalSchedules = 0;
    let totalGroups = 0;
    const academicPeriodId = periods.active.id;

    // 1. Elena's Schedules & Groups (Docente Titular de Biología)
    const elenaSchedules = await this.scheduleRepository.save(
      this.scheduleRepository.create([
        {
          employeeId: employees.elena.userId,
          academicPeriodId,
          nombre: 'Biología Molecular III',
          aula: 'Lab 402',
          horaInicio: '09:00',
          horaFin: '11:30',
          dias: ['Lunes', 'Miércoles'],
          icono: 'flask',
          activa: true,
        },
        {
          employeeId: employees.elena.userId,
          academicPeriodId,
          nombre: 'Bioética Avanzada',
          aula: 'Aula 102',
          horaInicio: '14:00',
          horaFin: '16:00',
          dias: ['Martes'],
          icono: 'book',
          activa: false,
        },
        {
          employeeId: employees.elena.userId,
          academicPeriodId,
          nombre: 'Genética Aplicada',
          aula: 'Lab 305',
          horaInicio: '10:00',
          horaFin: '12:30',
          dias: ['Viernes'],
          icono: 'dna',
          activa: true,
        },
      ]),
    );
    totalSchedules += elenaSchedules.length;
    return { schedulesCount: totalSchedules, groupsCount: totalGroups };
  }
}

