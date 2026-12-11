import { randomUUID } from 'node:crypto';
import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Response } from 'express';
import { REQUEST_ID_HEADER, type RequestWithId } from '../types/http.types.js';

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger(RequestIdMiddleware.name);

  use(req: RequestWithId, res: Response, next: NextFunction): void {
    const incomingId = req.header(REQUEST_ID_HEADER)?.trim();
    const requestId =
      incomingId && incomingId.length > 0 && incomingId.length <= 128
        ? incomingId
        : randomUUID();

    req.requestId = requestId;
    res.setHeader(REQUEST_ID_HEADER, requestId);

    const startTime = process.hrtime.bigint();

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startTime) / 1_000_000;
      const url = req.originalUrl || req.url;
      this.logger.log(
        `[${requestId}] ${req.method} ${url} ${res.statusCode} - ${durationMs.toFixed(1)}ms`,
      );
    });

    next();
  }
}
