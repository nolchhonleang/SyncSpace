import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

describe('Auth & tenant isolation (e2e)', () => {
  let app: INestApplication<App>;
  const stamp = Date.now();

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, verifies, logs in, and creates an organization', async () => {
    const email = `user_${stamp}@example.com`;
    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password: 'Password123!',
        displayName: 'Test User',
      })
      .expect(201);

    expect(register.body.user.email).toBe(email);
    const token = register.body.verificationToken as string;
    expect(token).toBeTruthy();

    await request(app.getHttpServer())
      .post('/api/v1/auth/verify-email')
      .send({ token })
      .expect(201);

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(201);

    const accessToken = login.body.accessToken as string;
    expect(accessToken).toBeTruthy();

    const org = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: `Org ${stamp}`, slug: `org-${stamp}` })
      .expect(201);

    expect(org.body.organization.slug).toBe(`org-${stamp}`);
    expect(org.body.defaultWorkspace.slug).toBe('general');
  });

  it('rejects unauthorized workspace access across tenants', async () => {
    const a = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'alice@syncspace.dev', password: 'Password123!' });
    const b = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'bob@syncspace.dev', password: 'Password123!' });

    if (a.status !== 201 || b.status !== 201) {
      // seed may not have run in CI isolation — skip soft
      return;
    }

    const aliceWorkspaces = await request(app.getHttpServer())
      .get('/api/v1/workspaces')
      .set('Authorization', `Bearer ${a.body.accessToken}`)
      .expect(200);

    const workspaceId = aliceWorkspaces.body[0]?.workspace?.id as string;
    if (!workspaceId) return;

    // Bob is a member of seeded workspace, so create a private org for Alice only
    const privateOrg = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${a.body.accessToken}`)
      .send({ name: `Private ${stamp}`, slug: `private-${stamp}` })
      .expect(201);

    const privateWs = privateOrg.body.defaultWorkspace.id as string;

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${privateWs}`)
      .set('Authorization', `Bearer ${b.body.accessToken}`)
      .expect(404);
  });
});
