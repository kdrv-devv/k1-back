export interface PublicUser {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  phoneVerified: boolean;
  lastLoginAt?: Date | null;
}
