import { Module } from '@nestjs/common';
import { AvecCatalogsModule } from '../avec-catalogs/avec-catalogs.module';
import { CaslModule } from '../casl/casl.module';
import { InstitutionSettingsModule } from '../institution-settings/institution-settings.module';
import { PayrollModule } from '../payroll/payroll.module';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    CaslModule,
    AvecCatalogsModule,
    PayrollModule,
    InstitutionSettingsModule,
  ],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
