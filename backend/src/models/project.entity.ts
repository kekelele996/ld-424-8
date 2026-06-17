import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { StockInRecord } from './stockInRecord.entity';
import { UsageRecord } from './usageRecord.entity';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  code?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true })
  principalId?: string;

  @Column({ type: 'date', nullable: true })
  startDate?: string;

  @Column({ type: 'date', nullable: true })
  endDate?: string;

  @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @OneToMany(() => StockInRecord, (record) => record.project)
  stockIns!: StockInRecord[];

  @OneToMany(() => UsageRecord, (record) => record.project)
  usages!: UsageRecord[];
}
