import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto.user';
import { IErrorsTypeORM } from 'src/interfaces/error.response';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/auth.entity';

import * as bcrypt from 'bcrypt';
import { LoginUserDto } from './dto/Login-user.dto';
import { JwtPayload } from './interfaces/jwt-payload';
import { JwtService } from '@nestjs/jwt';
import { CloudinaryService } from 'src/cloudinary/cloudinary.service';
import { TurnstileService } from './services/turnstile.service';
import { UpdateUserDto } from './dto/update-auth.dto';
import { CryptoService } from 'src/crypto/crypto.service';
import { subject } from '@casl/ability';
import { ValidRoles } from './interfaces/valid-roles';
import { CaslAbilityFactory } from '../casl/casl-ability.factory';
import { toEmployeeResponse } from '../empleados/mappers/employee-response.mapper';
import {
  ActivityService,
  LogActivityInput,
} from 'src/empleados/activity-service/activity-service.service';
import { type SafeUser, toSafeUser } from './dto/user-response.dto';

export { type SafeUser, toSafeUser };

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly turnstileService: TurnstileService,
    private readonly cryptoService: CryptoService,
    private readonly activityService: ActivityService,
    private readonly caslAbilityFactory: CaslAbilityFactory = new CaslAbilityFactory(),
  ) {}

  async create(secureUrl, publicId, CreateUserDto: CreateUserDto) {
    try {
      const { password, ...UserData } = CreateUserDto;
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = this.userRepository.create({
        ...UserData,
        imagen: secureUrl ?? CreateUserDto.imagen,
        publicId: publicId ?? CreateUserDto.publicId,
        password: hashedPassword,
      });

      await this.userRepository.save(user);
      return toSafeUser(user);
    } catch (error: any) {
      this.handleDBErrors(error);
    }
  }

  async login(loginUserDto: LoginUserDto, clientIp?: string) {
    const { email, password, turnstileToken } = loginUserDto;

    // 1. Anti-Bot Verification (Cloudflare Turnstile)
    await this.turnstileService.verifyToken(turnstileToken, clientIp);

    // 2. Query User
    const user = await this.userRepository.findOne({
      where: { email },
      select: {
        email: true,
        password: true,
        id: true,
        fullName: true,
        isActive: true,
        roles: true,
        cedula: true,
        telefono: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        lastFailedAttemptAt: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const now = Date.now();

    // 3. Account Lockout Check
    if (user.lockedUntil && new Date() < new Date(user.lockedUntil)) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((new Date(user.lockedUntil).getTime() - now) / 60000),
      );
      throw new HttpException(
        {
          statusCode: HttpStatus.LOCKED,
          error: 'Locked',
          message: `Cuenta bloqueada temporalmente por seguridad. Intente nuevamente en ${remainingMinutes} minuto(s).`,
        },
        HttpStatus.LOCKED,
      );
    }

    // 3.1 Sliding Window Expiry (1 hour TTL on failed attempts)
    // If the account is not actively locked and more than 1 hour passed since the last failure, reset counter
    const ONE_HOUR_MS = 60 * 60 * 1000;
    if (
      user.failedLoginAttempts > 0 &&
      user.lastFailedAttemptAt &&
      now - new Date(user.lastFailedAttemptAt).getTime() > ONE_HOUR_MS
    ) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      user.lastFailedAttemptAt = null;
    }

    // 4. Password Verification
    const passwordValid = await bcrypt.compare(password, user.password);
    if (!passwordValid) {
      user.lastFailedAttemptAt = new Date();
      const attempts = (Number(user.failedLoginAttempts) || 0) + 1;
      user.failedLoginAttempts = attempts;
      const remaining = Math.max(0, 5 - attempts);

      if (attempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes lockout
        await this.userRepository.save(user);
        throw new HttpException(
          {
            statusCode: HttpStatus.LOCKED,
            error: 'Locked',
            message:
              'Cuenta bloqueada por 15 minutos debido a 5 intentos fallidos consecutivos.',
          },
          HttpStatus.LOCKED,
        );
      }

      await this.userRepository.save(user);
      throw new UnauthorizedException(
        `Credenciales inválidas. Le quedan ${remaining} intento(s) antes del bloqueo temporal de la cuenta.`,
      );
    }

    // 5. Successful Login: Reset all failure counters and timestamps
    if (
      user.failedLoginAttempts > 0 ||
      user.lockedUntil ||
      user.lastFailedAttemptAt
    ) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      user.lastFailedAttemptAt = null;
      await this.userRepository.save(user);
    }

    return {
      ...toSafeUser(user, this.caslAbilityFactory.packRulesForUser(user)),
      token: this.getJWTToken({
        id: user.id,
        tokenVersion: user.tokenVersion ?? 1,
      }),
    };
  }

  async revokeTokenIfPresent(rawToken?: string): Promise<void> {
    if (!rawToken) return;
    try {
      const payload = this.jwtService.verify<JwtPayload>(rawToken);
      if (payload?.id && typeof this.userRepository.increment === 'function') {
        await this.userRepository.increment(
          { id: payload.id },
          'tokenVersion',
          1,
        );
      }
    } catch {
      // Ignore expired/invalid tokens on logout so cookie clearing never fails
    }
  }

  async getMyEmployeeProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      relations: {
        employee: {
          periodAssignments: { academicPeriod: true },
          activities: true,
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    const employeeView = user.employee
      ? toEmployeeResponse(user.employee)
      : null;

    let digitalIdToken: string | null = null;
    if (employeeView) {
      digitalIdToken = this.cryptoService.encryptPayload(
        {
          employeeId: employeeView.userId,
          userId: user.id,
          cedula: user.cedula || '',
          fullName: user.fullName,
          cargo: employeeView.position,
          issuedAt: new Date().toISOString(),
        },
        'EDID',
      );
    }

    return {
      user: toSafeUser(user, this.caslAbilityFactory.packRulesForUser(user)),
      employee: employeeView,
      digitalIdToken,
    };
  }

  private getJWTToken(payload: JwtPayload) {
    const token = this.jwtService.sign(payload);
    return token;
  }

  private handleDBErrors(error: IErrorsTypeORM): never {
    if (error.code === '23505') {
      const detail = String(error.detail ?? '').toLowerCase();
      if (detail.includes('(email)')) {
        throw new BadRequestException(
          'Ya existe un usuario registrado con ese correo electrónico.',
        );
      }
      if (detail.includes('(cedula)')) {
        throw new BadRequestException(
          'Ya existe un usuario registrado con esa cédula.',
        );
      }
      throw new BadRequestException(
        'Ya existe un registro con alguno de los datos ingresados.',
      );
    }
    this.logger.error('Error inesperado de base de datos en AuthService', error);
    throw new InternalServerErrorException('Check the server logs');
  }

  checkAuthStatus(user: User): SafeUser {
    return toSafeUser(user, this.caslAbilityFactory.packRulesForUser(user));
  }

  async update(
    userId: string,
    secureUrl: string | undefined,
    publicId: string | undefined,
    updateUserDto: UpdateUserDto,
    requestingUser?: User, // ← usuario autenticado
  ) {
    const isSelfUpdate = requestingUser?.id === userId;
    const actorAbility = requestingUser
      ? this.caslAbilityFactory.createForUser(requestingUser)
      : undefined;

    const { currentPassword, newPassword, removePhoto, ...profileData } =
      updateUserDto;

    const userActual = await this.userRepository.findOne({
      where: { id: userId },
      select: {
        id: true,
        password: true,
        publicId: true,
        fullName: true,
        email: true,
        roles: true,
        tokenVersion: true,
      },
    });

    if (!userActual) throw new UnauthorizedException('Usuario no encontrado');

    const canUpdateTarget = Boolean(
      actorAbility?.can(
        'update',
        subject('User', { id: userActual.id, roles: userActual.roles }),
      ),
    );
    const isAdminAction = Boolean(actorAbility && !isSelfUpdate && canUpdateTarget);

    if (requestingUser && !isSelfUpdate && !canUpdateTarget) {
      throw new ForbiddenException(
        'Solo el Administrador del Sistema puede modificar su propia cuenta.',
      );
    }

    const activities: LogActivityInput[] = [];

    if (profileData.fullName && profileData.fullName !== userActual.fullName) {
      activities.push({
        tipo: 'Actualización de Perfil',
        descripcion: 'Nombre actualizado',
        detalle: `Nombre cambiado a "${profileData.fullName}"`,
      });
    }

    if (profileData.email && profileData.email !== userActual.email) {
      activities.push({
        tipo: 'Actualización de Perfil',
        descripcion: 'Correo actualizado',
        detalle: `Correo cambiado a "${profileData.email}"`,
      });
    }

    if (newPassword) {
      activities.push({
        tipo: 'Cambio de Contraseña',
        descripcion: 'Contraseña actualizada',
        detalle: isAdminAction
          ? 'Contraseña restablecida por un administrador'
          : 'El empleado cambió su contraseña',
        destacada: true,
      });
    }

    if (secureUrl) {
      activities.push({
        tipo: 'Actualización de Perfil',
        descripcion: 'Foto de perfil actualizada',
        detalle: 'Nueva foto de perfil subida',
      });
    }

    if (removePhoto) {
      activities.push({
        tipo: 'Actualización de Perfil',
        descripcion: 'Foto de perfil eliminada',
        detalle: 'Foto de perfil removida',
      });
    }

    // ── Contraseña ────────────────────────────────────────────────────────
    if (newPassword) {
      if (isAdminAction) {
        // Admin editando a otro usuario: permite recuperación sin exigir clave actual
      } else if (!currentPassword) {
        throw new BadRequestException(
          'Debes proporcionar la contraseña actual para poder cambiarla',
        );
      } else if (!(await bcrypt.compare(currentPassword, userActual.password))) {
        throw new BadRequestException('La contraseña actual es incorrecta');
      }
    }

    // ── Foto ──────────────────────────────────────────────────────────────
    let imagenUpdate:
      { imagen: string | null; publicId: string | null } | undefined;

    if (secureUrl) {
      if (userActual.publicId)
        await this.cloudinaryService.deleteFile(userActual.publicId);
      imagenUpdate = { imagen: secureUrl, publicId: publicId! };
    } else if (removePhoto && userActual.publicId) {
      await this.cloudinaryService.deleteFile(userActual.publicId);
      imagenUpdate = { imagen: null, publicId: null };
    }

    const hashedPassword = newPassword ? await bcrypt.hash(newPassword, 10) : undefined;
    const user = await this.userRepository.preload({
      id: userId,
      ...profileData,
      ...imagenUpdate,
      ...(hashedPassword
        ? {
            password: hashedPassword,
            tokenVersion: (userActual.tokenVersion ?? 1) + 1,
          }
        : {}),
    });

    if (!user) throw new UnauthorizedException('Usuario no encontrado');

    try {
      const result = await this.userRepository.save(user);
      await this.activityService.logMany(userId, activities);
      return toSafeUser(
        result,
        isSelfUpdate ? this.caslAbilityFactory.packRulesForUser(result) : undefined,
      );
    } catch (error: any) {
      this.handleDBErrors(error);
    }
  }

  async signSessionCookieToken(userId: string): Promise<string | null> {
    const u = await this.userRepository.findOne({
      where: { id: userId },
      select: { id: true, tokenVersion: true },
    });
    if (!u) return null;
    return this.getJWTToken({
      id: u.id,
      tokenVersion: u.tokenVersion ?? 1,
    });
  }

  async updateUserRoles(
    targetUserId: string,
    roles: ValidRoles[],
    actor: User,
  ) {
    const uniqueRoles = Array.from(new Set(roles));
    const target = await this.userRepository.findOne({
      where: { id: targetUserId },
    });

    if (!target) {
      throw new NotFoundException(
        `Usuario con ID ${targetUserId} no encontrado.`,
      );
    }

    const actorAbility = this.caslAbilityFactory.createForUser(actor);
    if (uniqueRoles.includes(ValidRoles.superAdmin)) {
      throw new ForbiddenException(
        'El rol super-admin es exclusivo del Administrador del Sistema y no puede asignarse ni modificarse.',
      );
    }

    const willHaveAdmin = this.caslAbilityFactory
      .createForUser({ id: target.id, roles: uniqueRoles })
      .can('manage', 'Employee');
    const canUpdateTargetRole = actorAbility.can(
      'updateRole',
      subject('User', { id: target.id, roles: target.roles }),
    );

    if (target.id === actor.id && (!canUpdateTargetRole || !willHaveAdmin)) {
      throw new ForbiddenException(
        'No puedes quitarte el rol de administrador a tu propia cuenta.',
      );
    }

    if (!canUpdateTargetRole) {
      throw new ForbiddenException(
        'El rol super-admin es exclusivo del Administrador del Sistema y no puede asignarse ni modificarse.',
      );
    }

    const wasAdmin = this.caslAbilityFactory
      .createForUser(target)
      .can('manage', 'Employee');
    if (wasAdmin && !willHaveAdmin) {
      const allUsers = await this.userRepository.find({
        where: { isActive: true },
      });
      const activeAdminsCount = allUsers.filter((u) =>
        this.caslAbilityFactory.createForUser(u).can('manage', 'Employee'),
      ).length;

      if (activeAdminsCount <= 1) {
        throw new BadRequestException(
          'Debe permanecer al menos un administrador activo en el sistema.',
        );
      }
    }

    target.roles = uniqueRoles;
    target.tokenVersion = (target.tokenVersion ?? 1) + 1;

    const updated = await this.userRepository.save(target);
    return toSafeUser(updated);
  }
}
