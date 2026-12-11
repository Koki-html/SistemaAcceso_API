const express = require('express');
const usersController = require('../controllers/users.controller');
const { authenticate, requirePermission } = require('../middleware/auth.middleware');

const router = express.Router();

router.get(
    '/',
    authenticate,
    requirePermission('users:read'),
    usersController.listUsers
);
router.post(
    '/createUser',
    authenticate,
    requirePermission('users:write'),
    usersController.createUser
);
router.patch(
    '/:user_id/update',
    authenticate,
    requirePermission('users:write'),
    usersController.updateUser
);
router.delete(
    '/:user_id/delete',
    authenticate,
    requirePermission('users:write'),
    usersController.deleteUser
);

module.exports = router;
