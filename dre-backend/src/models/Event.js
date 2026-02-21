const mongoose = require('mongoose');

// Sub-schema for program agenda items
const programItemSchema = new mongoose.Schema(
  {
    time: { type: String, required: true },       // e.g. "09:00"
    title: { type: String, required: true },
    description: { type: String },
    speaker: { type: String },
  },
  { _id: true }
);

// Sub-schema for organisers
const organiserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    role: { type: String, default: 'Organiser' }, // e.g. Lead Organiser, Co-organiser
  },
  { _id: true }
);

// Sub-schema for venue
const venueSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    country: { type: String, required: true },
    mapLink: { type: String },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Event name is required'],
      trim: true,
      maxlength: [150, 'Event name cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    venue: {
      type: venueSchema,
      required: [true, 'Venue information is required'],
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    capacity: {
      type: Number,
      required: [true, 'Event capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled', 'completed'],
      default: 'draft',
    },
    program: {
      type: [programItemSchema],
      default: [],
    },
    organisers: {
      type: [organiserSchema],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
    },
    coverImage: {
      type: String, // URL
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: attendee count (populated from Signup model)
eventSchema.virtual('attendeeCount', {
  ref: 'Signup',
  localField: '_id',
  foreignField: 'event',
  count: true,
});

// Validate end date is after start date
eventSchema.pre('save', function (next) {
  if (this.endDate <= this.startDate) {
    return next(new Error('End date must be after start date'));
  }
  next();
});

// Index for searching and filtering
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Event', eventSchema);
