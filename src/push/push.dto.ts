import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/** `POST /user/push-token` — simpan Expo push token perangkat ini. */
export class RegisterPushTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  token!: string;

  @IsOptional()
  @IsIn(['android', 'ios'])
  platform?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  device_name?: string;
}

/** `DELETE /user/push-token` — lepas token saat logout. */
export class RemovePushTokenDto {
  @IsString()
  @IsNotEmpty()
  token!: string;
}
