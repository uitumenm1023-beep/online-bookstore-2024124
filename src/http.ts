export type ErrorCode = 'INVALID_INPUT' | 'WRITES_DISABLED' | 'CUSTOMER_NOT_FOUND' |
  'BOOK_NOT_FOUND' | 'INSUFFICIENT_STOCK' | 'IDEMPOTENCY_CONFLICT' | 'RATE_LIMITED' |
  'DEPENDENCY_UNAVAILABLE' | 'INTERNAL_ERROR' | 'NOT_IMPLEMENTED' | 'NOT_FOUND' | 'METHOD_NOT_ALLOWED' |
  'COURSE_NOT_FOUND' | 'DUPLICATE_LINK';
export function apiError(status: number, code: ErrorCode, message: string): Response {
  return Response.json({error: {code, message}}, {status, headers: {'Cache-Control': 'no-store'}});
}
export const writesAllowed = (value: unknown) => value === 'true';
export const todo = (lab: number) => apiError(501, 'NOT_IMPLEMENTED', `Student implementation in Lab ${lab}.`);
