import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true, trim: true })
  id!: string;

  @Prop({ required: true, trim: true })
  fullName!: string;

  @Prop({ required: true, unique: true, trim: true })
  phone!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ default: 'user', trim: true })
  role!: string;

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
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
