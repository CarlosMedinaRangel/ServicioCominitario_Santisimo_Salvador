import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicPeriod } from '../../academic-periods/entities/academic-period.entity';
import {
  CANONICAL_ACTIVE_PERIOD,
  CANONICAL_PREVIOUS_PERIOD,
} from '../data/academic-periods.canonical';

export interface SeededAcademicPeriods {
  previous: AcademicPeriod;
  active: AcademicPeriod;
}

@Injectable()
export class AcademicPeriodSeeder {
  constructor(
    @InjectRepository(AcademicPeriod)
    private readonly periodRepository: Repository<AcademicPeriod>,
  ) {}

  async run(): Promise<SeededAcademicPeriods> {
    const previous = await this.periodRepository.save(
      this.periodRepository.create(CANONICAL_PREVIOUS_PERIOD),
    );
    const active = await this.periodRepository.save(
      this.periodRepository.create(CANONICAL_ACTIVE_PERIOD),
    );

    return { previous, active };
  }
}
