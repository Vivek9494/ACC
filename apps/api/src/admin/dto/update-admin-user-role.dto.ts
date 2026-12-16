import { ADMIN_ASSIGNABLE_ROLES, UserRole, type UpdateAdminUserRoleRequest } from '@acc/types';
import { IsIn } from 'class-validator';

export class UpdateAdminUserRoleDto implements UpdateAdminUserRoleRequest {
  @IsIn(ADMIN_ASSIGNABLE_ROLES)
  platformRole!: UserRole;
}
