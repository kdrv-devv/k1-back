import { Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import { SettingsRepository } from '../repositories/settings.repository';
import { UpdateSettingsDto } from '../dto/update-settings.dto';

@Injectable()
export class SettingsService implements OnModuleInit {
  constructor(private readonly settingsRepository: SettingsRepository) {}

  async onModuleInit(): Promise<void> {
    await this.settingsRepository.seed();
  }

  async findPublic() {
    const settings = await this.settingsRepository.findPublic();
    if (!settings) {
      throw new NotFoundException('Settings not found');
    }

    return settings;
  }

  async findAdmin() {
    const settings = await this.settingsRepository.findAdmin();
    if (!settings) {
      throw new NotFoundException('Settings not found');
    }

    return settings;
  }

  async update(dto: UpdateSettingsDto) {
    return this.settingsRepository.update(dto);
  }
}
