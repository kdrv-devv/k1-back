import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Logger } from '@nestjs/common';
import { lookup, resolveSrv } from 'node:dns/promises';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { BannersModule } from './banners/banners.module';
import { SettingsModule } from './settings/settings.module';
import { TelegramModule } from './telegram/telegram.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';
import { AdminModule } from './admin/admin.module';
import { NewsletterModule } from './newsletter/newsletter.module';
import { PartnersModule } from './partners/partners.module';

const fallbackMongoUri = 'mongodb://127.0.0.1:27017/k1-shop';
const logger = new Logger('MongoBootstrap');

async function resolveMongoUri(mongoUri: string | undefined, mongoFallbackUri: string): Promise<string> {
  const uri = mongoUri?.trim();

  if (!uri) {
    return mongoFallbackUri;
  }

  if (!uri.startsWith('mongodb+srv://')) {
    return uri;
  }

  try {
    const parsed = new URL(uri);
    const srvRecords = await resolveSrv(`_mongodb._tcp.${parsed.hostname}`);

    for (const record of srvRecords) {
      await lookup(record.name);
    }

    return uri;
  } catch (error) {
    logger.warn(
      `Mongo Atlas host is not reachable, falling back to local MongoDB at ${mongoFallbackUri}`
    );
    logger.debug(error);
    return mongoFallbackUri;
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        uri: await resolveMongoUri(
          configService.get<string>('MONGODB_URI'),
          configService.get<string>('MONGODB_URI_FALLBACK') ?? fallbackMongoUri
        ),
      }),
      inject: [ConfigService],
    }),
    AuthModule,
    UsersModule,
    CategoriesModule,
    ProductsModule,
    BannersModule,
    SettingsModule,
    TelegramModule,
    CartModule,
    OrdersModule,
    AdminModule,
    NewsletterModule,
    PartnersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
