import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { APP_DEFAULTS } from '@syncspace/config';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspacesService } from '../workspaces/workspaces.service';
import { buildPaginatedResult, paginate } from '@syncspace/shared';
import { LocalStorage } from './local-storage';

@Injectable()
export class FilesService {
  private readonly s3: S3Client | null;
  private readonly local = new LocalStorage();
  private readonly bucket: string;
  private readonly useLocal: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly config: ConfigService,
  ) {
    this.bucket = config.get<string>('S3_BUCKET') ?? 'syncspace';
    this.useLocal = config.get<string>('STORAGE_DRIVER') === 'local' || !config.get('S3_ENDPOINT');
    this.s3 = this.useLocal
      ? null
      : new S3Client({
          region: config.get<string>('S3_REGION') ?? 'us-east-1',
          endpoint: config.get<string>('S3_ENDPOINT'),
          forcePathStyle: config.get<string>('S3_FORCE_PATH_STYLE') !== 'false',
          credentials: {
            accessKeyId: config.get<string>('S3_ACCESS_KEY') ?? 'syncspace',
            secretAccessKey: config.get<string>('S3_SECRET_KEY') ?? 'syncspace_secret',
          },
        });
  }

  async upload(
    workspaceId: string,
    userId: string,
    file: Express.Multer.File,
    meta?: { projectId?: string; taskId?: string },
  ) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const maxMb = Number(this.config.get('MAX_FILE_SIZE_MB') ?? APP_DEFAULTS.maxFileSizeMb);
    if (file.size > maxMb * 1024 * 1024) {
      throw new BadRequestException(`File exceeds ${maxMb}MB limit`);
    }
    if (!(APP_DEFAULTS.allowedMimeTypes as readonly string[]).includes(file.mimetype)) {
      throw new BadRequestException('File type not allowed');
    }

    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    const storageKey = `${workspaceId}/${randomUUID()}-${safeName}`;

    if (this.useLocal || !this.s3) {
      await this.local.put(storageKey, file.buffer, file.mimetype);
    } else {
      try {
        await this.s3.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: storageKey,
            Body: file.buffer,
            ContentType: file.mimetype,
          }),
        );
      } catch {
        await this.local.put(storageKey, file.buffer, file.mimetype);
      }
    }

    const record = await this.prisma.fileObject.create({
      data: {
        workspaceId,
        uploaderId: userId,
        fileName: safeName,
        storageKey,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        projectId: meta?.projectId,
        taskId: meta?.taskId,
      },
    });

    await this.prisma.activity.create({
      data: {
        workspaceId,
        actorId: userId,
        action: 'FILE_UPLOADED',
        resourceType: 'file',
        resourceId: record.id,
        summary: `Uploaded ${safeName}`,
      },
    });

    return record;
  }

  async list(workspaceId: string, userId: string, page = 1, pageSize = 20) {
    await this.workspaces.assertMembership(workspaceId, userId);
    const { skip, take } = paginate(page, pageSize);
    const where = { workspaceId, deletedAt: null };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.fileObject.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: 'desc' },
        include: {
          uploader: { select: { id: true, displayName: true } },
        },
      }),
      this.prisma.fileObject.count({ where }),
    ]);
    return buildPaginatedResult(items, total, page, pageSize);
  }

  async getDownloadUrl(fileId: string, userId: string) {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deletedAt: null },
    });
    if (!file) throw new NotFoundException('File not found');
    await this.workspaces.assertMembership(file.workspaceId, userId);

    if (this.useLocal || !this.s3) {
      return {
        url: `/api/v1/files/${file.id}/content`,
        expiresIn: 300,
        file,
        local: true,
      };
    }

    try {
      const url = await getSignedUrl(
        this.s3,
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: file.storageKey,
          ResponseContentDisposition: `attachment; filename="${file.fileName}"`,
        }),
        { expiresIn: 60 * 5 },
      );
      return { url, expiresIn: 300, file };
    } catch {
      return {
        url: `/api/v1/files/${file.id}/content`,
        expiresIn: 300,
        file,
        local: true,
      };
    }
  }

  async getLocalContent(fileId: string, userId: string) {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deletedAt: null },
    });
    if (!file) throw new NotFoundException('File not found');
    await this.workspaces.assertMembership(file.workspaceId, userId);
    return {
      stream: await this.local.getStream(file.storageKey),
      file,
    };
  }

  async rename(fileId: string, userId: string, fileName: string) {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deletedAt: null },
    });
    if (!file) throw new NotFoundException('File not found');
    await this.workspaces.assertMembership(file.workspaceId, userId);
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 200);
    return this.prisma.fileObject.update({
      where: { id: fileId },
      data: { fileName: safeName },
    });
  }

  async remove(fileId: string, userId: string) {
    const file = await this.prisma.fileObject.findFirst({
      where: { id: fileId, deletedAt: null },
    });
    if (!file) throw new NotFoundException('File not found');
    await this.workspaces.assertMembership(file.workspaceId, userId);
    await this.prisma.fileObject.update({
      where: { id: fileId },
      data: { deletedAt: new Date() },
    });
    try {
      if (this.s3 && !this.useLocal) {
        await this.s3.send(
          new DeleteObjectCommand({ Bucket: this.bucket, Key: file.storageKey }),
        );
      } else {
        await this.local.delete(file.storageKey);
      }
    } catch {
      // soft-delete remains
    }
    return { message: 'deleted' };
  }
}
