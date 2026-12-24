const { Op, fn, col, where: sqlWhere } = require('sequelize');
const {
  sequelize,
  ParkingLocation,
  ParkingSlot,
  SLOT_TYPES,
  SLOT_STATUSES,
} = require('../models');
const AppError = require('../utils/appError');

const buildSlotSummary = (slots = []) => {
  const summary = {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    maintenance: 0,
  };

  for (const slot of slots) {
    if (slot.isActive === false) continue;
    summary.total += 1;
    if (Object.prototype.hasOwnProperty.call(summary, slot.status)) {
      summary[slot.status] += 1;
    }
  }

  return summary;
};

const formatLocation = (location, includeSlots = false) => {
  const json = location.toJSON();
  const slots = Array.isArray(json.slots) ? json.slots : [];
  const formatted = {
    id: json.id,
    name: json.name,
    address: json.address,
    city: json.city,
    description: json.description,
    hourlyRate: Number(json.hourlyRate),
    operatingHours: json.operatingHours,
    latitude: json.latitude,
    longitude: json.longitude,
    isActive: json.isActive,
    slotSummary: buildSlotSummary(slots),
    createdAt: json.createdAt,
    updatedAt: json.updatedAt,
  };

  if (includeSlots) {
    formatted.slots = slots;
  }

  return formatted;
};

const parseId = (rawId, label = 'ID') => {
  const id = Number.parseInt(rawId, 10);
  if (Number.isNaN(id) || id <= 0) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

const listLocations = async (req, res) => {
  const { city, search } = req.query;
  const conditions = [{ isActive: true }];

  if (typeof city === 'string' && city.trim()) {
    const normalizedCity = city.trim().toLowerCase();
    conditions.push(sqlWhere(fn('LOWER', col('ParkingLocation.city')), normalizedCity));
  }

  if (typeof search === 'string' && search.trim()) {
    const pattern = `%${search.trim().toLowerCase()}%`;
    conditions.push({
      [Op.or]: [
        sqlWhere(fn('LOWER', col('ParkingLocation.name')), { [Op.like]: pattern }),
        sqlWhere(fn('LOWER', col('ParkingLocation.address')), { [Op.like]: pattern }),
        sqlWhere(fn('LOWER', col('ParkingLocation.city')), { [Op.like]: pattern }),
      ],
    });
  }

  const locations = await ParkingLocation.findAll({
    where: { [Op.and]: conditions },
    include: [
      {
        model: ParkingSlot,
        as: 'slots',
        attributes: ['id', 'status', 'isActive'],
        required: false,
      },
    ],
    order: [['name', 'ASC']],
  });

  return res.status(200).json({
    locations: locations.map((loc) => formatLocation(loc, false)),
  });
};

const getLocationById = async (req, res) => {
  const locationId = parseId(req.params.id, 'location ID');
  const { status, type, floor } = req.query;

  const location = await ParkingLocation.findByPk(locationId, {
    include: [
      {
        model: ParkingSlot,
        as: 'slots',
        required: false,
      },
    ],
    order: [[{ model: ParkingSlot, as: 'slots' }, 'floor', 'ASC'], [{ model: ParkingSlot, as: 'slots' }, 'slotNumber', 'ASC']],
  });

  if (!location) {
    throw new AppError('Parking location not found.', 404);
  }

  const formatted = formatLocation(location, true);

  let filteredSlots = formatted.slots;
  if (typeof status === 'string' && status.trim()) {
    if (!SLOT_STATUSES.includes(status.trim())) {
      throw new AppError(`Invalid status filter. Use one of: ${SLOT_STATUSES.join(', ')}.`, 400);
    }
    filteredSlots = filteredSlots.filter((s) => s.status === status.trim());
  }
  if (typeof type === 'string' && type.trim()) {
    if (!SLOT_TYPES.includes(type.trim())) {
      throw new AppError(`Invalid type filter. Use one of: ${SLOT_TYPES.join(', ')}.`, 400);
    }
    filteredSlots = filteredSlots.filter((s) => s.slotType === type.trim());
  }
  if (typeof floor === 'string' && floor.trim()) {
    filteredSlots = filteredSlots.filter(
      (s) => s.floor.toLowerCase() === floor.trim().toLowerCase()
    );
  }

  formatted.slots = filteredSlots;

  return res.status(200).json({ location: formatted });
};

const listLocationSlots = async (req, res) => {
  const locationId = parseId(req.params.id, 'location ID');
  const { status, type, floor } = req.query;

  const location = await ParkingLocation.findByPk(locationId);
  if (!location) {
    throw new AppError('Parking location not found.', 404);
  }

  const where = { locationId };
  if (typeof status === 'string' && status.trim()) {
    if (!SLOT_STATUSES.includes(status.trim())) {
      throw new AppError(`Invalid status filter. Use one of: ${SLOT_STATUSES.join(', ')}.`, 400);
    }
    where.status = status.trim();
  }
  if (typeof type === 'string' && type.trim()) {
    if (!SLOT_TYPES.includes(type.trim())) {
      throw new AppError(`Invalid type filter. Use one of: ${SLOT_TYPES.join(', ')}.`, 400);
    }
    where.slotType = type.trim();
  }
  if (typeof floor === 'string' && floor.trim()) {
    where.floor = floor.trim();
  }

  const slots = await ParkingSlot.findAll({
    where,
    order: [['floor', 'ASC'], ['slotNumber', 'ASC']],
  });

  return res.status(200).json({ slots });
};

const createLocation = async (req, res) => {
  const {
    name,
    address,
    city,
    description,
    hourlyRate,
    operatingHours,
    latitude,
    longitude,
    initialSlots,
    slotPrefix,
    defaultFloor,
  } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    throw new AppError('Location name is required (at least 2 characters).', 400);
  }
  if (!address || typeof address !== 'string' || !address.trim()) {
    throw new AppError('Location address is required.', 400);
  }
  if (!city || typeof city !== 'string' || !city.trim()) {
    throw new AppError('City is required.', 400);
  }

  const parsedRate = Number(hourlyRate ?? 0);
  if (Number.isNaN(parsedRate) || parsedRate < 0) {
    throw new AppError('Hourly rate must be a non-negative number.', 400);
  }

  const count = initialSlots ? Number.parseInt(initialSlots, 10) : 0;
  if (Number.isNaN(count) || count < 0 || count > 200) {
    throw new AppError('initialSlots must be between 0 and 200.', 400);
  }

  const createdLocation = await sequelize.transaction(async (transaction) => {
    const location = await ParkingLocation.create(
      {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        hourlyRate: parsedRate,
        operatingHours:
          typeof operatingHours === 'string' && operatingHours.trim()
            ? operatingHours.trim()
            : '24/7',
        latitude: typeof latitude === 'number' ? latitude : null,
        longitude: typeof longitude === 'number' ? longitude : null,
        isActive: true,
      },
      { transaction }
    );

    if (count > 0) {
      const prefix =
        typeof slotPrefix === 'string' && slotPrefix.trim()
          ? slotPrefix.trim().toUpperCase()
          : 'S-';
      const floor =
        typeof defaultFloor === 'string' && defaultFloor.trim()
          ? defaultFloor.trim()
          : 'Ground';

      const slots = Array.from({ length: count }, (_, idx) => ({
        locationId: location.id,
        slotNumber: `${prefix}${String(idx + 1).padStart(2, '0')}`,
        floor,
        slotType: 'standard',
        status: 'available',
        isActive: true,
      }));

      await ParkingSlot.bulkCreate(slots, { transaction });
    }

    return ParkingLocation.findByPk(location.id, {
      include: [{ model: ParkingSlot, as: 'slots', required: false }],
      transaction,
    });
  });

  return res.status(201).json({
    location: formatLocation(createdLocation, true),
  });
};

const updateLocation = async (req, res) => {
  const locationId = parseId(req.params.id, 'location ID');
  const location = await ParkingLocation.findByPk(locationId);

  if (!location) {
    throw new AppError('Parking location not found.', 404);
  }

  const allowedFields = [
    'name',
    'address',
    'city',
    'description',
    'hourlyRate',
    'operatingHours',
    'latitude',
    'longitude',
    'isActive',
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
      updates[field] = req.body[field];
    }
  }

  if (Object.prototype.hasOwnProperty.call(updates, 'hourlyRate')) {
    const parsedRate = Number(updates.hourlyRate);
    if (Number.isNaN(parsedRate) || parsedRate < 0) {
      throw new AppError('Hourly rate must be a non-negative number.', 400);
    }
    updates.hourlyRate = parsedRate;
  }

  await location.update(updates);

  const refreshed = await ParkingLocation.findByPk(locationId, {
    include: [{ model: ParkingSlot, as: 'slots', required: false }],
  });

  return res.status(200).json({
    location: formatLocation(refreshed, false),
  });
};

const deleteLocation = async (req, res) => {
  const locationId = parseId(req.params.id, 'location ID');
  const location = await ParkingLocation.findByPk(locationId);

  if (!location) {
    throw new AppError('Parking location not found.', 404);
  }

  await location.destroy();

  return res.status(200).json({
    message: 'Parking location deleted successfully.',
    id: locationId,
  });
};

const createSlot = async (req, res) => {
  const locationId = parseId(req.params.id, 'location ID');
  const location = await ParkingLocation.findByPk(locationId);

  if (!location) {
    throw new AppError('Parking location not found.', 404);
  }

  const { slotNumber, floor, slotType, status } = req.body || {};

  if (!slotNumber || typeof slotNumber !== 'string' || !slotNumber.trim()) {
    throw new AppError('slotNumber is required.', 400);
  }

  const normalizedType = slotType ? String(slotType).trim() : 'standard';
  if (!SLOT_TYPES.includes(normalizedType)) {
    throw new AppError(`Invalid slotType. Use one of: ${SLOT_TYPES.join(', ')}.`, 400);
  }

  const normalizedStatus = status ? String(status).trim() : 'available';
  if (!SLOT_STATUSES.includes(normalizedStatus)) {
    throw new AppError(`Invalid status. Use one of: ${SLOT_STATUSES.join(', ')}.`, 400);
  }

  const slot = await ParkingSlot.create({
    locationId,
    slotNumber: slotNumber.trim().toUpperCase(),
    floor: typeof floor === 'string' && floor.trim() ? floor.trim() : 'Ground',
    slotType: normalizedType,
    status: normalizedStatus,
    isActive: true,
  });

  return res.status(201).json({ slot });
};

module.exports = {
  listLocations,
  getLocationById,
  listLocationSlots,
  createLocation,
  updateLocation,
  deleteLocation,
  createSlot,
};
