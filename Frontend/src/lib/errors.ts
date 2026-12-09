import { ApiError } from '@/api/client';

/**
 * Wording for a failed query or mutation. Kept in one place so the full-screen
 * state, section cards, and form banners never disagree about what happened.
 */
export interface ErrorDescription {
  title: string;
  message: string;
  notFound: boolean;
}

export function describeError(error: unknown): ErrorDescription {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return {
        title: 'Not found',
        message: error.message || 'This item is no longer in your ledger.',
        notFound: true,
      };
    }

    if (error.isNetwork) {
      return { title: 'Cannot reach the server', message: error.message, notFound: false };
    }

    return { title: 'Something went wrong', message: error.message, notFound: false };
  }

  if (error instanceof Error) {
    return { title: 'Something went wrong', message: error.message, notFound: false };
  }

  return { title: 'Something went wrong', message: 'Unexpected error.', notFound: false };
}

/** The message for a mutation banner, or null when field errors already explain it. */
export function mutationErrorMessage(error: unknown): string | null {
  if (error === null || error === undefined) return null;

  if (error instanceof ApiError) {
    if (Object.keys(error.fields).length > 0) return null;
    return error.message;
  }

  if (error instanceof Error) return error.message;
  return 'Please try again.';
}

/** A synthetic 404 for an invalid or missing route id. */
export function notFoundError(message: string): ApiError {
  return new ApiError(404, 'not_found', message);
}
