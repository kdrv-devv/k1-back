import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

export type UploadedSettingsImageFile = {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
};

type CloudinaryUploadResponse = {
  secure_url?: string;
  url?: string;
};

export type SettingsImageUploadResult = {
  url: string;
};

@Injectable()
export class SettingsImageService {
  constructor(private readonly configService: ConfigService) {}

  async upload(
    file?: UploadedSettingsImageFile,
  ): Promise<SettingsImageUploadResult> {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Only image files are allowed');
    }

    const cloudName = this.configService.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.configService.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.configService.get<string>('CLOUDINARY_API_SECRET');
    const folder =
      this.configService.get<string>('CLOUDINARY_FOLDER_SETTINGS') ??
      'k1-shop/settings';

    if (!cloudName || !apiKey || !apiSecret) {
      throw new InternalServerErrorException(
        'Cloudinary configuration is missing',
      );
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signaturePayload = `folder=${folder}&timestamp=${timestamp}`;
    const signature = createHash('sha1')
      .update(`${signaturePayload}${apiSecret}`)
      .digest('hex');
    const arrayBuffer = file.buffer.buffer.slice(
      file.buffer.byteOffset,
      file.buffer.byteOffset + file.buffer.byteLength,
    ) as ArrayBuffer;

    const formData = new FormData();
    formData.append(
      'file',
      new Blob([arrayBuffer], { type: file.mimetype }),
      file.originalname,
    );
    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('folder', folder);
    formData.append('signature', signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: 'POST',
        body: formData,
      },
    );

    if (!response.ok) {
      const errorBody = await response.text();
      throw new InternalServerErrorException(
        errorBody || 'Failed to upload image to Cloudinary',
      );
    }

    const data = (await response.json()) as CloudinaryUploadResponse;
    const url = data.secure_url ?? data.url;

    if (!url) {
      throw new InternalServerErrorException(
        'Cloudinary upload returned an invalid response',
      );
    }

    return { url };
  }
}
