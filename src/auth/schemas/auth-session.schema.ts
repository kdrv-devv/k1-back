import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ _id: false })
export class SessionAccessToken {
  @Prop({ required: true })
  hash!: string;

  @Prop({ required: true })
  expiresAt!: Date;
}

const SessionAccessTokenSchema =
  SchemaFactory.createForClass(SessionAccessToken);

@Schema({ timestamps: true })
export class AuthSession {
  @Prop({ required: true, index: true, trim: true })
  userId!: string;

  @Prop({ type: [SessionAccessTokenSchema], required: true })
  accessTokens!: SessionAccessToken[];

  @Prop({ required: true, unique: true, index: true })
  refreshTokenHash!: string;

  @Prop({ required: true })
  refreshTokenExpiresAt!: Date;
}

export type AuthSessionDocument = HydratedDocument<AuthSession>;
export const AuthSessionSchema = SchemaFactory.createForClass(AuthSession);

AuthSessionSchema.index(
  { refreshTokenExpiresAt: 1 },
  { expireAfterSeconds: 0 },
);
AuthSessionSchema.index({ 'accessTokens.hash': 1 });
