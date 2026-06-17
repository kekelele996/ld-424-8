import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ProjectConsumptionService } from '../services/projectConsumption.service';
import { ok } from '../utils/response';

@ApiTags('project-consumption')
@ApiBearerAuth()
@Controller('project-consumption')
export class ProjectConsumptionController {
  constructor(private readonly service: ProjectConsumptionService) {}

  @Get()
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getAll(@Query('startDate') startDate?: string, @Query('endDate') endDate?: string) {
    return ok(await this.service.getAllProjectsConsumption(startDate, endDate));
  }

  @Get('unassigned')
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getUnassigned(@Query('startDate') startDate?: string, @Query('endDate') endDate?: string) {
    return ok(await this.service.getUnassignedConsumption(startDate, endDate));
  }

  @Get(':projectId')
  @ApiQuery({ name: 'startDate', required: false })
  @ApiQuery({ name: 'endDate', required: false })
  async getByProject(
    @Param('projectId') projectId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return ok(await this.service.getProjectConsumption(projectId, startDate, endDate));
  }
}
