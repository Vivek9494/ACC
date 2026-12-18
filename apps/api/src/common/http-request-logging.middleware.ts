import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

import { clientAppMeta, formatClientAppMeta } from './client-app-meta';

/** Logs every HTTP request with client app version / platform when present. */
@Injectable()
export class HttpRequestLoggingMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, _res: Response, next: NextFunction): void {
    this.logger.log(
      `${req.method} ${req.originalUrl} ${formatClientAppMeta(clientAppMeta(req))}`,
    );
    next();
  }
}
