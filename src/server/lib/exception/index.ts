export abstract class AppError extends Error {
    abstract readonly status: number;
}

export class NotFoundException extends AppError {
    readonly status = 404;

    constructor(resource: string) {
        super(`${resource} not found`);
    }
}

export class UnauthorizedException extends AppError {
    readonly status = 401;

    constructor(message = "Unauthorized") {
        super(message);
    }
}

export class ConflictException extends AppError {
    readonly status = 409;

    constructor(resource: string) {
        super(`${resource} already exists`);
    }
}
