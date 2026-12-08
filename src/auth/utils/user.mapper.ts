import { PublicUser } from '../../users/interfaces/public-user.interface';
import { User } from '../../users/schemas/user.schema';

export function toPublicUser(user: User): PublicUser {
  const parts = user.fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? user.fullName;
  const lastName = parts.slice(1).join(' ');

  return {
    id: user.id,
    fullName: user.fullName,
    firstName,
    lastName,
    phone: user.phone,
    region: user.region,
    role: user.role,
    phoneVerified: user.phoneVerified,
    lastLoginAt: user.lastLoginAt ?? null,
  };
}
