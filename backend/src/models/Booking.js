const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const BOOKING_STATUSES = [
  'pending_payment',
  'confirmed',
  'checked_in',
  'completed',
  'cancelled',
];

const Booking = sequelize.define(
  'Booking',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    bookingCode: {
      type: DataTypes.STRING(32),
      allowNull: false,
      unique: true,
      field: 'booking_code',
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'user_id',
    },
    locationId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'location_id',
    },
    slotId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'slot_id',
    },
    vehicleNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'vehicle_number',
      set(value) {
        if (typeof value === 'string') {
          this.setDataValue('vehicleNumber', value.trim().toUpperCase());
        }
      },
    },
    startTime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'start_time',
    },
    endTime: {
      type: DataTypes.DATE,
      allowNull: false,
      field: 'end_time',
    },
    durationHours: {
      type: DataTypes.FLOAT,
      allowNull: false,
      field: 'duration_hours',
    },
    totalAmount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      field: 'total_amount',
    },
    status: {
      type: DataTypes.ENUM(...BOOKING_STATUSES),
      allowNull: false,
      defaultValue: 'pending_payment',
    },
    qrToken: {
      type: DataTypes.STRING(128),
      allowNull: false,
      unique: true,
      field: 'qr_token',
    },
    checkedInAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'checked_in_at',
    },
    checkedOutAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'checked_out_at',
    },
  },
  {
    tableName: 'bookings',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['user_id'], name: 'bookings_user_id_idx' },
      { fields: ['slot_id', 'start_time', 'end_time'], name: 'bookings_slot_window_idx' },
    ],
  }
);

module.exports = { Booking, BOOKING_STATUSES };
