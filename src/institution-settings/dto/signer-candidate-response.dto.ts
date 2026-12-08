import { ApiProperty } from '@nestjs/swagger';

export class SignerCandidateResponseDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ example: 'Prof. Sussy Margarita Morales' })
  fullName!: string;

  @ApiProperty({ example: 'V-10234567' })
  cedula!: string;

  @ApiProperty({ example: 'Directora' })
  position!: string;
}
