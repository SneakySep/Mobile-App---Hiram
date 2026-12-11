import { ApiError } from '@/api/client';
import { describeError, mutationErrorMessage, notFoundError } from '@/lib/errors';

describe('describeError', () => {
  it('maps a 404 to a not-found state', () => {
    expect(describeError(new ApiError(404, 'not_found', 'Debt is gone'))).toEqual({
      title: 'Not found',
      message: 'Debt is gone',
      notFound: true,
    });
    expect(describeError(new ApiError(404, 'not_found', ''))).toEqual({
      title: 'Not found',
      message: 'This item is no longer in your ledger.',
      notFound: true,
    });
  });

  it('maps a network failure separately', () => {
    const described = describeError(new ApiError(0, 'network_error', 'offline'));
    expect(described.title).toBe('Cannot reach the server');
    expect(described.notFound).toBe(false);
  });

  it('keeps the server message for other API errors', () => {
    const described = describeError(new ApiError(422, 'validation', 'Amount is invalid'));
    expect(described).toEqual({
      title: 'Something went wrong',
      message: 'Amount is invalid',
      notFound: false,
    });
  });

  it('handles plain errors and unknown values', () => {
    expect(describeError(new Error('boom'))).toEqual({
      title: 'Something went wrong',
      message: 'boom',
      notFound: false,
    });
    expect(describeError('nope')).toEqual({
      title: 'Something went wrong',
      message: 'Unexpected error.',
      notFound: false,
    });
  });
});

describe('mutationErrorMessage', () => {
  it('returns null when nothing failed', () => {
    expect(mutationErrorMessage(null)).toBeNull();
    expect(mutationErrorMessage(undefined)).toBeNull();
  });

  it('hides the banner when field errors already explain it', () => {
    const error = new ApiError(422, 'validation', 'The given data was invalid.', {
      amount: 'Amount is too small.',
    });
    expect(mutationErrorMessage(error)).toBeNull();
  });

  it('uses the API message when there are no field errors', () => {
    expect(mutationErrorMessage(new ApiError(500, 'server_error', 'Try later'))).toBe('Try later');
  });

  it('falls back for plain errors and other values', () => {
    expect(mutationErrorMessage(new Error('boom'))).toBe('boom');
    expect(mutationErrorMessage({ weird: true })).toBe('Please try again.');
  });
});

describe('notFoundError', () => {
  it('builds a synthetic 404', () => {
    const error = notFoundError('No such debt');
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toBe('No such debt');
  });
});
