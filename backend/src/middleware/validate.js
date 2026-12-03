// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// The "validation checkpoint": checks the request body (and optionally query and URL
// parameters) against a Zod schema BEFORE any real code runs.
//
//   router.post('/register', validate({ body: registerSchema }), controller)
//
// On success the cleaned data is placed in `req.valid.body` (and `.query`, `.params`),
// and controllers use ONLY that. They never read the raw `req.body`. On failure the
// caller gets a 400 VALIDATION_ERROR listing each problem field.
//
// Schemas are "strict": any field the endpoint does not expect is rejected. That is
// what stops someone sending `"role":"admin"` to a sign-up form.

// Load the error type used to refuse a request.
const ApiError = require('../utils/ApiError');

/** Turn Zod's issues into [{ field, message }], one entry per problem. */
function toDetails(error) {
  // Start with an empty list of problems.
  const details = [];
  // Go through every problem Zod found.
  for (const issue of error.issues) {
    // The caller sent a field we do not accept.
    if (issue.code === 'unrecognized_keys') {
      // Report each unwanted field by name.
      for (const key of issue.keys) {
        // Say that this field is not accepted.
        details.push({ field: key, message: 'This field is not accepted.' });
      }
    } else {
      // Any other problem: name the field and say what is wrong.
      details.push({ field: issue.path.join('.') || 'body', message: issue.message });
    }
  }
  // Hand back the list of problems.
  return details;
}

// Builds a check from the schemas for body, query and params.
function validate({ body, query, params }) {
  // The check that runs on each request.
  return function validateRequest(req, res, next) {
    // Where the cleaned data will be collected.
    const valid = {};
    // Where the problems will be collected.
    const problems = [];

    // The three parts of the request to check, with their schemas.
    const sources = [
      // The body (an empty object if none was sent).
      ['body', body, req.body === undefined ? {} : req.body],
      // The query string, like ?page=2.
      ['query', query, req.query],
      // The URL parameters, like the :id in /items/:id.
      ['params', params, req.params],
    ];

    // Check each part in turn.
    for (const [name, schema, value] of sources) {
      // Skip a part this route does not check.
      if (!schema) continue;
      // Run the schema over the value without throwing an error.
      const result = schema.safeParse(value);
      // It passed: keep the cleaned data.
      if (result.success) {
        // Store the cleaned data under its name.
        valid[name] = result.data;
      } else {
        // It failed: add each problem to the list.
        problems.push(...toDetails(result.error));
      }
    }

    // Any problem at all stops the request here.
    if (problems.length > 0) {
      // Reply 400 listing every problem field.
      return next(ApiError.validation(problems));
    }
    // Give the cleaned data to the controller.
    req.valid = valid;
    // Everything is valid: let the request carry on.
    return next();
  };
}

// Make this builder available to other files.
module.exports = validate;
