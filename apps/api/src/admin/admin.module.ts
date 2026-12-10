import { Module } from '@nestjs/common';

import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { AuthzModule } from '../authz/authz.module';
import { CaptainModule } from '../captain/captain.module';
import { MatchesModule } from '../matches/matches.module';
import { PlayerStatsModule } from '../player-stats/player-stats.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [
    AuditModule,
    AuthModule,
    AuthzModule,
    CaptainModule,
    PlayerStatsModule,
    MatchesModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
