import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

/**
 * Expo push token milik perangkat yang sedang login.
 *
 * Satu token = satu instalasi aplikasi di satu perangkat; satu user bisa
 * punya banyak token (beberapa HP). Token unik secara global: kalau perangkat
 * yang sama dipakai login akun lain, barisnya dipindah ke akun itu.
 *
 * Nama constraint ditulis eksplisit agar sama persis dengan migration
 * `1797950997205-PushToken`.
 */
@Entity({ name: 'PUSH_TOKEN' })
@Unique('UQ_PUSH_TOKEN_TOKEN', ['token'])
export class PushToken {
  @PrimaryGeneratedColumn({
    name: 'ID',
    primaryKeyConstraintName: 'PK_PUSH_TOKEN',
  })
  id!: number;

  /** Format `ExponentPushToken[...]`. */
  @Column({ name: 'TOKEN', type: 'varchar', length: 255 })
  token!: string;

  /** `android` | `ios`. */
  @Column({ name: 'PLATFORM', type: 'varchar', length: 20, nullable: true })
  platform?: string | null;

  @Column({ name: 'DEVICE_NAME', type: 'varchar', length: 150, nullable: true })
  device_name?: string | null;

  @CreateDateColumn({ name: 'CREATED_AT' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'UPDATED_AT' })
  updatedAt!: Date;

  @Index('IDX_PUSH_TOKEN_USER_ID')
  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'USER_ID',
    foreignKeyConstraintName: 'FK_PUSH_TOKEN_USER_ID',
  })
  user!: User;
}
