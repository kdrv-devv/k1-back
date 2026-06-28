import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { UsersRepository } from '../repositories/users.repository';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { ListUsersQueryDto } from '../dto/list-users.query';
import { CreateUserAddressDto } from '../dto/create-user-address.dto';
import { UpdateUserAddressDto } from '../dto/update-user-address.dto';
import type { UserAddress } from '../schemas/user.schema';
import { hashPassword } from '../../shared/utils/crypto';
import {
  SUPER_ADMIN_ROLE,
  type UserRole,
} from '../../shared/constants/user-roles';

const MAX_USER_ADDRESSES = 10;

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.bootstrapSuperAdminFromEnv();
  }

  async create(dto: CreateUserDto) {
    const role = dto.role ?? 'user';
    this.assertManageableRole(role);

    const existing = await this.usersRepository.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('User phone already exists');
    }

    return this.usersRepository.create({
      id: dto.id ?? dto.phone.replace(/\D/g, ''),
      fullName: dto.fullName,
      phone: dto.phone,
      passwordHash: hashPassword(dto.password),
      role,
      isBlocked: false,
    });
  }

  async findAll(query: ListUsersQueryDto) {
    return this.usersRepository.findAll(query);
  }

  async findOne(id: string) {
    const user = await this.usersRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByPhone(phone: string) {
    return this.usersRepository.findByPhone(phone);
  }

  async update(id: string, dto: UpdateUserDto, actorId?: string) {
    const target = await this.findOne(id);

    if (dto.phone) {
      const existing = await this.usersRepository.findByPhone(dto.phone);
      if (existing && existing.id !== id) {
        throw new ConflictException('User phone already exists');
      }
    }

    if (dto.role) {
      this.assertManageableRole(dto.role);
    }

    if (
      target.role === SUPER_ADMIN_ROLE &&
      (dto.role || dto.isBlocked === true || actorId === id)
    ) {
      throw new ForbiddenException('Super admin account cannot be downgraded or blocked');
    }

    const user = await this.usersRepository.updateById(id, {
      ...dto,
      ...(dto.password ? { passwordHash: hashPassword(dto.password) } : {}),
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async remove(id: string, actorId?: string) {
    const user = await this.findOne(id);
    if (user.role === SUPER_ADMIN_ROLE || actorId === id) {
      throw new ForbiddenException('This account cannot be deleted');
    }

    await this.usersRepository.delete(id);
    return { success: true };
  }

  private assertManageableRole(role: UserRole) {
    if (role === SUPER_ADMIN_ROLE) {
      throw new ForbiddenException('Only one super admin is allowed');
    }
  }

  private async bootstrapSuperAdminFromEnv(): Promise<void> {
    const existingSuperAdmin =
      await this.usersRepository.findByRole(SUPER_ADMIN_ROLE);
    if (existingSuperAdmin) {
      return;
    }

    const phone = this.configService.get<string>('SUPER_ADMIN_PHONE')?.trim();
    const password = this.configService
      .get<string>('SUPER_ADMIN_PASSWORD')
      ?.trim();
    const fullName =
      this.configService.get<string>('SUPER_ADMIN_FULL_NAME')?.trim() ||
      'Super Admin';

    if (!phone || !password) {
      this.logger.warn(
        'No super admin exists. Set SUPER_ADMIN_PHONE and SUPER_ADMIN_PASSWORD to bootstrap the first super admin.',
      );
      return;
    }

    if (password.length < 8) {
      throw new BadRequestException(
        'SUPER_ADMIN_PASSWORD must be at least 8 characters long',
      );
    }

    const existingByPhone = await this.usersRepository.findByPhone(phone);
    if (existingByPhone && existingByPhone.role !== SUPER_ADMIN_ROLE) {
      await this.usersRepository.updateById(existingByPhone.id, {
        role: SUPER_ADMIN_ROLE,
        isBlocked: false,
        phoneVerified: true,
        passwordHash: hashPassword(password),
      });
      return;
    }

    if (existingByPhone) {
      return;
    }

    await this.usersRepository.create({
      id: phone.replace(/\D/g, ''),
      fullName,
      phone,
      passwordHash: hashPassword(password),
      role: SUPER_ADMIN_ROLE,
      isBlocked: false,
      phoneVerified: true,
    });
  }

  async findAddresses(userId: string): Promise<UserAddress[]> {
    const user = await this.findOne(userId);
    return this.normalizeAddresses(user.addresses ?? []);
  }

  async createAddress(
    userId: string,
    dto: CreateUserAddressDto,
  ): Promise<UserAddress[]> {
    const user = await this.findOne(userId);
    const addresses = this.normalizeAddresses(user.addresses ?? []);

    if (addresses.length >= MAX_USER_ADDRESSES) {
      throw new BadRequestException('Address limit reached');
    }

    const now = new Date();
    const shouldBeDefault = addresses.length === 0 || dto.isDefault === true;
    const nextAddress: UserAddress = {
      id: randomUUID(),
      label: dto.label.trim(),
      city: dto.city.trim(),
      address: dto.address.trim(),
      entrance: this.optionalTrim(dto.entrance),
      floor: this.optionalTrim(dto.floor),
      apartment: this.optionalTrim(dto.apartment),
      note: this.optionalTrim(dto.note),
      latitude: dto.latitude,
      longitude: dto.longitude,
      isDefault: shouldBeDefault,
      createdAt: now,
      updatedAt: now,
    };

    const nextAddresses = [
      ...addresses.map((address) => ({
        ...address,
        isDefault: shouldBeDefault ? false : address.isDefault,
      })),
      nextAddress,
    ];

    return this.saveAddresses(userId, nextAddresses);
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateUserAddressDto,
  ): Promise<UserAddress[]> {
    const addresses = await this.findAddresses(userId);
    const target = addresses.find((address) => address.id === addressId);

    if (!target) {
      throw new NotFoundException('Address not found');
    }

    const shouldBeDefault = dto.isDefault === true;
    const nextAddresses = addresses.map((address) => {
      if (address.id !== addressId) {
        return {
          ...address,
          isDefault: shouldBeDefault ? false : address.isDefault,
        };
      }

      return {
        ...address,
        label: dto.label?.trim() ?? address.label,
        city: dto.city?.trim() ?? address.city,
        address: dto.address?.trim() ?? address.address,
        entrance:
          dto.entrance === undefined
            ? address.entrance
            : this.optionalTrim(dto.entrance),
        floor:
          dto.floor === undefined ? address.floor : this.optionalTrim(dto.floor),
        apartment:
          dto.apartment === undefined
            ? address.apartment
            : this.optionalTrim(dto.apartment),
        note: dto.note === undefined ? address.note : this.optionalTrim(dto.note),
        latitude: dto.latitude === undefined ? address.latitude : dto.latitude,
        longitude:
          dto.longitude === undefined ? address.longitude : dto.longitude,
        isDefault: shouldBeDefault ? true : address.isDefault,
        updatedAt: new Date(),
      };
    });

    return this.saveAddresses(userId, this.ensureOneDefault(nextAddresses));
  }

  async deleteAddress(userId: string, addressId: string) {
    const addresses = await this.findAddresses(userId);
    const exists = addresses.some((address) => address.id === addressId);

    if (!exists) {
      throw new NotFoundException('Address not found');
    }

    const nextAddresses = this.ensureOneDefault(
      addresses.filter((address) => address.id !== addressId),
    );
    await this.saveAddresses(userId, nextAddresses);

    return { success: true };
  }

  async setDefaultAddress(
    userId: string,
    addressId: string,
  ): Promise<UserAddress[]> {
    const addresses = await this.findAddresses(userId);
    const exists = addresses.some((address) => address.id === addressId);

    if (!exists) {
      throw new NotFoundException('Address not found');
    }

    return this.saveAddresses(
      userId,
      addresses.map((address) => ({
        ...address,
        isDefault: address.id === addressId,
        updatedAt: address.id === addressId ? new Date() : address.updatedAt,
      })),
    );
  }

  private async saveAddresses(
    userId: string,
    addresses: UserAddress[],
  ): Promise<UserAddress[]> {
    const user = await this.usersRepository.updateAddresses(userId, addresses);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.normalizeAddresses(user.addresses ?? []);
  }

  private normalizeAddresses(addresses: UserAddress[]): UserAddress[] {
    return this.ensureOneDefault(addresses).map((address) => ({
      ...address,
      createdAt: address.createdAt ? new Date(address.createdAt) : new Date(),
      updatedAt: address.updatedAt ? new Date(address.updatedAt) : new Date(),
    }));
  }

  private ensureOneDefault(addresses: UserAddress[]): UserAddress[] {
    if (addresses.length === 0) {
      return [];
    }

    if (addresses.some((address) => address.isDefault)) {
      let defaultSeen = false;
      return addresses.map((address) => {
        if (!address.isDefault) {
          return address;
        }

        if (defaultSeen) {
          return { ...address, isDefault: false };
        }

        defaultSeen = true;
        return address;
      });
    }

    return addresses.map((address, index) => ({
      ...address,
      isDefault: index === 0,
    }));
  }

  private optionalTrim(value?: string): string | undefined {
    const normalized = value?.trim();
    return normalized || undefined;
  }
}
