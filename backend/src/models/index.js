const { sequelize } = require('../config/database');
const { User, USER_ROLES } = require('./User');
const { ParkingLocation } = require('./ParkingLocation');
const { ParkingSlot, SLOT_TYPES, SLOT_STATUSES } = require('./ParkingSlot');
const { Booking, BOOKING_STATUSES } = require('./Booking');
const { Payment, PAYMENT_PROVIDERS, PAYMENT_STATUSES } = require('./Payment');

// ParkingLocation <-> ParkingSlot
ParkingLocation.hasMany(ParkingSlot, {
  foreignKey: 'locationId',
  as: 'slots',
  onDelete: 'CASCADE',
});
ParkingSlot.belongsTo(ParkingLocation, {
  foreignKey: 'locationId',
  as: 'location',
});

// User <-> Booking
User.hasMany(Booking, { foreignKey: 'userId', as: 'bookings', onDelete: 'CASCADE' });
Booking.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// ParkingLocation <-> Booking
ParkingLocation.hasMany(Booking, { foreignKey: 'locationId', as: 'bookings' });
Booking.belongsTo(ParkingLocation, { foreignKey: 'locationId', as: 'location' });

// ParkingSlot <-> Booking
ParkingSlot.hasMany(Booking, { foreignKey: 'slotId', as: 'bookings' });
Booking.belongsTo(ParkingSlot, { foreignKey: 'slotId', as: 'slot' });

// Booking <-> Payment
Booking.hasMany(Payment, { foreignKey: 'bookingId', as: 'payments', onDelete: 'CASCADE' });
Payment.belongsTo(Booking, { foreignKey: 'bookingId', as: 'booking' });

// User <-> Payment
User.hasMany(Payment, { foreignKey: 'userId', as: 'payments' });
Payment.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  User,
  USER_ROLES,
  ParkingLocation,
  ParkingSlot,
  SLOT_TYPES,
  SLOT_STATUSES,
  Booking,
  BOOKING_STATUSES,
  Payment,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
};
