import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Authorize } from '../casl/decorators/auth-policies.decorator';
import { InstitutionSettingsResponseDto } from './dto/institution-settings-response.dto';
import { SignerCandidateResponseDto } from './dto/signer-candidate-response.dto';
import { UpdateInstitutionSettingsDto } from './dto/update-institution-settings.dto';
import { InstitutionSettingsService } from './institution-settings.service';

@ApiTags('Institution Settings')
@ApiBearerAuth()
@Controller('institution-settings')
export class InstitutionSettingsController {
  constructor(
    private readonly institutionSettingsService: InstitutionSettingsService,
  ) {}

  @Get()
  @Authorize((ability) => ability.can('manage', 'InstitutionSettings'))
  @ApiOperation({
    summary: 'Obtener configuración institucional y firmantes vinculados (Solo Admin)',
    description:
      'Retorna membrete, códigos MPPE/AVEC, RIF, política salarial, cestaticket y firmantes resueltos por relación desde Employee.',
  })
  @ApiResponse({ status: 200, type: InstitutionSettingsResponseDto })
  @ApiResponse({ status: 403, description: 'Requiere privilegios administrativos.' })
  getSettings(): Promise<InstitutionSettingsResponseDto> {
    return this.institutionSettingsService.getSettings();
  }

  @Get('signer-candidates')
  @Authorize((ability) => ability.can('manage', 'InstitutionSettings'))
  @ApiOperation({
    summary: 'Listar candidatos elegibles para firmantes evaluados por CASL (Solo Admin)',
    description:
      'Retorna exclusivamente empleados activos con capacidad CASL administrativa, proyectados sin exponer roles ni campos sensibles.',
  })
  @ApiResponse({ status: 200, type: [SignerCandidateResponseDto] })
  @ApiResponse({ status: 403, description: 'Requiere privilegios administrativos.' })
  getSignerCandidates(): Promise<SignerCandidateResponseDto[]> {
    return this.institutionSettingsService.getSignerCandidates();
  }

  @Patch()
  @Authorize((ability) => ability.can('manage', 'InstitutionSettings'))
  @ApiOperation({
    summary: 'Actualizar configuración institucional y firmantes vinculados (Solo Admin)',
  })
  @ApiResponse({ status: 200, type: InstitutionSettingsResponseDto })
  @ApiResponse({ status: 400, description: 'Datos inválidos o firmante duplicado/inactivo.' })
  @ApiResponse({ status: 403, description: 'Requiere privilegios administrativos o firmante autorizado.' })
  updateSettings(
    @Body() dto: UpdateInstitutionSettingsDto,
  ): Promise<InstitutionSettingsResponseDto> {
    return this.institutionSettingsService.updateSettings(dto);
  }
}
