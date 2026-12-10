// Explicit development-only mock flight offers.
// NEVER used silently when Amadeus is configured or when USE_MOCK_FLIGHTS=false.
// Every returned offer is explicitly tagged with dataSource: 'mock' and isMock: true.

function buildIsoAt(dateStr, hour, minute) {
  const base = new Date(`${dateStr}T00:00:00.000Z`);
  base.setUTCHours(hour, minute, 0, 0);
  return base.toISOString();
}

function addMinutesIso(isoStr, minutes) {
  const dt = new Date(isoStr);
  dt.setUTCMinutes(dt.getUTCMinutes() + minutes);
  return dt.toISOString();
}

export function getMockFlights({
  origin,
  destination,
  departureDate,
  cabinClass = 'ECONOMY',
  nonStop,
  max = 20,
}) {
  const cabinMultiplier =
    cabinClass === 'FIRST'
      ? 3.2
      : cabinClass === 'BUSINESS'
        ? 2.2
        : cabinClass === 'PREMIUM_ECONOMY'
          ? 1.4
          : 1;

  const templates = [
    {
      id: `MOCK-${origin}-${destination}-01`,
      airlineCode: 'SQ',
      airlineName: 'Singapore Airlines',
      flightNumber: 'SQ 402',
      depHour: 8,
      depMin: 30,
      stops: 0,
      flightMinutes: 310,
      layovers: [],
      basePrice: 340,
      checkedBags: 2,
      bagWeight: 23,
      refundable: true,
      changeable: true,
      penalty: 0,
      fareType: 'FLEX',
      seatsAvailable: 9,
      aircraft: 'Airbus A350-900',
    },
    {
      id: `MOCK-${origin}-${destination}-02`,
      airlineCode: 'SG',
      airlineName: 'SpiceJet',
      flightNumber: 'SG 118',
      depHour: 1,
      depMin: 15,
      stops: 2,
      flightMinutes: 540,
      layoverMinutes: [45, 290],
      layoverAirports: ['BOM', 'HYD'],
      basePrice: 185,
      checkedBags: 0,
      bagWeight: null,
      refundable: false,
      changeable: false,
      penalty: 95,
      fareType: 'SAVER',
      seatsAvailable: 4,
      aircraft: 'Boeing 737-800',
    },
    {
      id: `MOCK-${origin}-${destination}-03`,
      airlineCode: 'UK',
      airlineName: 'Vistara',
      flightNumber: 'UK 945',
      depHour: 10,
      depMin: 0,
      stops: 0,
      flightMinutes: 300,
      layovers: [],
      basePrice: 285,
      checkedBags: 1,
      bagWeight: 20,
      refundable: false,
      changeable: true,
      penalty: 35,
      fareType: 'STANDARD_PLUS',
      seatsAvailable: 14,
      aircraft: 'Boeing 787-9 Dreamliner',
    },
    {
      id: `MOCK-${origin}-${destination}-04`,
      airlineCode: 'EK',
      airlineName: 'Emirates',
      flightNumber: 'EK 511',
      depHour: 14,
      depMin: 45,
      stops: 1,
      flightMinutes: 330,
      layoverMinutes: [95],
      layoverAirports: ['DXB'],
      basePrice: 310,
      checkedBags: 2,
      bagWeight: 25,
      refundable: true,
      changeable: true,
      penalty: 0,
      fareType: 'FLEX_PLUS',
      seatsAvailable: 7,
      aircraft: 'Boeing 777-300ER',
    },
    {
      id: `MOCK-${origin}-${destination}-05`,
      airlineCode: '6E',
      airlineName: 'IndiGo',
      flightNumber: '6E 2041',
      depHour: 18,
      depMin: 20,
      stops: 1,
      flightMinutes: 350,
      layoverMinutes: [70],
      layoverAirports: ['BLR'],
      basePrice: 230,
      checkedBags: 1,
      bagWeight: 15,
      refundable: false,
      changeable: true,
      penalty: 45,
      fareType: 'REGULAR',
      seatsAvailable: 18,
      aircraft: 'Airbus A321neo',
    },
    {
      id: `MOCK-${origin}-${destination}-06`,
      airlineCode: 'AI',
      airlineName: 'Air India',
      flightNumber: 'AI 308',
      depHour: 23,
      depMin: 40,
      stops: 1,
      flightMinutes: 360,
      layoverMinutes: [240],
      layoverAirports: ['DEL'],
      basePrice: 245,
      checkedBags: 1,
      bagWeight: 20,
      refundable: false,
      changeable: false,
      penalty: 60,
      fareType: 'ECO_VALUE',
      seatsAvailable: 11,
      aircraft: 'Airbus A320neo',
    },
  ];

  const filtered = nonStop ? templates.filter((t) => t.stops === 0) : templates;

  return filtered.slice(0, max).map((t) => {
    const depIso = buildIsoAt(departureDate, t.depHour, t.depMin);
    const totalLayover = (t.layoverMinutes || []).reduce((a, b) => a + b, 0);
    const totalDurationMinutes = t.flightMinutes + totalLayover;
    const arrIso = addMinutesIso(depIso, totalDurationMinutes);

    const segments = [];
    const layovers = [];
    const segCount = t.stops + 1;
    const perSegFlight = Math.floor(t.flightMinutes / segCount);
    let cursorIso = depIso;

    for (let i = 0; i < segCount; i += 1) {
      const segOrigin = i === 0 ? origin : t.layoverAirports[i - 1];
      const segDest = i === segCount - 1 ? destination : t.layoverAirports[i];
      const segDur = i === segCount - 1 ? t.flightMinutes - perSegFlight * (segCount - 1) : perSegFlight;
      const segArrIso = addMinutesIso(cursorIso, segDur);

      segments.push({
        id: `${t.id}-SEG-${i + 1}`,
        flightNumber: i === 0 ? t.flightNumber : `${t.airlineCode} ${400 + i * 27}`,
        carrierCode: t.airlineCode,
        carrierName: t.airlineName,
        aircraft: t.aircraft,
        origin: segOrigin,
        destination: segDest,
        departureTime: cursorIso,
        arrivalTime: segArrIso,
        durationMinutes: segDur,
        cabin: cabinClass,
      });

      if (i < segCount - 1) {
        const layMin = t.layoverMinutes[i];
        layovers.push({
          airport: segDest,
          durationMinutes: layMin,
        });
        cursorIso = addMinutesIso(segArrIso, layMin);
      }
    }

    const total = Math.round(t.basePrice * cabinMultiplier);
    return {
      id: t.id,
      dataSource: 'mock',
      isMock: true,
      airlineCode: t.airlineCode,
      airlineName: t.airlineName,
      flightNumber: t.flightNumber,
      origin,
      destination,
      departureTime: depIso,
      arrivalTime: arrIso,
      totalDurationMinutes,
      stops: t.stops,
      layovers,
      segments,
      price: {
        total,
        base: Math.round(total * 0.84),
        currency: 'USD',
      },
      baggage: {
        checkedBagsIncluded: t.checkedBags,
        checkedBagWeightKg: t.bagWeight,
        cabinBagIncluded: true,
      },
      fareRules: {
        refundable: t.refundable,
        changeable: t.changeable,
        cancellationPenalty: t.penalty,
        fareType: t.fareType,
      },
      seatsAvailable: t.seatsAvailable,
      cabinClass,
    };
  });
}
