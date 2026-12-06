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
}
