import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { PartnerWithdrawal, PartnerWithdrawalDocument, WithdrawalStatus } from '../schemas/partner-withdrawal.schema';

@Injectable()
export class PartnerWithdrawalsRepository {
  constructor(@InjectModel(PartnerWithdrawal.name) private readonly model: Model<PartnerWithdrawalDocument>) {}

  create(withdrawal: Pick<PartnerWithdrawal, 'id' | 'partnerId' | 'amount' | 'cardNumber' | 'status'>): Promise<PartnerWithdrawal> {
    return new this.model(withdrawal).save().then((saved) => saved.toObject<PartnerWithdrawal>());
  }

  findMine(partnerId: string): Promise<PartnerWithdrawal[]> {
    return this.model.find({ partnerId }).sort({ createdAt: -1 }).limit(50).lean<PartnerWithdrawal[]>().exec();
  }

  findPending(): Promise<PartnerWithdrawal[]> {
    return this.model.find({ status: 'PENDING' }).sort({ createdAt: 1 }).limit(100).lean<PartnerWithdrawal[]>().exec();
  }

  async reservedAmount(partnerId: string): Promise<number> {
    const rows = await this.model.aggregate<{ total: number }>([
      { $match: { partnerId, status: { $in: ['PENDING', 'APPROVED'] } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).exec();
    return rows[0]?.total ?? 0;
  }

  async approvedAmount(partnerId: string): Promise<number> {
    const rows = await this.model.aggregate<{ total: number }>([
      { $match: { partnerId, status: 'APPROVED' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]).exec();
    return rows[0]?.total ?? 0;
  }

  findPendingById(id: string): Promise<PartnerWithdrawal | null> {
    return this.model.findOne({ id, status: 'PENDING' }).lean<PartnerWithdrawal>().exec();
  }

  decide(id: string, status: Exclude<WithdrawalStatus, 'PENDING'>, actorId: string): Promise<PartnerWithdrawal | null> {
    return this.model.findOneAndUpdate({ id, status: 'PENDING' },
      { $set: { status, decidedBy: actorId, decidedAt: new Date() } },
      { returnDocument: 'after' }).lean<PartnerWithdrawal>().exec();
  }
}
