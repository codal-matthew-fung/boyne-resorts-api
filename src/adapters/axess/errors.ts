/** Axess answered with a non-success status (other than a 404 the caller handles itself). */
export class AxessApiError extends Error {
  readonly status: number;
  /** Short, truncated detail from Axess's response body, for logs. Null when none was sent. */
  readonly detail: string | null;

  constructor(status: number, detail: string | null = null) {
    super(`Axess API request failed with status ${status}${detail ? `: ${detail}` : ''}`);
    this.name = 'AxessApiError';
    this.status = status;
    this.detail = detail;
  }
}

/** The token endpoint refused the credentials or failed. */
export class AxessAuthError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Axess token request failed with status ${status}`);
    this.name = 'AxessAuthError';
    this.status = status;
  }
}

/** Axess answered with a body that does not match the shape we validate. */
export class AxessResponseError extends Error {
  constructor(what: string) {
    super(`Axess returned an unexpected ${what} shape`);
    this.name = 'AxessResponseError';
  }
}
