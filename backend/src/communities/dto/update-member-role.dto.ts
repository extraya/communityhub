import { IsIn } from 'class-validator';

export class UpdateMemberRoleDto {
  @IsIn(['OWNER', 'MODERATOR', 'MEMBER'])
  role: 'OWNER' | 'MODERATOR' | 'MEMBER';
}
