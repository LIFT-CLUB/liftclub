export const RIDER_RATE_CENTS_PER_KILOMETRE = 650;
export const DRIVER_RATE_CENTS_PER_KILOMETRE = 450;

export type RidePricing = {
  distanceMeters: number;
  farePerSeatCents: number;
  driverPayoutPerSeatCents: number;
  companyMarginPerSeatCents: number;
};

export type CommuterPackagePrices = {
  weeklyCents: number;
  twoWeekCents: number;
  monthlyCents: { days: 20 | 21 | 22; total: number }[];
};

export function calculateRidePricing(distanceMeters: number): RidePricing {
  if (!Number.isSafeInteger(distanceMeters) || distanceMeters <= 0) {
    throw new Error("Ride distance must be a positive whole number of metres.");
  }

  const farePerSeatCents = Math.round(
    (distanceMeters * RIDER_RATE_CENTS_PER_KILOMETRE) / 1000,
  );
  const driverPayoutPerSeatCents = Math.round(
    (distanceMeters * DRIVER_RATE_CENTS_PER_KILOMETRE) / 1000,
  );

  return {
    distanceMeters,
    farePerSeatCents,
    driverPayoutPerSeatCents,
    companyMarginPerSeatCents: farePerSeatCents - driverPayoutPerSeatCents,
  };
}

export function calculateCommuterPackagePrices(
  farePerSeatCents: number,
): CommuterPackagePrices {
  if (!Number.isSafeInteger(farePerSeatCents) || farePerSeatCents <= 0) {
    throw new Error("Per-seat fare must be a positive number of cents.");
  }

  return {
    weeklyCents: farePerSeatCents * 5,
    twoWeekCents: farePerSeatCents * 10,
    monthlyCents: ([20, 21, 22] as const).map((days) => ({
      days,
      total: farePerSeatCents * days,
    })),
  };
}

export function formatRand(cents: number): string {
  return `R${(cents / 100).toFixed(2)}`;
}
