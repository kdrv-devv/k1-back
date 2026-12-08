import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { hashPassword } from '../../shared/utils/crypto';
import { toPublicUser } from '../../auth/utils/user.mapper';
import { CreatePartnerAccountDto } from '../dto/create-partner-account.dto';
import { randomBytes } from 'crypto';
import { ProductsRepository } from '../../products/repositories/products.repository';
import { UsersRepository } from '../../users/repositories/users.repository';
import { PartnerStreamsRepository } from '../repositories/partner-streams.repository';
import { CreatePartnerStreamDto } from '../dto/create-partner-stream.dto';
import { PARTNER_CABINET_ROLES } from '../../shared/constants/user-roles';

@Injectable()
export class PartnersService {
  constructor(
    private readonly streams: PartnerStreamsRepository,
    private readonly products: ProductsRepository,
    private readonly users: UsersRepository,
  ) {}

  async createAccount(dto: CreatePartnerAccountDto) {
    const existing = await this.users.findByPhone(dto.phone);
    if (existing) throw new ConflictException('Phone already exists');
    const user = await this.users.create({
      id: randomUUID(), fullName: dto.fullName.trim(), phone: dto.phone,
      passwordHash: hashPassword(randomUUID()), role: 'partner',
      phoneVerified: false, isBlocked: false,
    });
    return toPublicUser(user);
  }

  async listAccounts(page: number) {
    const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1;
    const result = await this.users.findAll({ roles: PARTNER_CABINET_ROLES, page: String(safePage), limit: '20' });
    return { ...result, data: result.data.map(toPublicUser) };
  }

  async createStream(partnerId: string, dto: CreatePartnerStreamDto) {
    const partner = await this.users.findById(partnerId);
    if (!partner || !PARTNER_CABINET_ROLES.includes(partner.role) || partner.isBlocked) throw new NotFoundException('Partner not found');
    const product = await this.products.findById(dto.productId);
    if (!product || product.status !== 'ACTIVE' || !product.isAvailable) throw new NotFoundException('Product not found');
    if (!product.partnerCommission) throw new BadRequestException('Partner commission is not configured for this product');
    const existing = await this.streams.findByPartnerAndProduct(partnerId, product.id);
    if (existing) return { ...existing, url: `/stream/${existing.code}` };
    const code = randomBytes(9).toString('base64url');
    const stream = await this.streams.create({ code, partnerId, productId: product.id, name: dto.name.trim() });
    return { ...stream, url: `/stream/${code}` };
  }

  listMyStreams(partnerId: string, page: number, productIds?: string) {
    if (productIds !== undefined) {
      const ids = productIds.split(',').filter(Boolean);
      if (!ids.length || ids.length > 8) throw new BadRequestException('Specify 1 to 8 product IDs');
      return this.streams.findByPartnerAndProducts(partnerId, ids);
    }
    const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1;
    return this.streams.findByPartner(partnerId, safePage, 20);
  }

  async resolveStream(code: string) {
    const stream = await this.streams.findByCode(code);
    if (!stream) throw new NotFoundException('Stream not found');
    const [partner, product] = await Promise.all([
      this.users.findById(stream.partnerId),
      this.products.findById(stream.productId),
    ]);
    if (!partner || !PARTNER_CABINET_ROLES.includes(partner.role) || partner.isBlocked || !product || product.status !== 'ACTIVE' || !product.isAvailable) {
      throw new NotFoundException('Stream not found');
    }
    return { code: stream.code, productId: product.id, slug: product.slug };
  }

  async setProductCommission(productId: string, amount: number) {
    const current = await this.products.findById(productId);
    if (!current) throw new NotFoundException('Product not found');
    if (amount > current.price) throw new BadRequestException('Commission cannot exceed product price');
    const product = await this.products.updatePartnerCommission(productId, amount);
    if (!product) throw new NotFoundException('Product not found');
    return { productId: product.id, amount: product.partnerCommission };
  }
}
