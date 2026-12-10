import axios from 'axios';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { normalizeAmadeusResponse } from './flightNormalizer.js';

const AMADEUS_BASE_URLS = {
  test: 'https://test.api.amadeus.com',
  production: 'https://api.amadeus.com',
};

class AmadeusClient {
  constructor() {
    this.token = null;
    this.tokenExpiresAt = 0;
  }

  getBaseUrl() {
    return AMADEUS_BASE_URLS[env.AMADEUS_ENV] || AMADEUS_BASE_URLS.test;
  }

  hasCredentials() {
    return Boolean(env.AMADEUS_CLIENT_ID && env.AMADEUS_CLIENT_SECRET);
  }

  clearTokenCache() {
    this.token = null;
    this.tokenExpiresAt = 0;
  }

  async getAccessToken() {
    if (!this.hasCredentials()) {
      throw new AppError(
        'Amadeus API credentials are not configured. Set AMADEUS_CLIENT_ID and AMADEUS_CLIENT_SECRET, or enable USE_MOCK_FLIGHTS=true for development testing.',
        503,
        'FLIGHT_PROVIDER_NOT_CONFIGURED'
      );
    }

    const now = Date.now();
    if (this.token && now < this.tokenExpiresAt - 60_000) {
      return this.token;
    }

    try {
      const params = new URLSearchParams();
      params.append('grant_type', 'client_credentials');
      params.append('client_id', env.AMADEUS_CLIENT_ID);
      params.append('client_secret', env.AMADEUS_CLIENT_SECRET);

      const response = await axios.post(`${this.getBaseUrl()}/v1/security/oauth2/token`, params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      });

      this.token = response.data.access_token;
      const expiresInSec = Number(response.data.expires_in || 1799);
      this.tokenExpiresAt = Date.now() + expiresInSec * 1000;
      return this.token;
    } catch (err) {
      this.clearTokenCache();
      throw new AppError(
        'Failed to authenticate with Amadeus Flight API',
        502,
        'AMADEUS_AUTH_FAILED',
        err.response?.data?.error_description || err.message
      );
    }
  }

  async searchFlights({
    origin,
    destination,
    departureDate,
    adults = 1,
    cabinClass,
    nonStop,
    max = 20,
    currencyCode = 'USD',
  }) {
    const token = await this.getAccessToken();

    const queryParams = {
      originLocationCode: origin,
      destinationLocationCode: destination,
      departureDate,
      adults,
      max,
      currencyCode,
    };

    if (cabinClass) {
      queryParams.travelClass = cabinClass;
    }
    if (typeof nonStop === 'boolean') {
      queryParams.nonStop = nonStop;
    }

    const executeSearch = (accessToken) =>
      axios.get(`${this.getBaseUrl()}/v2/shopping/flight-offers`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: queryParams,
        timeout: 15000,
      });

    try {
      const response = await executeSearch(token);
      return normalizeAmadeusResponse(response.data);
    } catch (err) {
      if (err.response?.status === 401) {
        this.clearTokenCache();
        const freshToken = await this.getAccessToken();
        const retryResponse = await executeSearch(freshToken);
        return normalizeAmadeusResponse(retryResponse.data);
      }

      const amadeusErr = err.response?.data?.errors?.[0];
      throw new AppError(
        amadeusErr?.detail || 'Failed to fetch flight offers from Amadeus API',
        err.response?.status >= 400 && err.response?.status < 500 ? 400 : 502,
        'AMADEUS_SEARCH_FAILED',
        amadeusErr?.title || err.message
      );
    }
  }
}

export const amadeusClient = new AmadeusClient();
