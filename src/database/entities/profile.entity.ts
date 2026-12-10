import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Address } from './address.entity';

@Entity({ name: 'PROFILE' })
export class Profile {
  @PrimaryGeneratedColumn({ name: 'ID' })
  id!: number;

  @ManyToOne(() => User, (user) => user.profile)
  @JoinColumn({ name: 'USER_ID' })
  user_id!: User;

  @Column({ name: 'BIRTH_PLACE', type: 'varchar', length: 255, nullable: true })
  birth_place!: string | null;

  @Column({ name: 'BIRTH_DATE', type: 'timestamp', nullable: true })
  birth_date!: Date | null;

  @Column({ name: 'GENDER', type: 'varchar', length: 50, nullable: true })
  gender!: string | null;

  @Column({ name: 'NO_HP', type: 'varchar', length: 50, nullable: true })
  no_hp!: string | null;

  @CreateDateColumn({ name: 'CREATED_AT' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'UPDATED_AT' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'DELETED_AT' })
  deletedAt?: Date | null;

  @OneToMany(() => Address, (address) => address.profile_id)
  address!: Address[];
}
