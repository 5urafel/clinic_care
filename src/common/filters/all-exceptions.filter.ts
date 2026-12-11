import { randomUUID } from 'node:crypto';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  REQUEST_ID_HEADER,
  type ApiErrorResponse,
  type RequestWithId,
} from '../types/http.types.js';

interface HttpExceptionDetails {
  message: string | string[];
  error: string;
}

function formatHttpStatusLabel(statusCode: number): string {
  const enumKey = HttpStatus[statusCode];
  if (typeof enumKey !== 'string') {
    return 'Error';
  }
  return enumKey
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function extractHttpExceptionDetails(
  exception: HttpException,
  statusCode: number,
): HttpExceptionDetails {
  const rawResponse = exception.getResponse();
  const fallbackError = formatHttpStatusLabel(statusCode);

  if (typeof rawResponse === 'string') {
    return { message: rawResponse, error: fallbackError };
  }

  if (typeof rawResponse === 'object' && rawResponse !== null) {
    const responseRecord = rawResponse as Record<string, unknown>;
    const rawMessage = responseRecord['message'];
    const rawError = responseRecord['error'];

    let message: string | string[] = exception.message;
    if (typeof rawMessage === 'string') {
      message = rawMessage;
    } else if (
      Array.isArray(rawMessage) &&
      rawMessage.every((item): item is string => typeof item === 'string')
    ) {
      message = rawMessage;
    }

    const error = typeof rawError === 'string' ? rawError : fallbackError;
    return { message, error };
  }

  return { message: exception.message, error: fallbackError };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const requestId =
      request.requestId ??
      request.header(REQUEST_ID_HEADER)?.trim() ??
      randomUUID();

    if (!response.headersSent) {
      response.setHeader(REQUEST_ID_HEADER, requestId);
    }

    const path = request.originalUrl || request.url;
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const { message, error } = extractHttpExceptionDetails(
        exception,
        statusCode,
      );

      if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
        this.logger.error(
          `[${requestId}] ${request.method} ${path} -> ${statusCode}`,
          exception.stack,
        );
      } else {
        this.logger.warn(
          `[${requestId}] ${request.method} ${path} -> ${statusCode} (${error})`,
        );
      }

      const safeMessage =
        statusCode >= HttpStatus.INTERNAL_SERVER_ERROR
          ? 'Internal server error'
          : message;

      const body: ApiErrorResponse = {
        statusCode,
        message: safeMessage,
        error,
        path,
        timestamp,
        requestId,
      };

      response.status(statusCode).json(body);
      return;
    }

    const errorTrace =
      exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(
      `[${requestId}] Unhandled exception on ${request.method} ${path}`,
      errorTrace,
    );

    const body: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      error: 'Internal Server Error',
      path,
      timestamp,
      requestId,
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }
}
