const bcrypt = require('bcryptjs');
const env = require('../config/env');
const { sequelize, User, ParkingLocation, ParkingSlot } = require('../models');

const seedUsers = async ({ allowProduction = false } = {}) => {
  if (env.isProduction && !allowProduction && !env.seed.autoSeedDemoUsers) {
    console.log('[SEED] Skipping default demo user seeding in production.');
    return;
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@parksmart.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const driverEmail = (process.env.SEED_DRIVER_EMAIL || 'driver@parksmart.local').toLowerCase();
  const driverPassword = process.env.SEED_DRIVER_PASSWORD || 'Driver@123';

  const accounts = [
    {
      name: 'ParkSmart Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin',
      phone: '+91-9000000001',
    },
    {
      name: 'Demo Driver',
      email: driverEmail,
      password: driverPassword,
      role: 'driver',
      phone: '+91-9000000002',
    },
  ];

  for (const account of accounts) {
    const existing = await User.findOne({ where: { email: account.email } });
    if (!existing) {
      const passwordHash = await bcrypt.hash(account.password, 10);
      await User.create({
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
        phone: account.phone,
        isActive: true,
      });
      console.log(`[SEED] Created ${account.role}: ${account.email}`);
    } else {
      console.log(`[SEED] Exists ${account.role}: ${account.email}`);
    }
  }
};

const generateSlots = (config) => {
  const slots = [];
  for (const floorSpec of config) {
    for (let i = 1; i <= floorSpec.count; i += 1) {
      const num = `${floorSpec.prefix}${String(i).padStart(2, '0')}`;
      let slotType = 'standard';
      if (floorSpec.evIndexes?.includes(i)) slotType = 'ev';
      else if (floorSpec.disabledIndexes?.includes(i)) slotType = 'disabled';
      else if (floorSpec.compactIndexes?.includes(i)) slotType = 'compact';

      let status = 'available';
      if (floorSpec.occupiedIndexes?.includes(i)) status = 'occupied';
      else if (floorSpec.reservedIndexes?.includes(i)) status = 'reserved';
      else if (floorSpec.maintenanceIndexes?.includes(i)) status = 'maintenance';

      slots.push({
        slotNumber: num,
        floor: floorSpec.floor,
        slotType,
        status,
        isActive: true,
      });
    }
  }
  return slots;
};

const seedLocations = async () => {
  const sampleLocations = [
    {
      name: 'Central Plaza Parking',
      address: '42 MG Road, Civic Center',
      city: 'Bengaluru',
      description: 'Covered multi-level parking hub near metro and retail plaza.',
      hourlyRate: 40.0,
      operatingHours: '24/7',
      latitude: 12.9756,
      longitude: 77.6066,
      slots: generateSlots([
        {
          floor: 'Ground',
          prefix: 'G-',
          count: 8,
          disabledIndexes: [1],
          evIndexes: [2, 3],
          occupiedIndexes: [4, 6],
          reservedIndexes: [7],
        },
        {
          floor: 'Level 1',
          prefix: 'L1-',
          count: 8,
          compactIndexes: [1, 2],
          occupiedIndexes: [3, 5],
          maintenanceIndexes: [8],
        },
      ]),
    },
    {
      name: 'TechPark North Garage',
      address: '108 Outer Ring Road, Bellandur',
      city: 'Bengaluru',
      description: 'High-capacity commuter garage with EV fast-charging bays.',
      hourlyRate: 30.0,
      operatingHours: '06:00 - 23:00',
      latitude: 12.9279,
      longitude: 77.6762,
      slots: generateSlots([
        {
          floor: 'Ground',
          prefix: 'A-',
          count: 10,
          evIndexes: [1, 2, 3, 4],
          disabledIndexes: [5],
          occupiedIndexes: [2, 6, 7],
          reservedIndexes: [9],
        },
        {
          floor: 'Level 1',
          prefix: 'B-',
          count: 10,
          compactIndexes: [1, 2, 3],
          occupiedIndexes: [4, 5, 8],
        },
      ]),
    },
    {
      name: 'Harbor View Lot',
      address: '15 Marine Drive Promenade',
      city: 'Mumbai',
      description: 'Open-air coastal parking deck with wide SUV lanes.',
      hourlyRate: 60.0,
      operatingHours: '24/7',
      latitude: 18.9432,
      longitude: 72.8235,
      slots: generateSlots([
        {
          floor: 'Deck A',
          prefix: 'D-',
          count: 12,
          disabledIndexes: [1, 2],
          evIndexes: [3, 4],
          occupiedIndexes: [5, 6, 7, 10],
          reservedIndexes: [11],
          maintenanceIndexes: [12],
        },
      ]),
    },
    {
      name: 'Indiranagar Metro Hub',
      address: '100 Feet Road, Indiranagar',
      city: 'Bengaluru',
      description: 'Quick-access park-and-ride garage steps from Indiranagar Metro Station.',
      hourlyRate: 35.0,
      operatingHours: '05:30 - 23:30',
      latitude: 12.9784,
      longitude: 77.6408,
      slots: generateSlots([
        {
          floor: 'Ground',
          prefix: 'M-',
          count: 10,
          evIndexes: [1, 2],
          disabledIndexes: [3],
          occupiedIndexes: [2, 4, 5, 7],
          reservedIndexes: [8],
        },
        {
          floor: 'Level 1',
          prefix: 'U-',
          count: 6,
          compactIndexes: [1, 2],
          occupiedIndexes: [3, 6],
        },
      ]),
    },
    {
      name: 'Koramangala Startup Square',
      address: '80 Feet Road, 4th Block Koramangala',
      city: 'Bengaluru',
      description: 'Smart urban lot serving cafes, coworking offices, and evening visitors.',
      hourlyRate: 45.0,
      operatingHours: '24/7',
      latitude: 12.9352,
      longitude: 77.6245,
      slots: generateSlots([
        {
          floor: 'Ground',
          prefix: 'K-',
          count: 12,
          evIndexes: [1, 2, 3],
          disabledIndexes: [4],
          occupiedIndexes: [1, 5, 6, 7, 9, 10],
          reservedIndexes: [11],
        },
      ]),
    },
    {
      name: 'BKC Corporate Deck',
      address: 'G Block, Bandra Kurla Complex',
      city: 'Mumbai',
      description: 'Multi-deck business district parking with EV bays and wide entry lanes.',
      hourlyRate: 75.0,
      operatingHours: '24/7',
      latitude: 19.0653,
      longitude: 72.8687,
      slots: generateSlots([
        {
          floor: 'P1',
          prefix: 'P1-',
          count: 10,
          evIndexes: [1, 2, 3],
          disabledIndexes: [4],
          occupiedIndexes: [2, 5, 6, 8, 9],
          maintenanceIndexes: [10],
        },
      ]),
    },
  ];

  for (const locData of sampleLocations) {
    const { slots, ...locationFields } = locData;
    const [location, created] = await ParkingLocation.findOrCreate({
      where: { name: locationFields.name, city: locationFields.city },
      defaults: locationFields,
    });

    if (created) {
      await ParkingSlot.bulkCreate(
        slots.map((slot) => ({ ...slot, locationId: location.id }))
      );
      console.log(`[SEED] Created location "${location.name}" with ${slots.length} slots`);
    } else {
      console.log(`[SEED] Exists location "${location.name}"`);
    }
  }
};

const run = async () => {
  const allowProduction = process.argv.includes('--allow-production');
  if (env.isProduction && !allowProduction) {
    console.error(
      '[SEED] Refusing to run seed script in production without --allow-production.'
    );
    process.exit(1);
  }

  try {
    await sequelize.authenticate();
    await sequelize.sync();
    await seedUsers({ allowProduction });
    await seedLocations();
    console.log('[SEED] Completed successfully.');
  } catch (error) {
    console.error('[SEED] Failed:', error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
};

if (require.main === module) {
  run();
}

module.exports = {
  seedUsers,
  seedLocations,
};
