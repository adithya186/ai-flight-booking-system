import { DEFAULT_AIRLINE_PROFILES } from './airlineDirectory.js';

/**
 * Parses an ISO-8601 duration string such as "PT2H45M" or "P1DT3H10M" into total minutes.
 */
export function parseIsoDuration(isoDuration) {
  if (!isoDuration || typeof isoDuration !== 'string') {
    return 0;
  }
  const match = isoDuration.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!match) {
    return 0;
  }
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  return days * 24 * 60 + hours * 60 + minutes + Math.round(seconds / 60);
}

function resolveCarrierName(code, carriersDict = {}) {
  return carriersDict[code] || DEFAULT_AIRLINE_PROFILES[code]?.airlineName || code;
}

function extractBaggage(travelerPricing = {}) {
  const details = travelerPricing.fareDetailsBySegment || [];
  if (details.length === 0) {
    return { checkedBagsIncluded: 0, checkedBagWeightKg: null, cabinBagIncluded: true };
  }

  let minCheckedBags = Infinity;
  let checkedWeightKg = null;

  for (const segDetail of details) {
    const bags = segDetail.includedCheckedBags;
    if (!bags) {
      minCheckedBags = Math.min(minCheckedBags, 0);
      continue;
    }
    if (typeof bags.quantity === 'number') {
      minCheckedBags = Math.min(minCheckedBags, bags.quantity);
    } else if (typeof bags.weight === 'number' && bags.weight > 0) {
      minCheckedBags = Math.min(minCheckedBags, 1);
      checkedWeightKg = bags.weightUnit === 'KG' || !bags.weightUnit ? bags.weight : Math.round(bags.weight * 0.4536);
    } else {
      minCheckedBags = Math.min(minCheckedBags, 0);
    }
  }

  return {
    checkedBagsIncluded: Number.isFinite(minCheckedBags) ? minCheckedBags : 0,
    checkedBagWeightKg: checkedWeightKg,
    cabinBagIncluded: true,
  };
}

function extractFareRules(offer, travelerPricing = {}) {
  const details = travelerPricing.fareDetailsBySegment || [];
  const brandedFare = details[0]?.brandedFare || details[0]?.fareBasis || 'STANDARD';
  const refundableFlag = offer.pricingOptions?.refundableFare;
  const amenities = details.flatMap((d) => d.amenities || []);

  const hasRefundAmenity = amenities.some(
    (a) =>
      a.amenityType === 'BRANDED_FARES' &&
      !a.isChargeable &&
      /refund|cancel/i.test(a.description || '')
  );
  const hasChangeAmenity = amenities.some(
    (a) => !a.isChargeable && /change|rebook|flex/i.test(a.description || '')
  );

  const upperFare = String(brandedFare).toUpperCase();
  const isFlexFare = /FLEX|PLUS|COMFORT|BUSINESS|FIRST/.test(upperFare);

  return {
    refundable: Boolean(refundableFlag || hasRefundAmenity || /FLEX|REFUND/.test(upperFare)),
    changeable: Boolean(refundableFlag || hasChangeAmenity || isFlexFare),
    cancellationPenalty: refundableFlag ? 0 : null,
    fareType: brandedFare,
  };
}

/**
 * Normalizes a raw Amadeus Flight Offer v2 object into our internal FlightOffer schema.
 */
export function normalizeAmadeusOffer(offer, dictionaries = {}) {
  const carriersDict = dictionaries.carriers || {};
  const aircraftDict = dictionaries.aircraft || {};
  const itinerary = offer.itineraries?.[0];
  const rawSegments = itinerary?.segments || [];
  const primaryTraveler = offer.travelerPricings?.[0] || {};
  const fareDetailsBySegId = new Map(
    (primaryTraveler.fareDetailsBySegment || []).map((f) => [f.segmentId, f])
  );

  const segments = rawSegments.map((seg) => {
    const carrierCode = seg.carrierCode;
    const segFare = fareDetailsBySegId.get(seg.id);
    return {
      id: seg.id,
      flightNumber: `${carrierCode} ${seg.number}`,
      carrierCode,
      carrierName: resolveCarrierName(carrierCode, carriersDict),
      aircraft: aircraftDict[seg.aircraft?.code] || seg.aircraft?.code || 'Commercial Jet',
      origin: seg.departure?.iataCode,
      destination: seg.arrival?.iataCode,
      departureTime: seg.departure?.at,
      arrivalTime: seg.arrival?.at,
      durationMinutes: parseIsoDuration(seg.duration),
      cabin: segFare?.cabin || 'ECONOMY',
    };
  });

  const layovers = [];
  for (let i = 0; i < segments.length - 1; i += 1) {
    const prevArr = new Date(segments[i].arrivalTime).getTime();
    const nextDep = new Date(segments[i + 1].departureTime).getTime();
    const durationMinutes = Number.isFinite(prevArr) && Number.isFinite(nextDep)
      ? Math.max(0, Math.round((nextDep - prevArr) / 60000))
      : 0;
    layovers.push({
      airport: segments[i].destination,
      durationMinutes,
    });
  }

  const firstSeg = segments[0];
  const lastSeg = segments[segments.length - 1];
  const primaryAirlineCode = offer.validatingAirlineCodes?.[0] || firstSeg?.carrierCode || 'XX';

  const totalDurationMinutes =
    parseIsoDuration(itinerary?.duration) ||
    segments.reduce((acc, s) => acc + s.durationMinutes, 0) +
      layovers.reduce((acc, l) => acc + l.durationMinutes, 0);

  return {
    id: String(offer.id),
    dataSource: 'amadeus',
    isMock: false,
    airlineCode: primaryAirlineCode,
    airlineName: resolveCarrierName(primaryAirlineCode, carriersDict),
    flightNumber: firstSeg?.flightNumber || primaryAirlineCode,
    origin: firstSeg?.origin,
    destination: lastSeg?.destination,
    departureTime: firstSeg?.departureTime,
    arrivalTime: lastSeg?.arrivalTime,
    totalDurationMinutes,
    stops: Math.max(0, segments.length - 1),
    layovers,
    segments,
    price: {
      total: Number(offer.price?.grandTotal || offer.price?.total || 0),
      base: Number(offer.price?.base || offer.price?.total || 0),
      currency: offer.price?.currency || 'USD',
    },
    baggage: extractBaggage(primaryTraveler),
    fareRules: extractFareRules(offer, primaryTraveler),
    seatsAvailable:
      typeof offer.numberOfBookableSeats === 'number' ? offer.numberOfBookableSeats : null,
    cabinClass: segments[0]?.cabin || 'ECONOMY',
  };
}

export function normalizeAmadeusResponse(responseData) {
  const offers = Array.isArray(responseData?.data) ? responseData.data : [];
  const dictionaries = responseData?.dictionaries || {};
  return offers.map((offer) => normalizeAmadeusOffer(offer, dictionaries));
}
