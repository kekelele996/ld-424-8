import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../models/project.entity';
import { StockInRecord } from '../models/stockInRecord.entity';
import { ItemType } from '../types/enums';
import { AuthUser } from '../types/interfaces';
import { AuditService } from './audit.service';
import { ConsumableService } from './consumable.service';
import { ReagentService } from './reagent.service';

@Injectable()
export class StockInService {
  constructor(
    @InjectRepository(StockInRecord) private readonly repo: Repository<StockInRecord>,
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    private readonly reagents: ReagentService,
    private readonly consumables: ConsumableService,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.repo.find({ order: { stockInDate: 'DESC' }, relations: ['project'] });
  }

  async create(payload: Partial<StockInRecord>, user: AuthUser) {
    if (payload.projectId) {
      const project = await this.projectRepo.findOneBy({ id: payload.projectId });
      if (!project) {
        throw new BadRequestException('关联的项目不存在');
      }
    }

    const record = await this.repo.save(this.repo.create(payload));
    if (record.itemType === ItemType.Reagent) {
      await this.reagents.adjustStock(record.itemId, Number(record.quantity), user, 'STOCK_IN_REAGENT');
    } else {
      await this.consumables.adjustStock(record.itemId, Number(record.quantity), user, 'STOCK_IN_CONSUMABLE');
    }
    await this.audit.record(user, 'CREATE_STOCK_IN', 'stockInRecord', {
      id: record.id,
      itemType: record.itemType,
      projectId: record.projectId,
    });
    return this.repo.findOne({ where: { id: record.id }, relations: ['project'] });
  }
}
