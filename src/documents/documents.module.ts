import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentVerification } from './entities/document-verification.entity';
import { DocumentVerificationRepository } from './document-verification.repository';
import { DocumentsService } from './documents.service';
import { DocumentsController } from './documents.controller';
import { AuthModule } from '../auth/auth.module';
import { User } from '../auth/entities/auth.entity';
import { EmployeePeriodAssignment } from '../empleados/entities/employee-period-assignment.entity';
import { EmployeePeriodAssignmentRepository } from '../empleados/repositories/employee-period-assignment.repository';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DocumentVerification,
      User,
      EmployeePeriodAssignment,
    ]),
    forwardRef(() => AuthModule),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    DocumentVerificationRepository,
    EmployeePeriodAssignmentRepository,
  ],
  exports: [
    DocumentsService,
    DocumentVerificationRepository,
    TypeOrmModule,
  ],
})
export class DocumentsModule {}
