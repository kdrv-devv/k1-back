import { Body, Controller, Get, Headers, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshDto } from '../dto/refresh.dto';
import {
  buildRefreshCookie,
  clearRefreshCookie,
  readRefreshCookie,
} from '../utils/cookies';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.register(dto);
    response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(dto);
    response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('refresh')
  async refresh(
    @Body() dto: RefreshDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken =
      dto.refreshToken ?? readRefreshCookie(request.headers.cookie);
    const result = await this.authService.refresh({ refreshToken });
    response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('logout')
  async logout(
    @Res({ passthrough: true }) response: Response,
    @Headers('authorization') authorization?: string,
  ) {
    const accessToken = authorization?.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';
    const result = await this.authService.logout(accessToken);
    response.setHeader('Set-Cookie', clearRefreshCookie());
    return result;
  }

  @Get('me')
  me(@Headers('authorization') authorization?: string) {
    const accessToken = authorization?.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';
    return this.authService.me(accessToken);
  }
}
