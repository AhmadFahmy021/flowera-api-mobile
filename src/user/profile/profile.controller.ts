import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';

import { ProfileService } from './profile.service';
import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { RolesGuard } from 'src/guards/roles.guard';
import { Roles } from 'src/guards/roles.decorator';

import { ProfileUpdateDto } from './profile.dto';
import { UploadFile } from 'src/common/decorators/upload-file.decorator';

@Controller('user/profile')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProfileController {
  constructor(
    private readonly profileService: ProfileService,
  ) {}

  @Get('detail')
  @Roles('user')
  detail(@Req() req) {
    const userId = req.user.uid;

    return this.profileService.detail(userId);
  }

  @Put('update')
  @Roles('user')
  update(
    @Req() req,
    @Body() dto: ProfileUpdateDto,
  ) {
    const userId = req.user.uid;

    return this.profileService.update(userId, dto);
  }

  @Post('avatar')
  @Roles('user')
  @UploadFile('avatars')
  uploadAvatar(
    @Req() req,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.profileService.uploadAvatar(req.user.uid, file);
  }
}