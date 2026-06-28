import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthTokenGuard } from '../../auth/guards/auth-token.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { SubscribeNewsletterDto } from '../dto/subscribe-newsletter.dto';
import { SendNewsletterCampaignDto } from '../dto/send-newsletter-campaign.dto';
import { NewsletterService } from '../services/newsletter.service';

type ListSubscribersQuery = {
  page?: string;
  limit?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
};

@Controller('newsletter')
export class NewsletterController {
  constructor(private readonly newsletterService: NewsletterService) {}

  @Post('subscribe')
  subscribe(@Body() dto: SubscribeNewsletterDto) {
    return this.newsletterService.subscribe(dto);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get('subscribers')
  subscribers(@Query() query: ListSubscribersQuery) {
    return this.newsletterService.findSubscribers(query);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get('campaigns')
  campaigns(@Query() query: ListSubscribersQuery) {
    return this.newsletterService.findCampaigns(query);
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Get('summary')
  summary() {
    return this.newsletterService.getCampaignSummary();
  }

  @UseGuards(AuthTokenGuard, RolesGuard)
  @Roles('admin', 'superadmin')
  @Post('campaigns')
  sendCampaign(@Body() dto: SendNewsletterCampaignDto) {
    return this.newsletterService.sendCampaign(dto);
  }
}
