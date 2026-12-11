import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable, map } from 'rxjs';
import {
  REQUEST_ID_HEADER,
  type ApiSuccessResponse,
  type RequestWithId,
} from '../types/http.types.js';

@Injectable()
export class TransformResponseInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T | null> | T>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T | null> | T> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<RequestWithId>();
    const response = httpContext.getResponse<Response>();

    return next.handle().pipe(
      map((data) => {
        if (data instanceof StreamableFile || response.headersSent) {
          return data;
        }

        const requestId =
          request.requestId ??
          request.header(REQUEST_ID_HEADER)?.trim() ??
          'unknown';

        return {
          success: true,
          statusCode: response.statusCode,
          data: data === undefined ? null : data,
          timestamp: new Date().toISOString(),
          requestId,
        };
      }),
    );
  }
}
