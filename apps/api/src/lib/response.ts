import type { Response } from "express";
import type {
  ApiErrorCode,
  ApiErrorDetail,
  ApiErrorResponse,
  ApiSuccessResponse,
  PaginationMeta,
} from "@provisions/shared";

export function sendSuccess<TData>(
  res: Response,
  data: TData,
  statusCode = 200,
  meta?: PaginationMeta
): Response<ApiSuccessResponse<TData>> {
  const payload: ApiSuccessResponse<TData> =
    meta !== undefined
      ? { success: true, data, meta }
      : { success: true, data };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  code: ApiErrorCode,
  message: string,
  details?: ApiErrorDetail[]
): Response<ApiErrorResponse> {
  const payload: ApiErrorResponse = {
    success: false,
    error:
      details !== undefined
        ? { code, message, details }
        : { code, message },
  };
  return res.status(statusCode).json(payload);
}