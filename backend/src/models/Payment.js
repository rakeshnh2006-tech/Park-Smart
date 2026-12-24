const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const PAYMENT_PROVIDERS = ['razorpay_test', 'sandbox_test'];
const PAYMENT_STATUSES = ['created', 'paid', 'failed', 'refunded'];

const Payment = sequelize.define(
  'Payment',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    bookingId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'booking_id',
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'user_id',
    },
    provider: {
      type: DataTypes.ENUM(...PAYMENT_PROVIDERS),
      allowNull: false,
      defaultValue: 'sandbox_test',
    },
    orderId: {
      type: DataTypes.STRING(100),
      allowNull: false,
      unique: true,
      field: 'order_id',
    },
    paymentId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      unique: true,
      field: 'payment_id',
    },
    signature: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'INR',
    },
    status: {
      type: DataTypes.ENUM(...PAYMENT_STATUSES),
      allowNull: false,
      defaultValue: 'created',
    },
    paidAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'paid_at',
    },
  },
  {
    tableName: 'payments',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['booking_id'], name: 'payments_booking_id_idx' },
    ],
  }
);

module.exports = { Payment, PAYMENT_PROVIDERS, PAYMENT_STATUSES };
