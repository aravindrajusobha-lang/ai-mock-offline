export function success(res, data, message, status = 200, pagination) {
  const response = { success: true, message, data };
  if (pagination) response.pagination = pagination;
  return res.status(status).json(response);
}

export function failure(res, status, message, errors = []) {
  return res.status(status).json({ success: false, message, errors });
}

export function parsePagination(query, res, defaultLimit = 20, maxLimit = 100) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? defaultLimit : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    failure(res, 400, 'Invalid pagination values.', [{ field: 'pagination', message: `page must be positive and limit must be between 1 and ${maxLimit}.` }]);
    return null;
  }
  return { page, limit, offset: (page - 1) * limit };
}

export function paginationResult(page, limit, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export function serializeRow(row) {
  if (!row) return null;
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === 'deleted_at' || key === 'tags_json') continue;
    const camelKey = key.replace(/_([a-z])/g, (_match, letter) => letter.toUpperCase());
    if (key === 'is_published') {
      result.isPublished = Boolean(value);
    } else {
      result[camelKey] = value;
    }
  }
  if (row.tags_json !== undefined) {
    try {
      result.tags = JSON.parse(row.tags_json);
    } catch (error) {
      throw new Error('Stored question tags are invalid JSON.', { cause: error });
    }
  }
  return result;
}

export function validationFailure(res, error) {
  return failure(res, 400, 'Request validation failed.', error.issues.map(issue => ({
    field: issue.path.join('.'),
    message: issue.message,
  })));
}

export function parseBody(schema, req, res) {
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    validationFailure(res, parsed.error);
    return null;
  }
  return parsed.data;
}
