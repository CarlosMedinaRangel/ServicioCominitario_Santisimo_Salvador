import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    example: 'nuevo_usuario@ejemplo.com',
    description: 'Correo electrónico único para el nuevo usuario',
  })
  @IsString()
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'SuperSecreto123!',
    description:
      'Contraseña para el nuevo usuario. Debe contener al menos una mayúscula, una minúscula y un número o carácter especial.',
    minLength: 6,
    maxLength: 50,
  })
  @IsString()
  @MinLength(6)
  @MaxLength(50)
  @Matches(/(?:(?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/, {
    message:
      'The password must have a Uppercase, lowercase letter and a number',
  })
  password!: string;

  @ApiProperty({
    example: 'Carlos Rodríguez',
    description: 'Nombre completo del usuario',
  })
  @IsString()
  @MinLength(1)
  fullName!: string;

  @ApiPropertyOptional({
    example: 'V12345678',
    description: 'Cédula de identidad (se normalizará automáticamente)',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  cedula?: string;

  @ApiPropertyOptional({
    example: '04121234567',
    description: 'Número de teléfono',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  telefono?: string;
  @IsOptional()
  @IsString()
  imagen?: string;

  @ApiHideProperty()
  @IsOptional()
  @IsString()
  publicId?: string;
}
