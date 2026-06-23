export class CreateUserDto {
  id?: string;
  fullName!: string;
  phone!: string;
  password!: string;
  role?: string;
}
