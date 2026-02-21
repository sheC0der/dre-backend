const Signup = require('../models/Signup');
const Event = require('../models/Event');
const { sendSuccess, sendError, paginate, paginationMeta } = require('../utils/helpers');

// POST /api/events/:id/signup — authenticated users
const signupForEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id).populate('attendeeCount');
    if (!event || event.status !== 'published') {
      return sendError(res, 'Event not found or not available for signup', 404, 'ERR_NOT_FOUND');
    }

    // Check if event is in the past
    if (new Date(event.endDate) < new Date()) {
      return sendError(res, 'Cannot sign up for a past event', 400, 'ERR_EVENT_PAST');
    }

    // Check duplicate
    const existing = await Signup.findOne({ event: req.params.id, user: req.user._id });
    if (existing) {
      return sendError(res, 'You have already signed up for this event', 409, 'ERR_ALREADY_SIGNED_UP');
    }

    // Check capacity — waitlist if full
    const confirmedCount = await Signup.countDocuments({
      event: req.params.id,
      status: 'confirmed',
    });
    const status = confirmedCount >= event.capacity ? 'waitlisted' : 'confirmed';

    const signup = await Signup.create({
      event: req.params.id,
      user: req.user._id,
      fullName: req.user.fullName || `${req.user.firstName} ${req.user.lastName}`,
      email: req.user.email,
      phone: req.body.phone || req.user.phone,
      notes: req.body.notes,
      status,
    });

    await signup.populate('event', 'name startDate venue');

    const message =
      status === 'waitlisted'
        ? 'Event is at capacity. You have been added to the waitlist.'
        : 'Successfully signed up for the event!';

    return sendSuccess(res, { signup, message }, 201);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/events/:id/signup — cancel own signup
const cancelSignup = async (req, res, next) => {
  try {
    const signup = await Signup.findOne({ event: req.params.id, user: req.user._id });
    if (!signup) {
      return sendError(res, 'You are not signed up for this event', 404, 'ERR_NOT_FOUND');
    }

    await Signup.findByIdAndDelete(signup._id);

    // Promote first waitlisted person if the cancelled spot was confirmed
    if (signup.status === 'confirmed') {
      const waitlisted = await Signup.findOne({
        event: req.params.id,
        status: 'waitlisted',
      }).sort({ createdAt: 1 });

      if (waitlisted) {
        waitlisted.status = 'confirmed';
        await waitlisted.save();
      }
    }

    return sendSuccess(res, { message: 'Signup cancelled successfully' });
  } catch (err) {
    next(err);
  }
};

// GET /api/signups/my — get current user's signups
const getMySignups = async (req, res, next) => {
  try {
    const { page, limit } = req.query;
    const { pageNum, limitNum, skip } = paginate(page, limit);

    const [signups, total] = await Promise.all([
      Signup.find({ user: req.user._id })
        .populate('event', 'name startDate endDate venue status coverImage')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Signup.countDocuments({ user: req.user._id }),
    ]);

    return sendSuccess(res, signups, 200, paginationMeta(total, pageNum, limitNum));
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/signups — all signups across all events (admin only)
const getAllSignups = async (req, res, next) => {
  try {
    const { page, limit, status, eventId } = req.query;
    const { pageNum, limitNum, skip } = paginate(page, limit);

    const filter = {};
    if (status) filter.status = status;
    if (eventId) filter.event = eventId;

    const [signups, total] = await Promise.all([
      Signup.find(filter)
        .populate('event', 'name startDate venue')
        .populate('user', 'firstName lastName email phone role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Signup.countDocuments(filter),
    ]);

    return sendSuccess(res, signups, 200, paginationMeta(total, pageNum, limitNum));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/signups/:id — update signup status (admin)
const updateSignupStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const validStatuses = ['confirmed', 'waitlisted', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return sendError(res, `Status must be one of: ${validStatuses.join(', ')}`, 400, 'ERR_INVALID_STATUS');
    }

    const signup = await Signup.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    )
      .populate('event', 'name startDate')
      .populate('user', 'firstName lastName email');

    if (!signup) {
      return sendError(res, 'Signup not found', 404, 'ERR_NOT_FOUND');
    }

    return sendSuccess(res, signup);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  signupForEvent,
  cancelSignup,
  getMySignups,
  getAllSignups,
  updateSignupStatus,
};
