import type { AuthUser, OwnPlayerStatsView } from '@acc/types';
import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GetOwnPlayerStatsDto } from './dto/get-own-player-stats.dto';
import { ProfileService } from './profile.service';

@Controller('tournaments/:tournamentId/registrations')
@UseGuards(JwtAuthGuard)
export class RegisteredPlayerStatsController {
  constructor(private readonly profile: ProfileService) {}

  /** Career stats for a registrant (Registered Players → View full profile). */
  @Get(':userId/stats')
  getStats(
    @CurrentUser() user: AuthUser,
    @Param('tournamentId') tournamentId: string,
    @Param('userId') userId: string,
    @Query() query: GetOwnPlayerStatsDto,
  ): Promise<OwnPlayerStatsView> {
    return this.profile.getRegisteredPlayerStats(user, tournamentId, userId, query.ballType);
  }
}
