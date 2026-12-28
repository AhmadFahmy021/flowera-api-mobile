import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { readJwtKey } from '../common/helpers/jwt-key.helper';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService,
  ) {}

  private getPublicKey(): Buffer {
    return readJwtKey(this.config, 'JWT_ACCESS_PUBLIC_KEY');
  }

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const bearer = request.headers?.authorization
      ?.replace(/^Bearer\s+/i, '')
      .trim();

    const accessToken =
      request.cookies?.accessToken || bearer;

    const refreshToken =
      request.cookies?.refreshToken;
    const publicKey = this.getPublicKey();

    // ==========================
    // ACCESS TOKEN
    // ==========================
    if (accessToken) {
      try {
        const payload = jwt.verify(
          accessToken,
          publicKey,
          {
            algorithms: ['RS256'],
          },
        );

        request.user = payload;

        return true;
      } catch (error) {
        // lanjut ke refresh token
      }
    }

    // ==========================
    // REFRESH TOKEN
    // ==========================
    if (refreshToken) {
      try {
        const payload = jwt.verify(
          refreshToken,
          publicKey,
          {
            algorithms: ['RS256'],
          },
        );

        request.user = payload;

        return true;
      } catch (error) {
        throw new UnauthorizedException(
          'Refresh token tidak valid',
        );
      }
    }

    throw new UnauthorizedException(
      'Session expired',
    );
  }
}