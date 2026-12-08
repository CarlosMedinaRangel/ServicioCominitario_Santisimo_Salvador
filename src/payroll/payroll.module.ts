import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaslModule } from '../casl/casl.module';
import { PayrollImport } from './entities/payroll-import.entity';
import { PayrollSnapshot } from './entities/payroll-snapshot.entity';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { PayrollImportRepository } from './repositories/payroll-import.repository';
import { PayrollSnapshotRepository } from './repositories/payroll-snapshot.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([PayrollImport, PayrollSnapshot]),
    CaslModule,
  ],
  controllers: [PayrollController],
  providers: [
    PayrollService,
    PayrollImportRepository,
    PayrollSnapshotRepository,
  ],
  exports: [
    PayrollService,
    PayrollImportRepository,
    PayrollSnapshotRepository,
    TypeOrmModule,
  ],
})
export class PayrollModule {}
