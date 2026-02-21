const User = require('../models/User');
const Signup = require('../models/Signup');
const Event = require('../models/Event');
const { sendSuccess, sendError, paginate, paginationMeta } = require('../utils/helpers');

// GET /api/admin/users
const getUsers = async (req, res, next) => {
  try {
    const { page, limit, role, search } = req.query;
    const { pageNum, limitNum, skip } = paginate(page, limit);

    const filter = {};
    if (role) filter.role = role;
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, users, 200, paginationMeta(total, pageNum, limitNum));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/users/:id/role — promote/demote user
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const validRoles = ['attendee', 'organiser', 'admin'];

    if (!validRoles.includes(role)) {
      return sendError(res, `Role must be one of: ${validRoles.join(', ')}`, 400, 'ERR_INVALID_ROLE');
    }

    // Prevent self-demotion
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, 'You cannot change your own role', 400, 'ERR_SELF_ROLE_CHANGE');
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    );

    if (!user) return sendError(res, 'User not found', 404, 'ERR_NOT_FOUND');

    return sendSuccess(res, user);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/users/:id/deactivate
const toggleUserActive = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return sendError(res, 'You cannot deactivate yourself', 400, 'ERR_SELF_DEACTIVATE');
    }

    const user = await User.findById(req.params.id);
    if (!user) return sendError(res, 'User not found', 404, 'ERR_NOT_FOUND');

    user.isActive = !user.isActive;
    await user.save();

    return sendSuccess(res, {
      user,
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/stats — dashboard stats
const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalEvents,
      publishedEvents,
      totalUsers,
      totalSignups,
      confirmedSignups,
      waitlistedSignups,
    ] = await Promise.all([
      Event.countDocuments(),
      Event.countDocuments({ status: 'published' }),
      User.countDocuments(),
      Signup.countDocuments(),
      Signup.countDocuments({ status: 'confirmed' }),
      Signup.countDocuments({ status: 'waitlisted' }),
    ]);

    // Upcoming events
    const upcomingEvents = await Event.find({
      status: 'published',
      startDate: { $gte: new Date() },
    })
      .sort({ startDate: 1 })
      .limit(5)
      .select('name startDate venue capacity');

    // Recent signups
    const recentSignups = await Signup.find()
      .populate('event', 'name')
      .populate('user', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(10);

    return sendSuccess(res, {
      stats: {
        events: { total: totalEvents, published: publishedEvents },
        users: { total: totalUsers },
        signups: {
          total: totalSignups,
          confirmed: confirmedSignups,
          waitlisted: waitlistedSignups,
        },
      },
      upcomingEvents,
      recentSignups,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getUsers, updateUserRole, toggleUserActive, getDashboardStats };
