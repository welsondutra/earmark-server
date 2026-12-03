import { timingSafeEqual } from 'node:crypto';
import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.validation.js';

/** Every admin route needs `Authorization: Bearer <ADMIN_TOKEN>`. The comparison takes the same time for any input. */
@Injectable()
export class AdminGuard implements CanActivate {
  private readonly token: Buffer;

  constructor(config: ConfigService<Env, true>) {
    this.token = Buffer.from(config.get('ADMIN_TOKEN', { infer: true }));
  }

  canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<Request>().headers.authorization ?? '';
    const match = /^Bearer (.+)$/.exec(header);
    const given = Buffer.from(match?.[1] ?? '');
    if (given.length !== this.token.length || !timingSafeEqual(given, this.token)) throw new UnauthorizedException();
    return true;
  }
}
