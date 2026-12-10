import { SeatReservation } from '../models/SeatReservation.js';

const CABIN_CONFIGS = {
  FIRST: { rows: 4, cols: ['A', 'D', 'F', 'K'], exitRows: [], extraLegroomRows: [1, 2, 3, 4], fee: 0 },
  BUSINESS: { rows: 6, cols: ['A', 'C', 'D', 'F'], exitRows: [], extraLegroomRows: [1, 2], fee: 0 },
  PREMIUM_ECONOMY: {
    rows: 8,
    cols: ['A', 'B', 'D', 'E', 'F', 'G'],
    exitRows: [1],
    extraLegroomRows: [1, 2],
    fee: 15,
  },
  ECONOMY: {
    rows: 18,
    cols: ['A', 'B', 'C', 'D', 'E', 'F'],
    exitRows: [8],
    extraLegroomRows: [1, 2, 3, 8],
    fee: 25,
  },
};

export function deriveFlightKey(flight) {
  const flightNum = String(flight.flightNumber || 'FL000')
    .replace(/\s+/g, '')
    .toUpperCase();
  const datePart = String(flight.departureTime || '').slice(0, 10);
  return `${flight.airlineCode}_${flightNum}_${flight.origin}_${flight.destination}_${datePart}`.toUpperCase();
}

function getSeatPositionType(col, cols) {
  const idx = cols.indexOf(col);
  if (idx === 0 || idx === cols.length - 1) return 'WINDOW';
  if (cols.length === 6 && (idx === 2 || idx === 3)) return 'AISLE';
  if (cols.length === 4 && (idx === 1 || idx === 2)) return 'AISLE';
  return 'MIDDLE';
}

export function buildCabinLayout(cabinClass = 'ECONOMY', occupiedSet = new Set()) {
  const cfg = CABIN_CONFIGS[cabinClass] || CABIN_CONFIGS.ECONOMY;
  const rows = [];
  const seatIndex = new Map();

  for (let rowNum = 1; rowNum <= cfg.rows; rowNum += 1) {
    const isExtraLegroom = cfg.extraLegroomRows.includes(rowNum);
    const isExitRow = cfg.exitRows.includes(rowNum);
    const seats = cfg.cols.map((col) => {
      const seatNumber = `${rowNum}${col}`;
      const position = getSeatPositionType(col, cfg.cols);
      let fee = 0;
      if (cabinClass === 'ECONOMY' || cabinClass === 'PREMIUM_ECONOMY') {
        if (isExtraLegroom) fee = cfg.fee;
        else if (rowNum <= 6) fee = 12;
      }

      const seatObj = {
        seatNumber,
        row: rowNum,
        column: col,
        position,
        tier: isExtraLegroom ? 'EXTRA_LEGROOM' : rowNum <= 6 ? 'PREFERRED' : 'STANDARD',
        isExitRow,
        fee,
        isAvailable: !occupiedSet.has(seatNumber),
      };
      seatIndex.set(seatNumber, seatObj);
      return seatObj;
    });

    rows.push({
      rowNumber: rowNum,
      isExitRow,
      isExtraLegroom,
      seats,
    });
  }

  return {
    cabinClass,
    columns: cfg.cols,
    aisleAfterIndex: Math.floor(cfg.cols.length / 2) - 1,
    totalSeats: seatIndex.size,
    availableSeats: [...seatIndex.values()].filter((s) => s.isAvailable).length,
    rows,
    seatIndex,
  };
}

export async function getSeatMapForFlight(flightKey, cabinClass = 'ECONOMY') {
  const reservations = await SeatReservation.find({ flightKey }).select('seatNumber -_id').lean();
  const occupiedSeats = reservations.map((r) => r.seatNumber);
  const occupiedSet = new Set(occupiedSeats);
  const layout = buildCabinLayout(cabinClass, occupiedSet);

  return {
    flightKey,
    cabinClass: layout.cabinClass,
    columns: layout.columns,
    aisleAfterIndex: layout.aisleAfterIndex,
    totalSeats: layout.totalSeats,
    availableSeats: layout.availableSeats,
    occupiedSeats,
    rows: layout.rows,
  };
}
