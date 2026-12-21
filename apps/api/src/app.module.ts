import { resolve } from 'node:path'
import { AuthModule, authMode } from '@luismlorenzana/uma-server/auth'
import { ReleaseProxyModule } from '@luismlorenzana/uma-server/content'
import { NextModule } from '@luismlorenzana/uma-server/next'
import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { HealthController } from './health.controller'
import { SaveModule } from './save/save.module'
import { storyPackModule } from './story/story-pack'

// Every route sits behind the shared owner guard (uma-platform P54): a Firebase ID token for the owner's email, or the
// fixed local user with AUTH_MODE=disabled. `@Public()` opens a route (only /api/health).
// Master data is uma-platform's private release, proxied to the signed-in owner at /api/master/… (as uma-rpg and
// uma-quest do): MASTER_BUCKET in production, uma-platform's local release folder in dev.
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ mode: authMode(config.get<string>('AUTH_MODE')), allowedEmail: config.get<string>('ALLOWED_EMAIL') ?? '' }),
    }),
    ReleaseProxyModule.forRoot({
      route: 'master',
      bucket: process.env.MASTER_BUCKET,
      dir: resolve(process.cwd(), process.env.MASTER_DIR ?? '../../../uma-platform/content/release'),
    }),
    // The new edition's own saves and content at /api/next/… (uma-platform P263), apart from every live route: its packs are
    // under `next/` in the game's private bucket, or in the ignored `content/next/` folder locally.
    NextModule.forRoot({
      game: 'cyberpunk',
      content: { bucket: process.env.CAMPAIGN_PACK_BUCKET, dir: resolve(process.cwd(), process.env.NEXT_DIR ?? '../../content/next') },
      saves: process.env.PERSISTENCE === 'firestore' ? { database: process.env.FIRESTORE_DATABASE }
        : { file: resolve(process.cwd(), `${process.env.LOCAL_SAVE_FILE ?? '.data/save.json'}.next`) },
    }),
    SaveModule,
    // The story's private pack at /api/content/… (CY9): STORY_DIR locally, the stand-in in production until Phase 4.
    storyPackModule(),
  ],
  controllers: [HealthController],
})
export class AppModule {}
