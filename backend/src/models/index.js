// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Collects every model, and `initModels()` waits until the database has built each
// collection's indexes. That matters for the "unique email" rule: it only protects us once
// its index exists, so we wait for it before accepting any requests.

// Load the User model.
const User = require('./User');
// Load the Item model.
const Item = require('./Item');
// Load the Claim model.
const Claim = require('./Claim');

// Group the models together.
const models = { User, Item, Claim };

// Waits until the database has built every index.
async function initModels() {
  // Ask each model to build its indexes, and wait for all of them.
  await Promise.all(Object.values(models).map((model) => model.init()));
}

// Share the models and the wait function with other files.
module.exports = { ...models, initModels };
