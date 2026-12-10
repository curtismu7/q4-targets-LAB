// Named errors. The API maps `status` to the HTTP status and answers { error: code, message }.
export class LabError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'LabError';
    this.code = code;
    this.status = status;
  }
}
const ERROR_TEXT_MAX = 500;
// Request errors can reflect field names: keep unexpected or prototype keys inert and every response bounded.
export const invalidRequest = (message) => {
  const safe = String(message).slice(0, ERROR_TEXT_MAX).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '?');
  return new LabError('invalid_request', `${safe}${String(message).length > ERROR_TEXT_MAX ? '…' : ''}`);
};
export const unknownTarget = () => new LabError('unknown_target', 'no such target', 404);
