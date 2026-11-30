// Named errors. The API maps `status` to the HTTP status and answers { error: code, message }.
export class LabError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'LabError';
    this.code = code;
    this.status = status;
  }
}
export const invalidRequest = (message) => new LabError('invalid_request', message);
export const unknownTarget = () => new LabError('unknown_target', 'no such target', 404);
