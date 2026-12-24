const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SLOT_TYPES = ['standard', 'ev', 'disabled', 'compact'];
const SLOT_STATUSES = ['available', 'occupied', 'reserved', 'maintenance'];

const ParkingSlot = sequelize.define(
  'ParkingSlot',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    locationId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'location_id',
    },
    slotNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'slot_number',
      validate: {
        notEmpty: true,
        len: [1, 20],
      },
      set(value) {
        if (typeof value === 'string') {
          this.setDataValue('slotNumber', value.trim().toUpperCase());
        }
      },
    },
    floor: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'Ground',
    },
    slotType: {
      type: DataTypes.ENUM(...SLOT_TYPES),
      allowNull: false,
      defaultValue: 'standard',
      field: 'slot_type',
    },
    status: {
      type: DataTypes.ENUM(...SLOT_STATUSES),
      allowNull: false,
      defaultValue: 'available',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
  },
  {
    tableName: 'parking_slots',
    underscored: true,
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['location_id', 'slot_number'],
        name: 'parking_slots_location_slot_unique',
      },
    ],
  }
);

module.exports = { ParkingSlot, SLOT_TYPES, SLOT_STATUSES };
