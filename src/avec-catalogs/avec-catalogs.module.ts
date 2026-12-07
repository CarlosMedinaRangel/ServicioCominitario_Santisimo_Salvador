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
    if (existing.length > 0) {
      const suffix = /\s*\(Por verificar\)$/i;
      for (const row of existing) {
        if (suffix.test(row.labelMale) || suffix.test(row.labelFemale)) {
          row.labelMale = row.labelMale.replace(suffix, '').trim();
          row.labelFemale = row.labelFemale.replace(suffix, '').trim();
          await this.avecCatalogsRepo.save(row);
        }
      }
      return;
    }

    for (const item of CANONICAL_AVEC_CATALOGS) {
      const scopeKey = item.staffTypeScope ?? 'GLOBAL';
      await this.avecCatalogsRepo.save(
        this.avecCatalogsRepo.create({
          ...item,
          scopeKey,
        }),
      );
    }
    this.logger.log(
      `Seeded ${CANONICAL_AVEC_CATALOGS.length} canonical AVEC catalog entries automatically.`,
    );
  }
}
