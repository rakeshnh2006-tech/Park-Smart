const QRCode = require('qrcode');

const generateBookingQrDataUrl = async (booking) => {
  const payload = JSON.stringify({
    app: 'ParkSmart',
    bookingCode: booking.bookingCode,
    qrToken: booking.qrToken,
  });

  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 260,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
};

module.exports = {
  generateBookingQrDataUrl,
};
