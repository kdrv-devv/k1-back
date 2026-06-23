import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Settings, SettingsDocument } from '../schemas/settings.schema';
import { UpdateSettingsDto } from '../dto/update-settings.dto';
import { DEFAULT_SETTINGS } from '../../shared/constants/seed-data';

@Injectable()
export class SettingsRepository {
  constructor(
    @InjectModel(Settings.name)
    private readonly settingsModel: Model<SettingsDocument>,
  ) {}

  async findPublic(): Promise<Settings | null> {
    return this.settingsModel
      .findOne({ id: DEFAULT_SETTINGS.id })
      .lean<Settings>()
      .exec();
  }

  async update(dto: UpdateSettingsDto): Promise<Settings | null> {
    return this.settingsModel
      .findOneAndUpdate({ id: DEFAULT_SETTINGS.id }, dto, {
        new: true,
        upsert: true,
      })
      .lean<Settings>()
      .exec();
  }

  async seed(): Promise<void> {
    const existing = await this.findPublic();
    if (existing) {
      return;
    }

    await this.settingsModel.create(DEFAULT_SETTINGS);
  }
}
