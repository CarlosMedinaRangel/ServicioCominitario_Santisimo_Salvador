import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../auth/entities/auth.entity';
import { CANONICAL_INSTITUTION_SETTINGS } from '../../institution-settings/data/institution-settings.canonical';
import { InstitutionSettings } from '../../institution-settings/entities/institution-settings.entity';

export interface SignatorySeedInput {
  director?: User;
  rector?: User;
}

function splitSignerPrefix(fullName: string): string {
  const match = fullName
    .trim()
    .match(
      /^((?:MSc\.?\s*Pbro\.?|Pbro\.?|MSc\.?|Prof[aª]?\.?|Lcdo\.?|Lcda\.?|Dr\.?|Dra\.?|Ing\.?))\s+/i,
    );
  return match ? match[1].trim() : '';
}

@Injectable()
export class InstitutionSettingsSeeder {
  constructor(
    @InjectRepository(InstitutionSettings)
    private readonly settingsRepo: Repository<InstitutionSettings>,
  ) {}

  async run(signatories?: SignatorySeedInput): Promise<{ count: number }> {
    const existing = await this.settingsRepo.findOne({
      where: { singletonKey: 'PRIMARY' },
    });

    if (!existing) {
      await this.settingsRepo.save(
        this.settingsRepo.create({
          ...CANONICAL_INSTITUTION_SETTINGS,
          ...(signatories?.director
            ? {
                signer1EmployeeUserId: signatories.director.id,
                signer1Prefix:
                  splitSignerPrefix(signatories.director.fullName) ||
                  CANONICAL_INSTITUTION_SETTINGS.signer1Prefix,
              }
            : {}),
          ...(signatories?.rector
            ? {
                signer2EmployeeUserId: signatories.rector.id,
                signer2Prefix:
                  splitSignerPrefix(signatories.rector.fullName) ||
                  CANONICAL_INSTITUTION_SETTINGS.signer2Prefix,
              }
            : {}),
        }),
      );
    }

    return { count: 1 };
  }
}
