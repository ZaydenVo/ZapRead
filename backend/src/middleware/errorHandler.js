export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Route not found' });
}

function isConstraintError(err, specificCode, messagePattern) {
  return (
    err?.code === specificCode ||
    err?.extendedCode === specificCode ||
    (err?.code === 'SQLITE_CONSTRAINT' && messagePattern.test(err?.message || ''))
  );
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (isConstraintError(err, 'SQLITE_CONSTRAINT_UNIQUE', /UNIQUE constraint failed/i)) {
    return res.status(409).json({ error: 'Resource already exists' });
  }

  if (
    isConstraintError(err, 'SQLITE_CONSTRAINT_CHECK', /CHECK constraint failed/i) ||
    isConstraintError(err, 'SQLITE_CONSTRAINT_FOREIGNKEY', /FOREIGN KEY constraint failed/i)
  ) {
    return res.status(400).json({ error: 'Invalid data constraint' });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}
