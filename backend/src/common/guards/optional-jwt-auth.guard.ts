import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Same as JwtAuthGuard but never throws: request.user is simply undefined
// for anonymous callers. Used on routes non-members are allowed to read.
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(_err: any, user: any): TUser {
    return user as TUser;
  }
}
