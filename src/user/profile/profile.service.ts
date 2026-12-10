import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from 'src/database/entities/user.entity';
import { Profile } from 'src/database/entities/profile.entity';

import { RepositoryHelper } from 'src/common/helpers/repository.helper';
import { MinioService } from 'src/common/services/minio.service';

import { ProfileUpdateDto } from './profile.dto';

@Injectable()
export class ProfileService {

  constructor(
    private readonly repositoryHelper: RepositoryHelper,
    private readonly minioService: MinioService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Profile)
    private readonly profileRepository: Repository<Profile>,
  ) {}

  async detail(userId: number) {
    const user = await this.userRepository.findOne({
      where: {
        id: userId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone_number: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User is not found');
    }

    const profile = await this.profileRepository.findOne({
      where: {
        user_id: {
          id: userId,
        },
      },
    });

    if (!profile) {
      return {
        status: 'success',
        data: {
          birth_place: null,
          birth_date: null,
          gender: null,
          no_hp: user.phone_number || null,
        },
      };
    }

    return {
      status: 'success',
      data: {
        ...profile,
        // Jika no_hp di PROFILE kosong, fallback ke phone_number di USERS
        no_hp: profile.no_hp || user.phone_number || null,
      },
    };
  }

  async update(userId: number, dto: ProfileUpdateDto) {
    const user = await this.userRepository.findOne({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new NotFoundException('User is not found');
    }

    const profile = await this.profileRepository.findOne({
      where: {
        user_id: {
          id: userId,
        },
      },
    });

    if (!profile) {
      await this.repositoryHelper.createAndSave(this.profileRepository, {
        user_id: {
          id: userId,
        },
        birth_place: dto.birth_place,
        birth_date: dto.birth_date,
        gender: dto.gender,
        no_hp: dto.no_hp,
      });
    } else {
      await this.profileRepository.update(
        {
          id: profile.id,
        },
        {
          birth_place: dto.birth_place,
          birth_date: dto.birth_date,
          gender: dto.gender,
          no_hp: dto.no_hp,
        },
      );
    }

    // Nomor HP dipakai `/auth/me`, daftar pengguna admin, dan fallback alamat,
    // jadi PROFILE dan USERS harus sama. Nomor di USERS hanya diubah kalau
    // pengguna benar-benar mengirim nomor HP.
    if (dto.no_hp) {
      await this.userRepository.update(userId, { phone_number: dto.no_hp });
    }

    return {
      status: 'success',
      message: profile
        ? 'Profile successfully updated'
        : 'Profile successfully created',
    };
  }

  async uploadAvatar(userId: number, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('File upload is required');
    }

    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User is not found');
    }

    if (user.avatar) {
      await this.minioService
        .delete(user.avatar.replace(/^\//, ''))
        .catch(() => undefined);
    }

    const uploaded = await this.minioService.upload('avatars', file);

    await this.userRepository.update(userId, { avatar: uploaded.objectName });

    return {
      status: 'success',
      message: 'Avatar successfully uploaded',
      avatar: uploaded.objectName,
    };
  }
}