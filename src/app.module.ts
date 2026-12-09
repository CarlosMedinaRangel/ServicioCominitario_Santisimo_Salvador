import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { EmpleadosModule } from './empleados/empleados.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { PrinterModule } from './printer/printer.module';
import { AuthModule } from './auth/auth.module';
import { SeedModule } from './seed/seed.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { CryptoModule } from './crypto/crypto.module';
import { DocumentsModule } from './documents/documents.module';
import { HttpLoggerMiddleware } from './common/middleware/http-logger.middleware';

import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { UserThrottlerGuard } from './common/guards/user-throttler.guard';
import { CargoResolutionInterceptor } from './avec-catalogs/interceptors/cargo-resolution.interceptor';

import { AcademicPeriodsModule } from './academic-periods/academic-periods.module';
import { AvecCatalogsModule } from './avec-catalogs/avec-catalogs.module';
import { InstitutionSettingsModule } from './institution-settings/institution-settings.module';
import { PayrollModule } from './payroll/payroll.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CaslModule } from './casl/casl.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      expandVariables: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 30, // Global baseline: 30 requests per minute
      },
    ]),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: +process.env.DB_PORT!,
      database: process.env.DB_NAME,
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      autoLoadEntities: true,
      synchronize: process.env.NODE_ENV !== 'production',
      logging: ['error'],

      migrations: [__dirname + '/migrations/*{.ts,.js}'],
      migrationsRun: process.env.NODE_ENV === 'production',
    }),

    EmpleadosModule,

    AcademicPeriodsModule,

    AvecCatalogsModule,

    InstitutionSettingsModule,

    PayrollModule,

    NotificationsModule,

    CaslModule,

    PrinterModule,

    AuthModule,
    // 🛡️ SEGURIDAD: SeedModule solo se monta en desarrollo local. En producción no existe en el router.
    ...(process.env.NODE_ENV === 'development' ? [SeedModule] : []),
    CloudinaryModule,
    CryptoModule,
    DocumentsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: UserThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: CargoResolutionInterceptor,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(HttpLoggerMiddleware)
      .forRoutes({ path: '*path', method: RequestMethod.ALL });
  }
}
