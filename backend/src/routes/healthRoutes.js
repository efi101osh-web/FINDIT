// Turn on JavaScript's strict mode, which catches common mistakes.
'use strict';

// Routes only connect a URL to its controller. No logic lives here.

// Load Express's router, which groups URLs together.
const { Router } = require('express');
// Load the health-check handler.
const { getHealth } = require('../controllers/healthController');

// Create the router for the health URL.
const router = Router();

// GET /health: report server and database status.
router.get('/', getHealth);

// Make the router available to other files.
module.exports = router;
