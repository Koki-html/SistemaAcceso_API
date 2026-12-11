const express = require('express');
const usersController = require('../controllers/users.controller');

const router = express.Router();

// Estas rutas no tienen autenticación por ahora; no exponerlas públicamente.
router.post('/createUser', usersController.createUser);
router.patch('/:user_id/update', usersController.updateUser);
router.delete('/:user_id/delete', usersController.deleteUser);

module.exports = router;
