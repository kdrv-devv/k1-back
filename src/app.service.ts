import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello() {
    return {
      name: 'K1 Shop API',
      status: 'ok',
    };
  }
}
