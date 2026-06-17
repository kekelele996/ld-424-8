import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from '../models/project.entity';
import { AuthUser } from '../types/interfaces';
import { AuditService } from './audit.service';

@Injectable()
export class ProjectService {
  constructor(
    @InjectRepository(Project) private readonly repo: Repository<Project>,
    private readonly audit: AuditService,
  ) {}

  list() {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  findOne(id: string) {
    return this.repo.findOneBy({ id });
  }

  async getOrFail(id: string) {
    const project = await this.findOne(id);
    if (!project) throw new NotFoundException('项目不存在');
    return project;
  }

  async create(payload: Partial<Project>, user: AuthUser) {
    if (!payload.name?.trim()) {
      throw new BadRequestException('项目名称不能为空');
    }
    const project = await this.repo.save(this.repo.create(payload));
    await this.audit.record(user, 'CREATE_PROJECT', 'project', { id: project.id, name: project.name });
    return project;
  }

  async update(id: string, payload: Partial<Project>, user: AuthUser) {
    await this.getOrFail(id);
    await this.repo.update(id, payload);
    const updated = await this.getOrFail(id);
    await this.audit.record(user, 'UPDATE_PROJECT', 'project', { id, name: updated.name });
    return updated;
  }

  async remove(id: string, user: AuthUser) {
    const project = await this.getOrFail(id);
    await this.repo.delete(id);
    await this.audit.record(user, 'DELETE_PROJECT', 'project', { id, name: project.name });
    return { success: true };
  }
}
