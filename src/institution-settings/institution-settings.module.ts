import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from '../empleados/entities/employee.entity';
import { InstitutionSettings } from './entities/institution-settings.entity';
import { InstitutionSettingsController } from './institution-settings.controller';
import { InstitutionSettingsRepository } from './institution-settings.repository';
import { InstitutionSettingsService } from './institution-settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([InstitutionSettings, Employee])],
  controllers: [InstitutionSettingsController],
  providers: [InstitutionSettingsRepository, InstitutionSettingsService],
  exports: [InstitutionSettingsRepository, InstitutionSettingsService],
})
export class InstitutionSettingsModule implements OnModuleInit {
  private readonly logger = new Logger(InstitutionSettingsModule.name);

  constructor(
    private readonly institutionSettingsService: InstitutionSettingsService,
  ) {}

  async onModuleInit() {
    try {
      await this.institutionSettingsService.ensureSeeded();
    } catch (error) {
      this.logger.warn(
        `No se pudo inicializar automáticamente InstitutionSettings: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
