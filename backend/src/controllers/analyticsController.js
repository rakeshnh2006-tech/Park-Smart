const {
  ParkingLocation,
  ParkingSlot,
  Booking,
  Payment,
  BOOKING_STATUSES,
} = require('../models');

const getOverview = async (req, res) => {
  const [locations, bookings, payments] = await Promise.all([
    ParkingLocation.findAll({
      where: { isActive: true },
      include: [
        {
          model: ParkingSlot,
          as: 'slots',
          where: { isActive: true },
          required: false,
        },
      ],
      order: [['name', 'ASC']],
    }),
    Booking.findAll({
      attributes: ['id', 'locationId', 'status', 'totalAmount', 'createdAt'],
    }),
    Payment.findAll({
      where: { status: 'paid' },
      attributes: ['id', 'bookingId', 'amount', 'paidAt'],
    }),
  ]);

  const totals = {
    locations: locations.length,
    totalSlots: 0,
    availableSlots: 0,
    occupiedSlots: 0,
    reservedSlots: 0,
    maintenanceSlots: 0,
    occupancyRate: 0,
    totalBookings: bookings.length,
    activeBookings: 0,
    revenue: 0,
  };

  const revenueByLocation = {};
  const bookingLocationMap = {};
  const bookingsByStatusMap = BOOKING_STATUSES.reduce((acc, s) => {
    acc[s] = 0;
    return acc;
  }, {});

  for (const b of bookings) {
    bookingLocationMap[b.id] = b.locationId;
    if (['confirmed', 'checked_in'].includes(b.status)) {
      totals.activeBookings += 1;
    }
    if (Object.prototype.hasOwnProperty.call(bookingsByStatusMap, b.status)) {
      bookingsByStatusMap[b.status] += 1;
    }
  }

  for (const p of payments) {
    const amount = Number(p.amount);
    totals.revenue += amount;
    const locId = bookingLocationMap[p.bookingId];
    if (locId) {
      revenueByLocation[locId] = (revenueByLocation[locId] || 0) + amount;
    }
  }

  const byLocation = locations.map((loc) => {
    const counts = {
      available: 0,
      occupied: 0,
      reserved: 0,
      maintenance: 0,
    };
    for (const slot of loc.slots || []) {
      if (Object.prototype.hasOwnProperty.call(counts, slot.status)) {
        counts[slot.status] += 1;
      }
    }
    const total =
      counts.available + counts.occupied + counts.reserved + counts.maintenance;
    const used = counts.occupied + counts.reserved;
    const occupancyRate = total > 0 ? Math.round((used / total) * 100) : 0;

    totals.totalSlots += total;
    totals.availableSlots += counts.available;
    totals.occupiedSlots += counts.occupied;
    totals.reservedSlots += counts.reserved;
    totals.maintenanceSlots += counts.maintenance;

    return {
      id: loc.id,
      name: loc.name,
      city: loc.city,
      total,
      ...counts,
      occupancyRate,
      revenue: Number((revenueByLocation[loc.id] || 0).toFixed(2)),
    };
  });

  const usedTotal = totals.occupiedSlots + totals.reservedSlots;
  totals.occupancyRate =
    totals.totalSlots > 0 ? Math.round((usedTotal / totals.totalSlots) * 100) : 0;
  totals.revenue = Number(totals.revenue.toFixed(2));

  const slotStatusBreakdown = [
    { name: 'Available', value: totals.availableSlots, color: '#10b981' },
    { name: 'Occupied', value: totals.occupiedSlots, color: '#f43f5e' },
    { name: 'Reserved', value: totals.reservedSlots, color: '#f59e0b' },
    { name: 'Maintenance', value: totals.maintenanceSlots, color: '#64748b' },
  ];

  const bookingsByStatus = Object.entries(bookingsByStatusMap).map(
    ([status, count]) => ({
      status,
      label: status.replace('_', ' '),
      count,
    })
  );

  return res.status(200).json({
    totals,
    byLocation,
    slotStatusBreakdown,
    bookingsByStatus,
    generatedAt: new Date().toISOString(),
  });
};

module.exports = {
  getOverview,
};
