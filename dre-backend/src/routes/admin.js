const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { getMySignups, getAllSignups, updateSignupStatus } = require('../controllers/signupController');
const { getUsers, updateUserRole, toggleUserActive, getDashboardStats } = require('../controllers/adminController');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// User's own signups
router.get('/signups/my', getMySignups);

// Admin-only routes
router.get('/signups', authorize('admin', 'organiser'), getAllSignups);
router.patch('/signups/:id', authorize('admin'), updateSignupStatus);

router.get('/users', authorize('admin'), getUsers);
router.patch('/users/:id/role', authorize('admin'), updateUserRole);
router.patch('/users/:id/toggle-active', authorize('admin'), toggleUserActive);

router.get('/stats', authorize('admin', 'organiser'), getDashboardStats);

module.exports = router;
