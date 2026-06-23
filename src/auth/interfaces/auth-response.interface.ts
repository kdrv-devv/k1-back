import { PublicUser } from '../../users/interfaces/public-user.interface';

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}
