import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { Consumable } from '../models/consumable.entity';
import { Project } from '../models/project.entity';
import { Reagent } from '../models/reagent.entity';
import { UsageRecord } from '../models/usageRecord.entity';
import { ItemType, UsageStatus } from '../types/enums';

interface ProjectConsumptionItem {
  itemId: string;
  itemName: string;
  itemType: ItemType;
  unit: string;
  totalQuantity: number;
  unitPrice: number;
  totalCost: number;
}

interface ProjectConsumptionSummary {
  projectId: string;
  projectName: string;
  projectCode?: string;
  totalReagentQuantity: number;
  totalConsumableQuantity: number;
  totalReagentCost: number;
  totalConsumableCost: number;
  totalCost: number;
  items: ProjectConsumptionItem[];
  periodStart?: string;
  periodEnd?: string;
}

interface AllProjectsConsumption {
  projects: ProjectConsumptionSummary[];
  grandTotalCost: number;
  grandTotalReagentCost: number;
  grandTotalConsumableCost: number;
}

@Injectable()
export class ProjectConsumptionService {
  constructor(
    @InjectRepository(UsageRecord) private readonly usageRepo: Repository<UsageRecord>,
    @InjectRepository(Project) private readonly projectRepo: Repository<Project>,
    @InjectRepository(Reagent) private readonly reagentRepo: Repository<Reagent>,
    @InjectRepository(Consumable) private readonly consumableRepo: Repository<Consumable>,
  ) {}

  private async getItemDetails(itemType: ItemType, itemId: string) {
    if (itemType === ItemType.Reagent) {
      const reagent = await this.reagentRepo.findOneBy({ id: itemId });
      return reagent ? { name: reagent.name, unit: reagent.unit, unitPrice: Number(reagent.unitPrice) } : null;
    } else {
      const consumable = await this.consumableRepo.findOneBy({ id: itemId });
      return consumable ? { name: consumable.name, unit: consumable.unit, unitPrice: Number(consumable.unitPrice) } : null;
    }
  }

  async getProjectConsumption(projectId: string, startDate?: string, endDate?: string): Promise<ProjectConsumptionSummary> {
    const project = await this.projectRepo.findOneBy({ id: projectId });
    if (!project) {
      return {
        projectId,
        projectName: '未知项目',
        totalReagentQuantity: 0,
        totalConsumableQuantity: 0,
        totalReagentCost: 0,
        totalConsumableCost: 0,
        totalCost: 0,
        items: [],
        periodStart: startDate,
        periodEnd: endDate,
      };
    }

    const whereClause: Record<string, unknown> = {
      projectId,
      approvalStatus: UsageStatus.Approved,
    };

    if (startDate && endDate) {
      whereClause.usageDate = Between(new Date(startDate), new Date(endDate + 'T23:59:59'));
    }

    const usageRecords = await this.usageRepo.find({ where: whereClause });

    const itemMap = new Map<string, ProjectConsumptionItem>();
    let totalReagentQuantity = 0;
    let totalConsumableQuantity = 0;
    let totalReagentCost = 0;
    let totalConsumableCost = 0;

    for (const record of usageRecords) {
      const key = `${record.itemType}-${record.itemId}`;
      const details = await this.getItemDetails(record.itemType, record.itemId);
      if (!details) continue;

      const quantity = Number(record.quantity);
      const cost = quantity * details.unitPrice;

      if (record.itemType === ItemType.Reagent) {
        totalReagentQuantity += quantity;
        totalReagentCost += cost;
      } else {
        totalConsumableQuantity += quantity;
        totalConsumableCost += cost;
      }

      if (itemMap.has(key)) {
        const existing = itemMap.get(key)!;
        existing.totalQuantity += quantity;
        existing.totalCost += cost;
      } else {
        itemMap.set(key, {
          itemId: record.itemId,
          itemName: details.name,
          itemType: record.itemType,
          unit: details.unit,
          totalQuantity: quantity,
          unitPrice: details.unitPrice,
          totalCost: cost,
        });
      }
    }

    const items = Array.from(itemMap.values()).sort((a, b) => b.totalCost - a.totalCost);

    return {
      projectId: project.id,
      projectName: project.name,
      projectCode: project.code,
      totalReagentQuantity: Number(totalReagentQuantity.toFixed(3)),
      totalConsumableQuantity: Number(totalConsumableQuantity.toFixed(3)),
      totalReagentCost: Number(totalReagentCost.toFixed(2)),
      totalConsumableCost: Number(totalConsumableCost.toFixed(2)),
      totalCost: Number((totalReagentCost + totalConsumableCost).toFixed(2)),
      items,
      periodStart: startDate,
      periodEnd: endDate,
    };
  }

  async getAllProjectsConsumption(startDate?: string, endDate?: string): Promise<AllProjectsConsumption> {
    const projects = await this.projectRepo.find({ order: { createdAt: 'DESC' } });
    const results: ProjectConsumptionSummary[] = [];

    let grandTotalCost = 0;
    let grandTotalReagentCost = 0;
    let grandTotalConsumableCost = 0;

    for (const project of projects) {
      const consumption = await this.getProjectConsumption(project.id, startDate, endDate);
      results.push(consumption);
      grandTotalCost += consumption.totalCost;
      grandTotalReagentCost += consumption.totalReagentCost;
      grandTotalConsumableCost += consumption.totalConsumableCost;
    }

    const unassignedConsumption = await this.getUnassignedConsumption(startDate, endDate);
    if (unassignedConsumption.items.length > 0) {
      results.push(unassignedConsumption);
      grandTotalCost += unassignedConsumption.totalCost;
      grandTotalReagentCost += unassignedConsumption.totalReagentCost;
      grandTotalConsumableCost += unassignedConsumption.totalConsumableCost;
    }

    return {
      projects: results.sort((a, b) => b.totalCost - a.totalCost),
      grandTotalCost: Number(grandTotalCost.toFixed(2)),
      grandTotalReagentCost: Number(grandTotalReagentCost.toFixed(2)),
      grandTotalConsumableCost: Number(grandTotalConsumableCost.toFixed(2)),
    };
  }

  async getUnassignedConsumption(startDate?: string, endDate?: string): Promise<ProjectConsumptionSummary> {
    const whereClause: Record<string, unknown> = {
      projectId: null,
      approvalStatus: UsageStatus.Approved,
    };

    if (startDate && endDate) {
      whereClause.usageDate = Between(new Date(startDate), new Date(endDate + 'T23:59:59'));
    }

    const usageRecords = await this.usageRepo.find({ where: whereClause });

    const itemMap = new Map<string, ProjectConsumptionItem>();
    let totalReagentQuantity = 0;
    let totalConsumableQuantity = 0;
    let totalReagentCost = 0;
    let totalConsumableCost = 0;

    for (const record of usageRecords) {
      const key = `${record.itemType}-${record.itemId}`;
      const details = await this.getItemDetails(record.itemType, record.itemId);
      if (!details) continue;

      const quantity = Number(record.quantity);
      const cost = quantity * details.unitPrice;

      if (record.itemType === ItemType.Reagent) {
        totalReagentQuantity += quantity;
        totalReagentCost += cost;
      } else {
        totalConsumableQuantity += quantity;
        totalConsumableCost += cost;
      }

      if (itemMap.has(key)) {
        const existing = itemMap.get(key)!;
        existing.totalQuantity += quantity;
        existing.totalCost += cost;
      } else {
        itemMap.set(key, {
          itemId: record.itemId,
          itemName: details.name,
          itemType: record.itemType,
          unit: details.unit,
          totalQuantity: quantity,
          unitPrice: details.unitPrice,
          totalCost: cost,
        });
      }
    }

    const items = Array.from(itemMap.values()).sort((a, b) => b.totalCost - a.totalCost);

    return {
      projectId: 'unassigned',
      projectName: '未归属项目',
      totalReagentQuantity: Number(totalReagentQuantity.toFixed(3)),
      totalConsumableQuantity: Number(totalConsumableQuantity.toFixed(3)),
      totalReagentCost: Number(totalReagentCost.toFixed(2)),
      totalConsumableCost: Number(totalConsumableCost.toFixed(2)),
      totalCost: Number((totalReagentCost + totalConsumableCost).toFixed(2)),
      items,
      periodStart: startDate,
      periodEnd: endDate,
    };
  }
}
