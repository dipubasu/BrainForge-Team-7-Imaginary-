/** Validate req.body (or query/params) with a zod schema. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) return next(result.error);
  req.validated = result.data;
  if (source === 'body') req.body = result.data;
  next();
};
