import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consumable } from '../models/consumable.entity';
import { Project } from '../models/project.entity';
import { Reagent } from '../models/reagent.entity';
import { UsageRecord } from '../models/usageRecord.entity';
import { ProjectConsumptionController } from '../controllers/projectConsumption.controller';
import { ProjectConsumptionService } from '../services/projectConsumption.service';

@Module({
  imports: [TypeOrmModule.forFeature([Project, UsageRecord, Reagent, Consumable])],
  controllers: [ProjectConsumptionController],
  providers: [ProjectConsumptionService],
})
export class ProjectConsumptionRoutesModule {}
