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
router.patch(
    '/:user_id/status',
    authenticate,
    requirePermission('users:status'),
    usersController.updateUserStatus
);
router.post(
    '/residents',
    authenticate,
    requirePermission('users:create'),
    usersController.createDepartmentResident
);
router.patch(
    '/residents/:user_id',
    authenticate,
    requirePermission('users:manage'),
    usersController.updateDepartmentResident
);
router.delete(
    '/residents/:user_id',
    authenticate,
    requirePermission('users:manage'),
    usersController.deleteDepartmentResident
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
