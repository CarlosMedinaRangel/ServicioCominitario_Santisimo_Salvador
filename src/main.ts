import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

function assertProductionSecrets(): void {
  const errors: string[] = [];
  const jwt = process.env.JWT_SECRET?.trim() ?? '';
  const qr = process.env.QR_SECRET_KEY?.trim() ?? '';
  const turnstile = process.env.TURNSTILE_SECRET_KEY?.trim() ?? '';

  if (jwt.length < 16) {
    errors.push('JWT_SECRET debe tener al menos 16 caracteres.');
  }
  if (qr.length < 32) {
    errors.push('QR_SECRET_KEY debe tener al menos 32 caracteres.');
  }
  if (
    !turnstile ||
    turnstile === 'disabled' ||
    turnstile === 'bypass' ||
    turnstile.startsWith('1x0000')
  ) {
    errors.push(
      'TURNSTILE_SECRET_KEY debe ser una clave real de producción (no disabled/bypass/1x0000...).',
    );
  }

  if (errors.length > 0) {
    throw new Error(
      `Configuración de secretos inválida para producción:\n- ${errors.join('\n- ')}`,
    );
  }
}

async function bootstrap() {
  const isDebug = process.env.NEST_DEBUG === 'true';
  const isDev = process.env.NODE_ENV !== 'production';

  if (!isDev) {
    assertProductionSecrets();
  }

  // Reduce bootstrap noise unless NEST_DEBUG=true is explicitly set
  const app = await NestFactory.create(AppModule, {
    logger: isDebug ? ['log', 'error', 'warn', 'debug', 'verbose'] : ['error', 'warn'],
  });

  if (!isDev) {
    // Behind Render / Vercel / Cloudflare proxies, trust the first proxy hop for accurate req.ip
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  app.use(
    helmet({
      // Swagger UI uses inline scripts/styles in local dev; enforce strict CSP in production
      contentSecurityPolicy: isDev ? false : undefined,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(cookieParser());
  app.useGlobalFilters(new HttpExceptionFilter());

  app.setGlobalPrefix('api/');

  const frontendOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
  app.enableCors({
    origin: isDev
      ? (origin, callback) => {
        if (!origin) return callback(null, true);
        const isAllowed =
          origin === frontendOrigin ||
          origin === 'http://localhost:5173' ||
          origin === 'http://127.0.0.1:5173' ||
          /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(
            origin,
          );
        callback(null, isAllowed);
      }
      : [frontendOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    allowedHeaders: 'Content-Type,Authorization',
    exposedHeaders: [
      'Content-Disposition',
      'X-Document-Reused',
      'X-Document-Issued-At',
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  if (isDev) {
    const config = new DocumentBuilder()
      .setTitle('Servicio Comunitario RESTFul API')
      .setDescription('Servicio Comunitario EndPoints')
      .setVersion('0.3')
      .addBearerAuth()
      .build();
    const documentFactory = () => SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, documentFactory, {
      swaggerOptions: {
        withCredentials: true,
        persistAuthorization: true,
      },
    });
  }

  const port = process.env.BACKEND_PORT || process.env.PORT || 3000;
  const devHost = process.env.DEV_HOST || 'localhost';

  if (devHost === 'localhost') {
    await app.listen(port);
  } else {
    await app.listen(port, '0.0.0.0');
  }

  const hostUrl = `http://${devHost === 'localhost' ? 'localhost' : '0.0.0.0'}:${port}`;
  console.log(`\n\x1b[36m🚀 NestJS backend listo en:\x1b[0m \x1b[32m${hostUrl}/api\x1b[0m`);
  console.log(`\x1b[36m📚 Swagger docs disponibles en:\x1b[0m \x1b[34m${hostUrl}/docs\x1b[0m\n`);
}
bootstrap();
