import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from 'src/guards/jwt-auth.guard';
import { Roles } from 'src/guards/roles.decorator';
import { RolesGuard } from 'src/guards/roles.guard';

import { RegisterPushTokenDto, RemovePushTokenDto } from './push.dto';
import { PushService } from './push.service';

/** `req.user` diisi JwtAuthGuard dari payload access token. */
interface AuthedRequest {
  user: { uid: number };
}

/**
 * Token Expo push milik user yang login (pembeli maupun penjual — keduanya
 * punya role `user`).
 *
 *   GET    /api/user/push-token        daftar token perangkat milik akun ini
 *   POST   /api/user/push-token        { token, platform?, device_name? }
 *   DELETE /api/user/push-token        { token } — dipanggil saat logout
 *   POST   /api/user/push-token/test   kirim notifikasi uji ke perangkat akun ini
 */
@Controller('user/push-token')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('user')
export class PushTokenController {
  constructor(private readonly pushService: PushService) {}

  @Get()
  list(@Req() req: AuthedRequest) {
    return this.pushService.listForUser(req.user.uid);
  }

  @Post()
  @HttpCode(200)
  register(@Req() req: AuthedRequest, @Body() dto: RegisterPushTokenDto) {
    return this.pushService.register(req.user.uid, dto);
  }

  @Delete()
  remove(@Req() req: AuthedRequest, @Body() dto: RemovePushTokenDto) {
    return this.pushService.remove(req.user.uid, dto?.token);
  }

  @Post('test')
  @HttpCode(200)
  test(@Req() req: AuthedRequest) {
    return this.pushService.sendTest(req.user.uid);
  }
}
