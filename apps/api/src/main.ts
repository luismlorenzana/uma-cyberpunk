import 'reflect-metadata'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { NestFactory } from '@nestjs/core'
import { ConfigService } from '@nestjs/config'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  const config = app.get(ConfigService)
  // Production is same-origin (Hosting rewrites /api/** to Cloud Run); dev goes through Vite's proxy.
  const origin = config.get<string>('ALLOWED_ORIGIN') ?? 'http://localhost:5214'
  app.enableCors({ origin: origin.split(',').map((o) => o.trim()), credentials: false })
  app.useBodyParser('json', { limit: '1mb' })
  app.setGlobalPrefix('api')
  const port = Number(config.get('PORT') ?? 8080)
  const privateRelease = config.get('AUTH_MODE') === 'disabled' && existsSync(resolve(process.cwd(),
    process.env.UMA_PLATFORM_GAME_RELEASES ?? '../../../uma-platform/content/authoring/ranker/game-releases', 'uma-cyberpunk/edition/selected.json'))
  await app.listen(port, privateRelease ? '127.0.0.1' : '0.0.0.0')
  // eslint-disable-next-line no-console
  console.log(`[api] :${port} auth=${config.get('AUTH_MODE') ?? 'on'}`)
}

void bootstrap()
