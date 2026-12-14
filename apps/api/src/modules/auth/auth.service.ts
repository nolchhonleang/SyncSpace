import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from './mail.service';
import { RegisterDto, LoginDto, ResetPasswordDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async hashPassword(password: string): Promise<string> {
    const rounds = Number(this.config.get('BCRYPT_ROUNDS') ?? 12);
    return bcrypt.hash(password, rounds);
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Email already registered');

    const passwordHash = await this.hashPassword(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName: dto.displayName.trim(),
        notificationPrefs: { create: {} },
      },
    });

    const rawToken = randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: {
        userId: user.id,
        type: 'VERIFY_EMAIL',
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      },
    });

    const appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';
    await this.mail.send(
      user.email,
      'Verify your SyncSpace account',
      `<p>Welcome to SyncSpace.</p><p><a href="${appUrl}/verify-email?token=${rawToken}">Verify email</a></p><p>Token: ${rawToken}</p>`,
    );

    return {
      user: this.toPublicUser(user),
      message: 'Registration successful. Please verify your email.',
      // Dev convenience: expose token when email is disabled
      ...(this.config.get('EMAIL_ENABLED') !== 'true' ? { verificationToken: rawToken } : {}),
    };
  }

  async verifyEmail(token: string) {
    const tokenHash = this.hashToken(token);
    const record = await this.prisma.emailToken.findFirst({
      where: {
        tokenHash,
        type: 'VERIFY_EMAIL',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!record) throw new BadRequestException('Invalid or expired verification token');

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: true, emailVerifiedAt: new Date() },
      }),
      this.prisma.emailToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return { message: 'Email verified successfully' };
  }

  async login(dto: LoginDto, meta: { userAgent?: string; ip?: string }) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deactivatedAt) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.issueTokens(user.id, user.email, meta);
    await this.prisma.auditEvent.create({
      data: {
        actorId: user.id,
        action: 'USER_LOGIN',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    return {
      user: this.toPublicUser(user),
      ...tokens,
    };
  }

  async refresh(refreshToken: string, meta: { userAgent?: string; ip?: string }) {
    let payload: { sub: string; email: string; sid: string; typ?: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.typ !== 'refresh') {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session expired');
    }

    const match = await bcrypt.compare(refreshToken, session.refreshTokenHash);
    if (!match) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    // Rotate refresh token
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(payload.sub, payload.email, meta);
  }

  async logout(sessionId?: string, refreshToken?: string) {
    if (sessionId) {
      await this.prisma.session.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { message: 'Logged out' };
    }
    if (refreshToken) {
      try {
        const payload = await this.jwt.verifyAsync<{ sid: string }>(refreshToken, {
          secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        });
        await this.prisma.session.updateMany({
          where: { id: payload.sid, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      } catch {
        // ignore
      }
    }
    return { message: 'Logged out' };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    // Always return success to avoid account enumeration
    if (!user) return { message: 'If the account exists, a reset email was sent' };

    const rawToken = randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: {
        userId: user.id,
        type: 'RESET_PASSWORD',
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 30),
      },
    });

    const appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';
    await this.mail.send(
      user.email,
      'Reset your SyncSpace password',
      `<p><a href="${appUrl}/reset-password?token=${rawToken}">Reset password</a></p><p>Token: ${rawToken}</p>`,
    );

    return {
      message: 'If the account exists, a reset email was sent',
      ...(this.config.get('EMAIL_ENABLED') !== 'true' ? { resetToken: rawToken } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.emailToken.findFirst({
      where: {
        tokenHash: this.hashToken(dto.token),
        type: 'RESET_PASSWORD',
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!record) throw new BadRequestException('Invalid or expired reset token');

    const passwordHash = await this.hashPassword(dto.password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.emailToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.session.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Password updated. Please sign in again.' };
  }

  async listSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        deviceLabel: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Session revoked' };
  }

  private async issueTokens(
    userId: string,
    email: string,
    meta: { userAgent?: string; ip?: string },
  ) {
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: 'pending',
        userAgent: meta.userAgent?.slice(0, 512),
        ipAddress: meta.ip?.slice(0, 64),
        deviceLabel: this.deviceLabel(meta.userAgent),
        expiresAt: this.refreshExpiryDate(),
      },
    });

    const accessToken = await this.jwt.signAsync({
      sub: userId,
      email,
      sid: session.id,
    });

    const refreshToken = await this.jwt.signAsync(
      { sub: userId, email, sid: session.id, typ: 'refresh' },
      {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d',
      },
    );

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.prisma.session.update({
      where: { id: session.id },
      data: { refreshTokenHash, lastUsedAt: new Date() },
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: 15 * 60,
      sessionId: session.id,
    };
  }

  private refreshExpiryDate(): Date {
    const raw = this.config.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '7d';
    const days = raw.endsWith('d') ? Number(raw.replace('d', '')) : 7;
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  private deviceLabel(ua?: string): string {
    if (!ua) return 'Unknown device';
    if (ua.includes('Edg')) return 'Edge';
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Safari')) return 'Safari';
    return 'Browser';
  }

  private toPublicUser(user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl?: string | null;
    emailVerified: boolean;
    createdAt: Date;
  }) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl ?? null,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
