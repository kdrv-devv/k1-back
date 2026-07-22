import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  AuthSession,
  AuthSessionDocument,
} from '../schemas/auth-session.schema';

const MAX_ACCESS_TOKENS_PER_SESSION = 10;

@Injectable()
export class AuthSessionsRepository {
  constructor(
    @InjectModel(AuthSession.name)
    private readonly authSessionModel: Model<AuthSessionDocument>,
  ) {}

  async create(
    payload: Omit<AuthSession, 'createdAt' | 'updatedAt'>,
  ): Promise<AuthSession> {
    const session = new this.authSessionModel(payload);
    return (await session.save()).toObject<AuthSession>();
  }

  async findByAccessTokenHash(
    accessTokenHash: string,
  ): Promise<AuthSession | null> {
    return this.authSessionModel
      .findOne({
        accessTokens: {
          $elemMatch: {
            hash: accessTokenHash,
            expiresAt: { $gt: new Date() },
          },
        },
      })
      .lean<AuthSession>()
      .exec();
  }

  async findByRefreshTokenHash(
    refreshTokenHash: string,
  ): Promise<AuthSession | null> {
    return this.authSessionModel
      .findOne({ refreshTokenHash, refreshTokenExpiresAt: { $gt: new Date() } })
      .lean<AuthSession>()
      .exec();
  }

  async addAccessToken(
    refreshTokenHash: string,
    accessTokenHash: string,
    accessTokenExpiresAt: Date,
  ): Promise<void> {
    await this.authSessionModel
      .updateOne(
        { refreshTokenHash },
        {
          $push: {
            accessTokens: {
              $each: [
                { hash: accessTokenHash, expiresAt: accessTokenExpiresAt },
              ],
              $slice: -MAX_ACCESS_TOKENS_PER_SESSION,
            },
          },
        },
      )
      .exec();
  }

  async deleteByAccessTokenHash(accessTokenHash: string): Promise<void> {
    await this.authSessionModel
      .deleteOne({ 'accessTokens.hash': accessTokenHash })
      .exec();
  }
}
