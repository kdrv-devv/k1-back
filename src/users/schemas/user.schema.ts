import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { USER_ROLES, type UserRole } from '../../shared/constants/user-roles';

@Schema({ _id: false })
export class UserAddress {
  @Prop({ required: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  label!: string;

  @Prop({ required: true, trim: true })
  city!: string;

  @Prop({ required: true, trim: true })
  address!: string;

  @Prop({ trim: true })
  entrance?: string;

  @Prop({ trim: true })
  floor?: string;

  @Prop({ trim: true })
  apartment?: string;

  @Prop({ trim: true })
  note?: string;

  @Prop()
  latitude?: number;

  @Prop()
  longitude?: number;

  @Prop({ default: false })
  isDefault!: boolean;

  @Prop({ required: true })
  createdAt!: Date;

  @Prop({ required: true })
  updatedAt!: Date;
}

export const UserAddressSchema = SchemaFactory.createForClass(UserAddress);

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ trim: true })
  region?: string;

  @Prop({ required: true, unique: true, trim: true })
  phone!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ default: 'user', enum: USER_ROLES, trim: true })
  role!: UserRole;

  @Prop({ default: false })
  phoneVerified!: boolean;

  @Prop({ default: false })
  isBlocked!: boolean;

  @Prop({ type: String, default: null })
  accessTokenHash?: string | null;

  @Prop({ type: Date, default: null })
  accessTokenExpiresAt?: Date | null;

  @Prop({ type: String, default: null })
  refreshTokenHash?: string | null;

  @Prop({ type: Date, default: null })
  refreshTokenExpiresAt?: Date | null;

  @Prop({ type: Date, default: null })
  lastLoginAt?: Date | null;

  @Prop({ type: [UserAddressSchema], default: [] })
  addresses!: UserAddress[];
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
