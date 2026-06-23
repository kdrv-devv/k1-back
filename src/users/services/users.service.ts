import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { UsersRepository } from '../repositories/users.repository';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { ListUsersQueryDto } from '../dto/list-users.query';
import { hashPassword } from '../../shared/utils/crypto';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(private readonly usersRepository: UsersRepository) {}

  async onModuleInit(): Promise<void> {
    await this.usersRepository.seed([
      {
        id: 'admin',
        fullName: 'Admin User',
        phone: '+998900000000',
        passwordHash: hashPassword('Admin12345!'),
        role: 'admin',
        isBlocked: false,
      },
    ]);
  }

  async create(dto: CreateUserDto) {
    const existing = await this.usersRepository.findByPhone(dto.phone);
    if (existing) {
      throw new ConflictException('User phone already exists');
    }

    return this.usersRepository.create({
      id: dto.id ?? dto.phone.replace(/\D/g, ''),
      fullName: dto.fullName,
      phone: dto.phone,
      passwordHash: hashPassword(dto.password),
      role: dto.role ?? 'user',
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

  async update(id: string, dto: UpdateUserDto) {
    if (dto.phone) {
      const existing = await this.usersRepository.findByPhone(dto.phone);
      if (existing && existing.id !== id) {
        throw new ConflictException('User phone already exists');
      }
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

  async remove(id: string) {
    await this.findOne(id);
    await this.usersRepository.delete(id);
    return { success: true };
  }
}
