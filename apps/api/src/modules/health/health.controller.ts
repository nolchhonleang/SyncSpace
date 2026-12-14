import { Controller, Get } from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Public()
  @Get()
  async check() {
    let database = 'ok';
    let redis = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'error';
    }
    try {
      const pong = await this.redis.client.ping();
      if (pong !== 'PONG') redis = 'error';
    } catch {
      redis = 'error';
    }
    const status = database === 'ok' && redis === 'ok' ? 'ok' : 'degraded';
    return {
      status,
      service: 'syncspace-api',
      checks: { database, redis },
      timestamp: new Date().toISOString(),
    };
  }
}
