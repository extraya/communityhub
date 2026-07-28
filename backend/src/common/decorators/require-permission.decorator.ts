import { SetMetadata } from '@nestjs/common';
import { Permission } from '../permissions';

export const PERMISSION_KEY = 'permission';

// Usage: @RequirePermission('post:delete:any')
// The guard reads this metadata, resolves the caller's membership for the
// community in the route params, and evaluates it against the matrix.
export const RequirePermission = (permission: Permission) => SetMetadata(PERMISSION_KEY, permission);
