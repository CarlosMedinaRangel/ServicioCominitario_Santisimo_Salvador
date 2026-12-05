import { Module, forwardRef } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/auth.entity';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtStrategy } from './strategies/jew.strategy';
import { CloudinaryModule } from 'src/cloudinary/cloudinary.module';
import { TurnstileService } from './services/turnstile.service';
import { UserRepository } from './repositories/user.repository';
import { EmpleadosModule } from 'src/empleados/empleados.module';

@Module({
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, TurnstileService, UserRepository],
  imports: [
    ConfigModule,
    CloudinaryModule,
    forwardRef(() => EmpleadosModule),
    TypeOrmModule.forFeature([User]),

    PassportModule.register({ defaultStrategy: 'jwt' }),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (ConfigService: ConfigService) => {
        return {
          secret: ConfigService.get('JWT_SECRET'),
          signOptions: {
            expiresIn: ConfigService.get('JWT_EXPIRES_IN') || '2h',
          },
        };
      },
    }),
  ],
  exports: [
    TypeOrmModule,
    UserRepository,
    JwtStrategy,
    PassportModule,
    JwtModule,
    CloudinaryModule,
  ],
})
export class AuthModule {}
