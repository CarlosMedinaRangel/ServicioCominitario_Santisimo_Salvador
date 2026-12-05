import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { User } from '../entities/auth.entity';

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  cedula?: string;
  telefono?: string;
  imagen?: string | null;
  isActive: boolean;
  roles: string[];
}

export function toSafeUser(user: Partial<User>): SafeUser {
  return {
    id: user.id!,
    email: user.email!,
    fullName: user.fullName!,
    cedula: user.cedula,
    telefono: user.telefono,
    imagen: user.imagen ?? null,
    isActive: user.isActive ?? true,
    roles: user.roles ?? [],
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

  @ApiPropertyOptional({ example: null, nullable: true })
  imagen?: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: ['user'], isArray: true, type: String })
  roles!: string[];
}

export class UserGovernanceResponseDto extends SafeUserResponseDto {
  @ApiProperty({
    example: true,
    description: 'Indica si la cuenta ya posee una ficha laboral en employees',
  })
  hasEmployee!: boolean;
}
