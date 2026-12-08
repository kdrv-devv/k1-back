import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { PartnerStream, PartnerStreamDocument } from '../schemas/partner-stream.schema';

@Injectable()
export class PartnerStreamsRepository {
  constructor(@InjectModel(PartnerStream.name) private readonly model: Model<PartnerStreamDocument>) {}

  async create(stream: Pick<PartnerStream, 'code' | 'partnerId' | 'productId' | 'name'>): Promise<PartnerStream> {
    return (await new this.model(stream).save()).toObject<PartnerStream>();
  }

  findByCode(code: string): Promise<PartnerStream | null> {
    return this.model.findOne({ code, isActive: true }).lean<PartnerStream>().exec();
  }

  findByPartner(partnerId: string, page: number, limit: number): Promise<PartnerStream[]> {
    return this.model.find({ partnerId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean<PartnerStream[]>().exec();
  }

  findByPartnerAndProduct(partnerId: string, productId: string): Promise<PartnerStream | null> {
    return this.model.findOne({ partnerId, productId, isActive: true }).sort({ createdAt: -1 }).lean<PartnerStream>().exec();
  }

  findByPartnerAndProducts(partnerId: string, productIds: string[]): Promise<PartnerStream[]> {
    return this.model.aggregate<PartnerStream>([
      { $match: { partnerId, productId: { $in: productIds }, isActive: true } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: '$productId', stream: { $first: '$$ROOT' } } },
      { $replaceRoot: { newRoot: '$stream' } },
    ]).exec();
  }
}
