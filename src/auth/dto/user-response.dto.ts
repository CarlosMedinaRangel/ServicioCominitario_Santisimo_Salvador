import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { PackRule } from '@casl/ability/extra';
import type { AppAbility } from '../../casl/casl-ability.factory';
import type { User } from '../entities/auth.entity';

export type AppPackRule = PackRule<AppAbility['rules'][number]>;

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  cedula?: string;
  telefono?: string;
  sexo?: 'M' | 'F' | null;
  imagen?: string | null;
  isActive: boolean;
  roles: string[];
  rules?: AppPackRule[];
}

export function toSafeUser(
  user: Partial<User>,
  rules?: AppPackRule[],
): SafeUser {
  return {
    id: user.id!,
    email: user.email!,
    fullName: user.fullName!,
    cedula: user.cedula,
    telefono: user.telefono,
    sexo: user.sexo ?? null,
    imagen: user.imagen ?? null,
    isActive: user.isActive ?? true,
    roles: user.roles ?? [],
    ...(rules !== undefined ? { rules } : {}),
  };
}

export class SafeUserResponseDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'elena.rodriguez@academia.edu' })
  email!: string;

  @ApiProperty({ example: 'Dr. Elena Rodríguez' })
  fullName!: string;

  @ApiPropertyOptional({ example: 'V30882924' })
  cedula?: string;

  @ApiPropertyOptional({ example: '04145550189' })
  telefono?: string;

  @ApiPropertyOptional({ enum: ['M', 'F'], nullable: true })
  sexo?: 'M' | 'F' | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  imagen?: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: ['user'], isArray: true, type: String })
  roles!: string[];

  @ApiPropertyOptional({
    isArray: true,
    type: Object,
    description: 'Reglas CASL empaquetadas para hidratación de capacidades en el cliente.',
  })
  rules?: AppPackRule[];
}
