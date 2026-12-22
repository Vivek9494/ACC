import {
  AuditEntityType,
  AuthErrorCode,
  type AuthUser,
  Permission,
  INVALID_POSTAL_CODE_MESSAGE,
  MIN_SIGNUP_AGE,
  MOBILE_NUMBER_EXISTS_MESSAGE,
  OTP_LENGTH,
  OTP_MAX_REQUESTS_PER_DAY,
  OTP_TTL_SECONDS,
  isValidCanadianPostalCode,
  normalizeCanadianPostalCode,
  BallType,
  type OwnPlayerMomMatchesView,
  type OwnPlayerStatsView,
  PLAYER_PROFILE_BALL_TYPE_LABELS,
  type PlayerRegistrationRole,
  PLAYER_REGISTRATION_ROLE_LABELS,
  isMediaStorageKey,
  type ProfileDetail,
  profileMobileForStorage,
  SIGNUP_VALIDATION_MESSAGES,
  UserRole,
} from '@acc/types';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Center, JerseySize, Province, User } from '@prisma/client';
import { randomInt } from 'node:crypto';

import { AuditService } from '../audit/audit.service';
import { PermissionService } from '../authz/permission.service';
import { auditDiff, auditSnapshot, changedAuditKeys } from '../audit/audit-snapshot';
import { PlayerMomStatsService } from '../player-stats/player-mom-stats.service';
import { PlayerStatsService } from '../player-stats/player-stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { SMS_PROVIDER, type SmsProvider } from '../sms/sms-provider';
import { MediaUrlResolver } from '../storage/media-url.resolver';
import { S3StorageService } from '../storage/s3-storage.service';
import type { UpdateProfileDto } from './dto/update-profile.dto';
import {
  profileMobileOtpCodeKey,
  profileMobileOtpPendingKey,
  profileMobileOtpRequestKey,
} from './profile.constants';

const ONE_DAY_SECONDS = 24 * 60 * 60;

const PROFILE_AUDIT_VALUE_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'dateOfBirth',
  'jerseyName',
  'jerseySize',
  'jerseyNumber',
  'hasHealthCard',
  'profilePhotoUrl',
] as const satisfies readonly (keyof User)[];

/** Logged by field name only — values stay out of the audit trail. */
const PROFILE_AUDIT_PRIVATE_FIELDS = [
  'address',
  'postalCode',
  'emergencyContactName',
  'emergencyContactNumber',
] as const satisfies readonly (keyof User)[];

type UserWithCenter = User & {
  center: Center & { province: Province };
};

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly storage: S3StorageService,
    private readonly mediaUrls: MediaUrlResolver,
    private readonly audit: AuditService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    private readonly playerStats: PlayerStatsService,
    private readonly playerMomStats: PlayerMomStatsService,
    private readonly permissions: PermissionService,
  ) {}

  async getOwnStats(userId: string, ballType: BallType): Promise<OwnPlayerStatsView> {
    const [user, leadership, latestRegistration, wicketkeeperRegistration, statsBundle, manOfTheMatch, hasLeatherParticipation] =
      await Promise.all([
        this.prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: {
            firstName: true,
            lastName: true,
            profilePhotoUrl: true,
            center: { select: { name: true } },
          },
        }),
        this.prisma.roleAssignment.findMany({
          where: {
            userId,
            role: { in: [UserRole.Captain, UserRole.ViceCaptain] },
          },
          select: { role: true },
        }),
        this.prisma.registration.findFirst({
          where: { userId, status: 'CONFIRMED' },
          orderBy: { createdAt: 'desc' },
          select: { playerRole: true },
        }),
        this.prisma.registration.findFirst({
          where: { userId, fieldingPosition: 'Wicketkeeper' },
          select: { id: true },
        }),
        this.playerStats.buildCareerStats(userId, ballType),
        this.playerMomStats.buildSummary(userId, ballType),
        this.playerStats.hasLeatherParticipation(userId),
      ]);

    const playerRole = latestRegistration?.playerRole ?? null;
    const playerRoleLabel =
      playerRole && playerRole in PLAYER_REGISTRATION_ROLE_LABELS
        ? PLAYER_REGISTRATION_ROLE_LABELS[playerRole as PlayerRegistrationRole]
        : null;

    return {
      firstName: user.firstName,
      lastName: user.lastName,
      profilePhotoUrl: await this.mediaUrls.resolveReadUrl(user.profilePhotoUrl),
      centerName: user.center?.name ?? null,
      playerRoleLabel,
      isCaptain: leadership.some((row) => row.role === UserRole.Captain),
      isViceCaptain: leadership.some((row) => row.role === UserRole.ViceCaptain),
      ballType,
      ballTypeLabel: PLAYER_PROFILE_BALL_TYPE_LABELS[ballType],
      hasLeatherParticipation:
        hasLeatherParticipation ||
        (ballType === BallType.Leather && statsBundle.career.matches > 0),
      career: statsBundle.career,
      byYear: statsBundle.byYear,
      byTournament: statsBundle.byTournament,
      showStumpingsCard:
        wicketkeeperRegistration !== null && statsBundle.career.stumpings > 0,
      manOfTheMatch,
    };
  }

  /**
   * Career stats for a player registered in this tournament — Registered Players
   * "View full profile". Same audience as the verified list (Sevak: own center).
   */
  async getRegisteredPlayerStats(
    actor: AuthUser,
    tournamentId: string,
    userId: string,
    ballType: BallType,
  ): Promise<OwnPlayerStatsView> {
    const registration = await this.prisma.registration.findUnique({
      where: { tournamentId_userId: { tournamentId, userId } },
      select: { id: true },
    });
    if (!registration) {
      throw new NotFoundException({
        message: 'Player is not registered in this tournament',
        error: 'NOT_FOUND',
      });
    }
    const allowed = await this.permissions.check(
      Permission.VIEW_VERIFIED_REGISTERED_PLAYERS,
      actor,
      { registrationId: registration.id },
    );
    if (!allowed) {
      throw new ForbiddenException({
        message: 'You do not have permission to view this player',
        error: 'FORBIDDEN',
      });
    }
    return this.getOwnStats(userId, ballType);
  }

  async getOwnMomMatches(userId: string, ballType: BallType): Promise<OwnPlayerMomMatchesView> {
    return this.playerMomStats.listMatches(userId, ballType);
  }

  async getProfile(userId: string): Promise<ProfileDetail> {
    const user = await this.loadUser(userId);
    return this.toProfileDetail(user);
  }

  async requestMobileChangeOtp(userId: string, newMobileNumber: string): Promise<void> {
    const normalized = profileMobileForStorage(newMobileNumber);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });

    if (user.mobileNumber === normalized) {
      throw new BadRequestException({
        message: 'New mobile number matches your current number',
      });
    }

    const taken = await this.prisma.user.findUnique({
      where: { mobileNumber: normalized },
      select: { id: true },
    });
    if (taken) {
      throw new ConflictException({
        message: MOBILE_NUMBER_EXISTS_MESSAGE,
        error: AuthErrorCode.MobileNumberExists,
      });
    }

    const requestCount = await this.redis.incrementWithTtl(
      profileMobileOtpRequestKey(userId),
      ONE_DAY_SECONDS,
    );
    if (requestCount > OTP_MAX_REQUESTS_PER_DAY) {
      throw new HttpException(
        {
          message: 'Too many OTP requests. Please try again tomorrow.',
          error: AuthErrorCode.OtpRequestLimit,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = this.generateOtp();
    await this.sms.sendOtp(normalized, otp);
    await this.redis.setWithTtl(profileMobileOtpPendingKey(userId), normalized, OTP_TTL_SECONDS);
    await this.redis.setWithTtl(profileMobileOtpCodeKey(userId), otp, OTP_TTL_SECONDS);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileDetail> {
    const user = await this.loadUser(userId);

    const center = await this.prisma.center.findUnique({
      where: { id: dto.centerId },
      select: { id: true, name: true, isActive: true, provinceId: true },
    });
    if (!center || !center.isActive) {
      throw new BadRequestException({
        message: 'Invalid or inactive center',
        error: AuthErrorCode.InvalidCenter,
      });
    }
    if (center.provinceId !== dto.provinceId) {
      throw new BadRequestException({
        message: SIGNUP_VALIDATION_MESSAGES.center.required,
        error: AuthErrorCode.InvalidCenter,
      });
    }

    const dob = new Date(dto.dateOfBirth);
    if (this.ageInYears(dob, new Date()) < MIN_SIGNUP_AGE) {
      throw new BadRequestException({
        message: SIGNUP_VALIDATION_MESSAGES.dateOfBirth.underage,
        error: AuthErrorCode.Underage,
      });
    }

    const address = dto.address?.trim() || null;
    const postalCodeRaw = dto.postalCode?.trim() ?? '';
    let postalCode: string | null = user.postalCode;
    if (postalCodeRaw) {
      if (!isValidCanadianPostalCode(postalCodeRaw)) {
        throw new BadRequestException({
          message: INVALID_POSTAL_CODE_MESSAGE,
          error: 'INVALID_POSTAL_CODE',
        });
      }
      postalCode = normalizeCanadianPostalCode(postalCodeRaw);
    } else if (dto.postalCode !== undefined) {
      postalCode = null;
    }

    const emergencyContactNumber = profileMobileForStorage(dto.emergencyContactNumber);
    const centerChanging = dto.centerId !== user.centerId;

    let nextPhotoKey: string | null | undefined;
    if (dto.profilePhotoUrl !== undefined) {
      const raw = dto.profilePhotoUrl;
      if (raw === null || raw.trim().length === 0) {
        throw new BadRequestException({
          message: 'Profile photo is required',
          error: 'INVALID_PROFILE_PHOTO',
        });
      }
      nextPhotoKey = this.normalizeProfilePhotoForStorage(raw);
      if (!isMediaStorageKey(nextPhotoKey)) {
        throw new BadRequestException({
          message: 'Invalid profile photo reference',
          error: 'INVALID_PROFILE_PHOTO',
        });
      }
      const previousKey =
        user.profilePhotoUrl != null
          ? (this.storage.resolveObjectKey(user.profilePhotoUrl) ?? user.profilePhotoUrl)
          : null;
      if (previousKey && previousKey !== nextPhotoKey) {
        await this.storage.deleteObject(user.profilePhotoUrl);
      }
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        centerId: dto.centerId,
        email: dto.email?.trim() || '',
        dateOfBirth: dob,
        address,
        postalCode,
        ...(nextPhotoKey !== undefined ? { profilePhotoUrl: nextPhotoKey } : {}),
        emergencyContactName: dto.emergencyContactName.trim(),
        emergencyContactNumber,
        hasHealthCard: dto.hasHealthCard,
        jerseyName: dto.jerseyName?.trim() || null,
        jerseySize: (dto.jerseySize as JerseySize | undefined) ?? null,
        jerseyNumber: dto.jerseyNumber ?? user.jerseyNumber,
      },
      include: {
        center: { include: { province: true } },
      },
    });

    if (centerChanging) {
      await this.audit.record({
        action: 'USER_CENTER_CHANGED',
        actorUserId: userId,
        targetUserId: userId,
        targetEntityType: AuditEntityType.User,
        targetEntityId: userId,
        before: { centerId: user.centerId, centerName: user.center.name },
        after: { centerId: updated.centerId, centerName: updated.center.name },
      });
    }

    const valueDiff = auditDiff(
      auditSnapshot(user, PROFILE_AUDIT_VALUE_FIELDS),
      auditSnapshot(updated, PROFILE_AUDIT_VALUE_FIELDS),
    );
    const privateChanged = changedAuditKeys(
      auditSnapshot(user, PROFILE_AUDIT_PRIVATE_FIELDS),
      auditSnapshot(updated, PROFILE_AUDIT_PRIVATE_FIELDS),
    );
    if (valueDiff || privateChanged.length > 0) {
      await this.audit.record({
        action: 'USER_PROFILE_SELF_UPDATED',
        actorUserId: userId,
        targetUserId: userId,
        targetEntityType: AuditEntityType.User,
        targetEntityId: userId,
        ...(valueDiff ? { before: valueDiff.before, after: valueDiff.after } : {}),
        details: {
          changedFields: [...(valueDiff?.changed ?? []), ...privateChanged],
        },
      });
    }

    return this.toProfileDetail(updated);
  }

  /**
   * Persist a verified profile-photo storage key on the user row.
   * Called from POST /profile/photo/complete so upload alone updates the profile
   * (clients must not rely on a separate PATCH for the key).
   */
  async attachProfilePhotoKey(userId: string, storageKey: string): Promise<void> {
    const nextPhotoKey = this.normalizeProfilePhotoForStorage(storageKey);
    if (!isMediaStorageKey(nextPhotoKey)) {
      throw new BadRequestException({
        message: 'Invalid profile photo reference',
        error: 'INVALID_PROFILE_PHOTO',
      });
    }

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { profilePhotoUrl: true },
    });

    const previousKey =
      user.profilePhotoUrl != null
        ? (this.storage.resolveObjectKey(user.profilePhotoUrl) ?? user.profilePhotoUrl)
        : null;

    if (previousKey === nextPhotoKey) {
      return;
    }

    if (previousKey) {
      await this.storage.deleteObject(user.profilePhotoUrl);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { profilePhotoUrl: nextPhotoKey },
    });
    await this.audit.record({
      action: 'PROFILE_PHOTO_UPLOADED',
      actorUserId: userId,
      targetUserId: userId,
      targetEntityType: AuditEntityType.User,
      targetEntityId: userId,
      before: { profilePhotoUrl: previousKey },
      after: { profilePhotoUrl: nextPhotoKey },
    });
  }

  private async loadUser(userId: string): Promise<UserWithCenter> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { center: { include: { province: true } } },
    });
  }

  private normalizeProfilePhotoForStorage(profilePhotoUrl: string): string {
    return this.storage.resolveObjectKey(profilePhotoUrl) ?? profilePhotoUrl;
  }

  private async toProfileDetail(user: UserWithCenter): Promise<ProfileDetail> {
    const profilePhotoUrl = await this.mediaUrls.resolveReadUrl(user.profilePhotoUrl);
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      mobileNumber: user.mobileNumber,
      email: user.email,
      dateOfBirth: user.dateOfBirth.toISOString().slice(0, 10),
      address: user.address,
      postalCode: user.postalCode,
      centerId: user.centerId,
      centerName: user.center.name,
      provinceId: user.center.provinceId,
      provinceName: user.center.province.name,
      profilePhotoUrl,
      emergencyContactName: user.emergencyContactName,
      emergencyContactNumber: user.emergencyContactNumber,
      hasHealthCard: user.hasHealthCard,
      jerseyName: user.jerseyName,
      jerseySize: user.jerseySize,
      jerseyNumber: user.jerseyNumber,
    };
  }

  private ageInYears(dob: Date, now: Date): number {
    let age = now.getUTCFullYear() - dob.getUTCFullYear();
    const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
      age -= 1;
    }
    return age;
  }

  private generateOtp(): string {
    return String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  }
}
