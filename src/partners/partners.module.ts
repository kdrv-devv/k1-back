import { forwardRef, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ProductsModule } from '../products/products.module';
import { UsersModule } from '../users/users.module';
import { PartnersController } from './controllers/partners.controller';
import { PartnerStreamsRepository } from './repositories/partner-streams.repository';
import { PartnersService } from './services/partners.service';
import { PartnerStream, PartnerStreamSchema } from './schemas/partner-stream.schema';

@Module({
  imports: [forwardRef(() => AuthModule), forwardRef(() => ProductsModule), forwardRef(() => UsersModule), MongooseModule.forFeature([{ name: PartnerStream.name, schema: PartnerStreamSchema }])],
  controllers: [PartnersController],
  providers: [PartnerStreamsRepository, PartnersService],
  exports: [PartnerStreamsRepository, PartnersService],
})
export class PartnersModule {}
