require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Event = require('../models/Event');
const Signup = require('../models/Signup');

const connectDB = async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dre_events');
  console.log('Connected to MongoDB');
};

const seed = async () => {
  await connectDB();

  // Clear existing data
  await Promise.all([User.deleteMany(), Event.deleteMany(), Signup.deleteMany()]);
  console.log('Cleared existing data');

  // Create admin user
  const admin = await User.create({
    firstName: 'Admin',
    lastName: 'User',
    email: 'admin@dre.com',
    password: 'Admin1234',
    role: 'admin',
    phone: '+1234567890',
  });

  // Create organiser
  const organiser = await User.create({
    firstName: 'Jane',
    lastName: 'Organiser',
    email: 'organiser@dre.com',
    password: 'Organiser1234',
    role: 'organiser',
    phone: '+1987654321',
  });

  // Create regular attendees one by one so password hashing hook runs
  const alice = await User.create({ firstName: 'Alice', lastName: 'Smith', email: 'alice@example.com', password: 'Alice1234', role: 'attendee' });
  const bob = await User.create({ firstName: 'Bob', lastName: 'Jones', email: 'bob@example.com', password: 'Bob12345', role: 'attendee' });
  const carol = await User.create({ firstName: 'Carol', lastName: 'White', email: 'carol@example.com', password: 'Carol1234', role: 'attendee' });
  const attendees = [alice, bob, carol];

  // Create sample events
  const events = await Event.insertMany([
    {
      name: 'Tech Summit 2025',
      description:
        'A premier technology summit bringing together innovators, developers, and business leaders to explore the future of technology.',
      venue: {
        name: 'Grand Conference Center',
        address: '123 Innovation Blvd',
        city: 'San Francisco',
        country: 'USA',
        mapLink: 'https://maps.google.com',
      },
      startDate: new Date('2026-06-15T09:00:00Z'),
      endDate: new Date('2026-06-16T18:00:00Z'),
      capacity: 500,
      status: 'published',
      program: [
        { time: '09:00', title: 'Registration & Networking', speaker: '' },
        { time: '10:00', title: 'Opening Keynote: The Future of AI', speaker: 'Dr. Sarah Chen' },
        { time: '11:30', title: 'Panel: Web3 and Beyond', speaker: 'Multiple Speakers' },
        { time: '13:00', title: 'Lunch Break', speaker: '' },
        { time: '14:00', title: 'Workshop: Building Scalable APIs', speaker: 'John Mwangi' },
        { time: '16:00', title: 'Closing Ceremony', speaker: 'Admin User' },
      ],
      organisers: [
        { name: 'Jane Organiser', email: 'organiser@dre.com', phone: '+1987654321', role: 'Lead Organiser' },
        { name: 'Mike Brown', email: 'mike@dre.com', phone: '+1122334455', role: 'Co-Organiser' },
      ],
      tags: ['technology', 'AI', 'networking'],
      createdBy: admin._id,
    },
    {
      name: 'Community Health Fair',
      description:
        'Free health screenings, wellness workshops, and expert talks designed to promote healthy living in our community.',
      venue: {
        name: 'City Community Center',
        address: '456 Community Ave',
        city: 'New York',
        country: 'USA',
      },
      startDate: new Date('2026-07-20T08:00:00Z'),
      endDate: new Date('2026-07-20T17:00:00Z'),
      capacity: 200,
      status: 'published',
      program: [
        { time: '08:00', title: 'Doors Open', speaker: '' },
        { time: '09:00', title: 'Free Blood Pressure Screenings', speaker: 'Medical Team' },
        { time: '10:00', title: 'Talk: Nutrition for Busy Professionals', speaker: 'Dr. Adams' },
        { time: '12:00', title: 'Healthy Lunch Demonstration', speaker: 'Chef Maria' },
        { time: '14:00', title: 'Mental Health Workshop', speaker: 'Dr. Lee' },
      ],
      organisers: [
        { name: 'Jane Organiser', email: 'organiser@dre.com', role: 'Lead Organiser' },
      ],
      tags: ['health', 'community', 'wellness'],
      createdBy: organiser._id,
    },
    {
      name: 'Annual Gala Dinner',
      description: 'An elegant evening celebrating our achievements, honouring outstanding contributors, and raising funds for our charitable programs.',
      venue: {
        name: 'The Grand Ballroom',
        address: '789 Luxury Lane',
        city: 'Chicago',
        country: 'USA',
      },
      startDate: new Date('2026-09-05T19:00:00Z'),
      endDate: new Date('2026-09-05T23:59:00Z'),
      capacity: 150,
      status: 'draft',
      program: [
        { time: '19:00', title: 'Cocktail Reception', speaker: '' },
        { time: '20:00', title: 'Dinner Service', speaker: '' },
        { time: '21:00', title: 'Award Ceremony', speaker: 'Admin User' },
        { time: '22:00', title: 'Live Music & Dancing', speaker: 'Jazz Band' },
      ],
      organisers: [
        { name: 'Admin User', email: 'admin@dre.com', role: 'Lead Organiser' },
      ],
      tags: ['gala', 'networking', 'awards'],
      createdBy: admin._id,
    },
  ]);

  // Create sample signups
  await Signup.insertMany([
    {
      event: events[0]._id,
      user: attendees[0]._id,
      fullName: 'Alice Smith',
      email: 'alice@example.com',
      status: 'confirmed',
    },
    {
      event: events[0]._id,
      user: attendees[1]._id,
      fullName: 'Bob Jones',
      email: 'bob@example.com',
      status: 'confirmed',
    },
    {
      event: events[1]._id,
      user: attendees[0]._id,
      fullName: 'Alice Smith',
      email: 'alice@example.com',
      status: 'confirmed',
    },
    {
      event: events[1]._id,
      user: attendees[2]._id,
      fullName: 'Carol White',
      email: 'carol@example.com',
      status: 'waitlisted',
    },
  ]);

  console.log('\n✅ Seed complete!\n');
  console.log('👤 Admin:     admin@dre.com     / Admin1234');
  console.log('👤 Organiser: organiser@dre.com / Organiser1234');
  console.log('👤 Attendee:  alice@example.com / Alice1234\n');
  console.log(`📅 Created ${events.length} events`);
  console.log(`👥 Created ${attendees.length + 2} users`);

  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
