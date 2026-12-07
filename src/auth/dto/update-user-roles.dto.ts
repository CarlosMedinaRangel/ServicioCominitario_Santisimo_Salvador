import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsEnum } from 'class-validator';
import { ValidRoles } from '../interfaces/valid-roles';

export class UpdateUserRolesDto {
  @ApiProperty({
    enum: ValidRoles,
    isArray: true,
    example: [ValidRoles.user, ValidRoles.admin],
    description: 'Lista de roles asignados al usuario',
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'El usuario debe conservar al menos un rol.' })
  @IsEnum(ValidRoles, {
    each: true,
    message: 'Cada rol debe ser válido (user, admin, super-admin).',
  })
  roles!: ValidRoles[];
}
