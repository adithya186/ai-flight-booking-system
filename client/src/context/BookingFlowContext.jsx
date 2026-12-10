import { createContext, useContext, useState } from 'react';

const BookingFlowContext = createContext(null);

export function BookingFlowProvider({ children }) {
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [aiMeta, setAiMeta] = useState({ wasAiRecommended: false, rank: null, overallScore: null });
  const [passengerCount, setPassengerCount] = useState(1);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seatMapData, setSeatMapData] = useState(null);
  const [lastConfirmedBooking, setLastConfirmedBooking] = useState(null);

  const startFlightSelection = (flight, recommendationRank = null, adults = 1) => {
    setSelectedFlight(flight);
    setPassengerCount(Math.max(1, Math.min(9, Number(adults) || 1)));
    setSelectedSeats([]);
    setSeatMapData(null);
    setAiMeta(
      recommendationRank
        ? {
            wasAiRecommended: true,
            rank: recommendationRank,
            overallScore: flight.evaluation?.overallScore ?? null,
          }
        : {
            wasAiRecommended: false,
            rank: null,
            overallScore: flight.evaluation?.overallScore ?? null,
          }
    );
  };

  const resetBookingFlow = () => {
    setSelectedFlight(null);
    setSelectedSeats([]);
    setSeatMapData(null);
    setAiMeta({ wasAiRecommended: false, rank: null, overallScore: null });
  };

  return (
    <BookingFlowContext.Provider
      value={{
        selectedFlight,
        aiMeta,
        passengerCount,
        setPassengerCount,
        selectedSeats,
        setSelectedSeats,
        seatMapData,
        setSeatMapData,
        lastConfirmedBooking,
        setLastConfirmedBooking,
        startFlightSelection,
        resetBookingFlow,
      }}
    >
      {children}
    </BookingFlowContext.Provider>
  );
}

export function useBookingFlow() {
  const ctx = useContext(BookingFlowContext);
  if (!ctx) throw new Error('useBookingFlow must be used inside BookingFlowProvider');
  return ctx;
}
