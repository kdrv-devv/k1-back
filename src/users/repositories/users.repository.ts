import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserAddress, UserDocument } from '../schemas/user.schema';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { PaginatedResponse } from '../../shared/interfaces/paginated-response.interface';
import { parseListQuery } from '../../shared/utils/pagination';
import type { UserRole } from '../../shared/constants/user-roles';

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
  ) {}

  async count(): Promise<number> {
    return this.userModel.countDocuments().exec();
  }

  async create(dto: CreateUserPayload): Promise<User> {
    const created = new this.userModel({
      ...dto,
      role: dto.role ?? 'user',
      phoneVerified: dto.phoneVerified ?? false,
      isBlocked: dto.isBlocked ?? false,
    });
    const saved = await created.save();
    return saved.toObject<User>();
  }

  async findByPhone(phone: string): Promise<User | null> {
    return this.userModel.findOne({ phone }).lean<User>().exec();
  }

  async findById(id: string): Promise<User | null> {
    return this.userModel.findOne({ id }).lean<User>().exec();
  }

  async countByRole(role: UserRole): Promise<number> {
    return this.userModel.countDocuments({ role }).exec();
  }

  async findByRole(role: UserRole): Promise<User | null> {
    return this.userModel.findOne({ role }).lean<User>().exec();
  }

  async findByAccessTokenHash(accessTokenHash: string): Promise<User | null> {
    return this.userModel
      .findOne({
        accessTokenHash,
        accessTokenExpiresAt: { $gt: new Date() },
      })
      .lean<User>()
      .exec();
  }

  async findByRefreshTokenHash(refreshTokenHash: string): Promise<User | null> {
    return this.userModel.findOne({ refreshTokenHash }).lean<User>().exec();
  }

  async findAll(query: ListUsersQueryLike): Promise<PaginatedResponse<User>> {
    const parsed = parseListQuery(query);
    const where: Record<string, unknown> = {};

    if (query.search) {
      where.$or = [
        { fullName: { $regex: query.search, $options: 'i' } },
        { phone: { $regex: query.search, $options: 'i' } },
      ];
    }

    if (query.role) {
      where.role = query.role;
    } else if (query.roles?.length) {
      where.role = { $in: query.roles };
    }

    const [items, total] = await Promise.all([
      this.userModel
        .find(where)
        .select(
          'id fullName phone role phoneVerified isBlocked lastLoginAt createdAt updatedAt',
        )
        .sort({ [parsed.sortBy]: parsed.sortOrder, createdAt: -1 })
        .skip(parsed.skip)
        .limit(parsed.limit)
        .lean<User[]>()
        .exec(),
      this.userModel.countDocuments(where).exec(),
    ]);

    return {
      data: items,
      meta: {
        page: parsed.page,
        limit: parsed.limit,
        total,
        totalPages: Math.max(Math.ceil(total / parsed.limit), 1),
      },
    };
  }

  async updateById(
    id: string,
    dto: UpdateUserDto &
      Partial<{
        region: string;
        passwordHash: string;
        accessTokenHash: string | null;
        accessTokenExpiresAt: Date | null;
        refreshTokenHash: string | null;
        refreshTokenExpiresAt: Date | null;
        lastLoginAt: Date | null;
      }>,
  ): Promise<User | null> {
    return this.userModel
      .findOneAndUpdate({ id }, dto, { returnDocument: 'after' })
      .lean<User>()
      .exec();
  }

  promoteToPartner(
    id: string,
    fullName: string,
    region: string,
  ): Promise<User | null> {
    return this.userModel
      .findOneAndUpdate(
        { id, role: 'user', isBlocked: false },
        { $set: { fullName, region, role: 'partner', phoneVerified: true } },
        { returnDocument: 'after' },
      )
      .lean<User>()
      .exec();
  }

  async updateAddresses(
    id: string,
    addresses: UserAddress[],
  ): Promise<User | null> {
    return this.userModel
      .findOneAndUpdate(
        { id },
        { $set: { addresses } },
        { returnDocument: 'after' },
      )
      .lean<User>()
      .exec();
  }

  async updateTokens(
    id: string,
    tokens: {
      accessTokenHash: string;
      accessTokenExpiresAt: Date;
      refreshTokenHash: string;
      refreshTokenExpiresAt: Date;
      lastLoginAt: Date;
    },
  ): Promise<User | null> {
    return this.updateById(id, tokens);
  }

  async clearTokens(id: string): Promise<User | null> {
    return this.updateById(id, {
      accessTokenHash: null,
      accessTokenExpiresAt: null,
      refreshTokenHash: null,
      refreshTokenExpiresAt: null,
    });
  }

  async delete(id: string): Promise<void> {
    await this.userModel.deleteOne({ id }).exec();
  }

  async seed(users: CreateUserPayload[]): Promise<void> {
    const existingCount = await this.count();
    if (existingCount > 0) {
      return;
    }

    await this.userModel.insertMany(
      users.map((user) => ({
        ...user,
        role: user.role ?? 'user',
        phoneVerified: true,
        isBlocked: user.isBlocked ?? false,
      })),
    );
  }
}

type ListUsersQueryLike = {
  page?: string;
  limit?: string;
  search?: string;
  role?: string;
  roles?: UserRole[];
  sortBy?: string;
  sortOrder?: string;
};

type CreateUserPayload = Omit<CreateUserDto, 'password'> & {
  passwordHash: string;
  region?: string;
  isBlocked?: boolean;
  phoneVerified?: boolean;
};
