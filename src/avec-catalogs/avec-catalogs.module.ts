import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { AvecCatalogsController } from './avec-catalogs.controller';
import { AvecCatalogsRepository } from './avec-catalogs.repository';
import { AvecCatalogsService } from './avec-catalogs.service';
import { CANONICAL_AVEC_CATALOGS } from './data/avec-catalog.canonical';
import { AvecCatalog } from './entities/avec-catalog.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AvecCatalog]), AuthModule],
  controllers: [AvecCatalogsController],
  providers: [AvecCatalogsRepository, AvecCatalogsService],
  exports: [AvecCatalogsRepository, AvecCatalogsService],
})
export class AvecCatalogsModule implements OnModuleInit {
  private readonly logger = new Logger(AvecCatalogsModule.name);

  constructor(private readonly avecCatalogsRepo: AvecCatalogsRepository) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    const existing = await this.avecCatalogsRepo.find();
    const existingByExactKey = new Map<string, (typeof existing)[number]>();
    const existingByCode = new Map<string, (typeof existing)[number]>();
    for (const row of existing) {
      const rowScope = row.staffTypeScope ?? 'GLOBAL';
      const normCode = row.code.trim().toUpperCase();
      existingByExactKey.set(
        `${row.catalogType}:${normCode}:${rowScope}`,
        row,
      );
      existingByCode.set(`${row.catalogType}:${normCode}`, row);
    }

    let inserted = 0;
    let updated = 0;
    for (const item of CANONICAL_AVEC_CATALOGS) {
      const scopeKey = item.staffTypeScope ?? 'GLOBAL';
      const normCode = item.code.trim().toUpperCase();
      const exactKey = `${item.catalogType}:${normCode}:${scopeKey}`;
      const codeKey = `${item.catalogType}:${normCode}`;
      const match = existingByExactKey.get(exactKey) ?? existingByCode.get(codeKey);
      if (!match) {
        await this.avecCatalogsRepo.save(
          this.avecCatalogsRepo.create({
            ...item,
            scopeKey,
          }),
        );
        inserted++;
      } else if (!match.isVerified && item.isVerified) {
        match.labelMale = item.labelMale;
        match.labelFemale = item.labelFemale;
        match.isVerified = true;
        await this.avecCatalogsRepo.save(match);
        updated++;
      }
    }
    if (inserted > 0 || updated > 0) {
      this.logger.log(
        `Synced canonical AVEC catalogs: ${inserted} inserted, ${updated} verified/updated.`,
      );
    }
  }
}
