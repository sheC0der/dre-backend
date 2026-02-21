const express = require('express');
const { body, param } = require('express-validator');
const {
  getEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  getEventAttendees,
} = require('../controllers/eventController');
const { signupForEvent, cancelSignup } = require('../controllers/signupController');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

// Validation
const eventValidation = [
  body('name').trim().notEmpty().withMessage('Event name is required').isLength({ max: 150 }),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('venue.name').notEmpty().withMessage('Venue name is required'),
  body('venue.address').notEmpty().withMessage('Venue address is required'),
  body('venue.city').notEmpty().withMessage('Venue city is required'),
  body('venue.country').notEmpty().withMessage('Venue country is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate')
    .isISO8601()
    .withMessage('Valid end date is required')
    .custom((endDate, { req }) => {
      if (new Date(endDate) <= new Date(req.body.startDate)) {
        throw new Error('End date must be after start date');
      }
      return true;
    }),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be a positive integer'),
  body('program').optional().isArray(),
  body('organisers').optional().isArray(),
];

// Public routes (optional auth — admins see more)
router.get('/', optionalAuth, getEvents);
router.get('/:id', optionalAuth, getEvent);

// Authenticated user routes
router.post('/:id/signup', authenticate, signupForEvent);
router.delete('/:id/signup', authenticate, cancelSignup);

// Admin / Organiser only routes
router.post('/', authenticate, authorize('admin', 'organiser'), eventValidation, validate, createEvent);
router.put('/:id', authenticate, authorize('admin', 'organiser'), updateEvent);
router.delete('/:id', authenticate, authorize('admin'), deleteEvent);
router.get('/:id/attendees', authenticate, authorize('admin', 'organiser'), getEventAttendees);

module.exports = router;
