export class UpdateUserDto {
  fullName?: string;
  phone?: string;
  password?: string;
  role?: string;
  phoneVerified?: boolean;
  isBlocked?: boolean;
}
