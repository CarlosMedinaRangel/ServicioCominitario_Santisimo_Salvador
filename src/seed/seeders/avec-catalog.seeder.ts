import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CANONICAL_AVEC_CATALOGS } from '../../avec-catalogs/data/avec-catalog.canonical';
import { AvecCatalog } from '../../avec-catalogs/entities/avec-catalog.entity';

@Injectable()
export class AvecCatalogSeeder {
  constructor(
    @InjectRepository(AvecCatalog)
    private readonly avecCatalogRepository: Repository<AvecCatalog>,
  ) {}

  async run(): Promise<{ count: number }> {
    let count = 0;
    for (const item of CANONICAL_AVEC_CATALOGS) {
      const scopeKey = item.staffTypeScope ?? 'GLOBAL';
      const exists = await this.avecCatalogRepository.findOne({
        where: {
          catalogType: item.catalogType,
          code: item.code,
          scopeKey,
        },
      });
      if (!exists) {
        await this.avecCatalogRepository.save(
          this.avecCatalogRepository.create({
            ...item,
            scopeKey,
          }),
        );
        count++;
      }
    }
    return { count };
  }
}
