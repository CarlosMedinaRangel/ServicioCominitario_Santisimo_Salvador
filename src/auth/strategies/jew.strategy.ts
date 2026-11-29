import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { User } from '../entities/auth.entity';
import { JwtPayload } from '../interfaces/jwt-payload';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Injectable, UnauthorizedException } from '@nestjs/common';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    ConfigService: ConfigService,
  ) {
    super({
      secretOrKey: ConfigService.get('JWT_SECRET') as string,
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req) => {
          if (req && req.cookies) {
            return req.cookies['__Host-auth_token'] || req.cookies['auth_token'] || null;
          }
          return null;
        },
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
    });
  }
  async validate(payload: JwtPayload): Promise<User> {
    const { id, tokenVersion } = payload;

    const user =
      typeof this.userRepository.createQueryBuilder === 'function'
        ? await this.userRepository
            .createQueryBuilder('user')
            .addSelect('user.tokenVersion')
            .where('user.id = :id', { id })
            .getOne()
        : await this.userRepository.findOneBy({ id });

    if (!user) {
      throw new UnauthorizedException('Token No valid');
    }

    if (!user.isActive) {
      throw new UnauthorizedException(`User Is inactive, talk with an admin`);
    }

    if (
      tokenVersion !== undefined &&
      user.tokenVersion !== undefined &&
      tokenVersion !== user.tokenVersion
    ) {
      throw new UnauthorizedException('Session revoked, please log in again');
    }

    return user;
  }
}
