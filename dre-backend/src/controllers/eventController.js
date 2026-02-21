const Event = require('../models/Event');
const Signup = require('../models/Signup');
const { sendSuccess, sendError, paginate, paginationMeta, AppError } = require('../utils/helpers');

// GET /api/events — public, paginated
const getEvents = async (req, res, next) => {
  try {
    const { page, limit, status, search, city, from, to, sort } = req.query;
    const { pageNum, limitNum, skip } = paginate(page, limit);

    // Build filter
    const filter = {};

    // Public users only see published events
    const isAdmin = req.user && ['admin', 'organiser'].includes(req.user.role);
    if (!isAdmin) {
      filter.status = 'published';
    } else if (status) {
      filter.status = status;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    if (city) {
      filter['venue.city'] = { $regex: city, $options: 'i' };
    }

    if (from || to) {
      filter.startDate = {};
      if (from) filter.startDate.$gte = new Date(from);
      if (to) filter.startDate.$lte = new Date(to);
    }

    // Sorting
    let sortObj = { startDate: 1 }; // default: soonest first
    if (sort === 'newest') sortObj = { createdAt: -1 };
    if (sort === 'name') sortObj = { name: 1 };

    const [events, total] = await Promise.all([
      Event.find(filter)
        .populate('createdBy', 'firstName lastName email')
        .populate('attendeeCount')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum)
        .lean({ virtuals: true }),
      Event.countDocuments(filter),
    ]);

    return sendSuccess(res, events, 200, paginationMeta(total, pageNum, limitNum));
  } catch (err) {
    next(err);
  }
};

// GET /api/events/:id — public
const getEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email')
      .populate('attendeeCount')
      .lean({ virtuals: true });

    if (!event) {
      return sendError(res, 'Event not found', 404, 'ERR_NOT_FOUND');
    }

    // Non-admin cannot see draft/cancelled events
    const isAdmin = req.user && ['admin', 'organiser'].includes(req.user.role);
    if (!isAdmin && event.status !== 'published') {
      return sendError(res, 'Event not found', 404, 'ERR_NOT_FOUND');
    }

    return sendSuccess(res, event);
  } catch (err) {
    next(err);
  }
};

// POST /api/events — admin/organiser only
const createEvent = async (req, res, next) => {
  try {
    const eventData = {
      ...req.body,
      createdBy: req.user._id,
    };

    const event = await Event.create(eventData);
    await event.populate('createdBy', 'firstName lastName email');

    return sendSuccess(res, event, 201);
  } catch (err) {
    next(err);
  }
};

// PUT /api/events/:id — admin/organiser only
const updateEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return sendError(res, 'Event not found', 404, 'ERR_NOT_FOUND');
    }

    // Only admin can change status to 'cancelled'
    if (req.body.status === 'cancelled' && req.user.role !== 'admin') {
      return sendError(res, 'Only admins can cancel events', 403, 'ERR_FORBIDDEN');
    }

    const updatedEvent = await Event.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    )
      .populate('createdBy', 'firstName lastName email')
      .populate('attendeeCount')
      .lean({ virtuals: true });

    return sendSuccess(res, updatedEvent);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/events/:id — admin only
const deleteEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return sendError(res, 'Event not found', 404, 'ERR_NOT_FOUND');
    }

    // Delete all signups for this event too
    await Signup.deleteMany({ event: req.params.id });
    await Event.findByIdAndDelete(req.params.id);

    return sendSuccess(res, { message: 'Event and all related signups deleted' });
  } catch (err) {
    next(err);
  }
};

// GET /api/events/:id/attendees — admin/organiser only, paginated
const getEventAttendees = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return sendError(res, 'Event not found', 404, 'ERR_NOT_FOUND');
    }

    const { page, limit, status } = req.query;
    const { pageNum, limitNum, skip } = paginate(page, limit);

    const filter = { event: req.params.id };
    if (status) filter.status = status;

    const [attendees, total] = await Promise.all([
      Signup.find(filter)
        .populate('user', 'firstName lastName email phone role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Signup.countDocuments(filter),
    ]);

    return sendSuccess(
      res,
      { event: { id: event._id, name: event.name }, attendees },
      200,
      paginationMeta(total, pageNum, limitNum)
    );
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getEvents,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  getEventAttendees,
};
