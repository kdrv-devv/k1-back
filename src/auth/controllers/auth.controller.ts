import { Body, Controller, Get, Headers, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { RegisterDto } from '../dto/register.dto';
import { LoginDto } from '../dto/login.dto';
import { RefreshDto } from '../dto/refresh.dto';
import { RequestRegisterCodeDto } from '../dto/request-register-code.dto';
import { VerifyRegisterCodeDto } from '../dto/verify-register-code.dto';
import { RequestLoginCodeDto } from '../dto/request-login-code.dto';
import { VerifyLoginCodeDto } from '../dto/verify-login-code.dto';
import { CompletePartnerRegistrationDto } from '../dto/complete-partner-registration.dto';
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

  @Post('register/request-code')
  requestRegisterCode(@Body() dto: RequestRegisterCodeDto) {
    return this.authService.requestRegisterCode(dto);
  }

  @Post('register/verify')
  async verifyRegisterCode(
    @Body() dto: VerifyRegisterCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyRegisterCode(dto);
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

  @Post('login/request-code')
  requestLoginCode(@Body() dto: RequestLoginCodeDto) {
    return this.authService.requestLoginCode(dto);
  }

  @Post('login/verify')
  async verifyLoginCode(
    @Body() dto: VerifyLoginCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyLoginCode(dto);
    response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('partner/request-code')
  requestPartnerCode(@Body() dto: RequestLoginCodeDto) {
    return this.authService.requestPartnerCode(dto);
  }

  @Post('partner/verify')
  async verifyPartnerCode(
    @Body() dto: VerifyLoginCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.verifyPartnerCode(dto);
    if ('refreshToken' in result)
      response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('partner/complete')
  async completePartnerRegistration(
    @Body() dto: CompletePartnerRegistrationDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.completePartnerRegistration(dto);
    response.setHeader('Set-Cookie', buildRefreshCookie(result.refreshToken));
    return result;
  }

  @Post('refresh')
  async refresh(
    @Body() dto: Partial<RefreshDto> | undefined,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken =
      dto?.refreshToken ?? readRefreshCookie(request.headers.cookie);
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
