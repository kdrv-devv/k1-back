import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class AuthVerification {
  @Prop({ required: true, unique: true, trim: true })
  phone!: string;

  @Prop({ trim: true })
  fullName?: string;

  @Prop({
    required: true,
    enum: ['login', 'register', 'partner', 'partner-complete'],
  })
  purpose!: 'login' | 'register' | 'partner' | 'partner-complete';

  @Prop({ required: true })
  codeHash!: string;

  @Prop({ required: true })
  expiresAt!: Date;

  @Prop({ required: true })
  nextSendAt!: Date;

  @Prop({ required: true })
  windowStartedAt!: Date;

  @Prop({ required: true, default: 1 })
  sendCount!: number;

  @Prop({ required: true, default: 0 })
  attempts!: number;

  @Prop({ trim: true })
  lastSmsId?: string;

  @Prop({ trim: true })
  lastRequestId?: string;
}

export type AuthVerificationDocument = HydratedDocument<AuthVerification>;
export const AuthVerificationSchema =
  SchemaFactory.createForClass(AuthVerification);

AuthVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
