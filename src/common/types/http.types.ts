import type { Request } from 'express';
import type { AuthenticatedUser } from './auth.types.js';

export const REQUEST_ID_HEADER = 'x-request-id';

export interface RequestWithId extends Request {
  requestId?: string;
}

export interface RequestWithUser extends RequestWithId {
  user?: AuthenticatedUser;
}

export interface ApiSuccessResponse<T> {
  success: true;
  statusCode: number;
  data: T;
  timestamp: string;
  requestId: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error: string;
  path: string;
  timestamp: string;
  requestId: string;
}
