export class ElephantError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.name = "ElephantError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export class VersionConflictError extends ElephantError {
  public readonly expectedVersion: string;
  public readonly actualVersion: string;

  constructor(path: string, expectedVersion: string, actualVersion: string) {
    super(
      "version_conflict",
      `Version conflict on ${path}: expected ${expectedVersion}, actual ${actualVersion}`,
      409
    );
    this.name = "VersionConflictError";
    this.expectedVersion = expectedVersion;
    this.actualVersion = actualVersion;
  }
}

export class PolicyError extends ElephantError {
  constructor(code: string, message: string, statusCode = 403) {
    super(code, message, statusCode);
    this.name = "PolicyError";
  }
}

export class NotFoundError extends ElephantError {
  constructor(message: string) {
    super("not_found", message, 404);
    this.name = "NotFoundError";
  }
}
