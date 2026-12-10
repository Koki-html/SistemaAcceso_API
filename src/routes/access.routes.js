const express = require('express');
const router = express.Router();
const accessController = require('../controllers/access.controller');   

// POST /api/access/ROUTE
router.post('/verifyState', accessController.verify);
router.post('/log', accessController.log);

module.exports = router;