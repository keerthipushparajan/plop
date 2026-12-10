// Currencies offered on the Welcome screen and in Settings. Codes are ISO 4217.
// minorUnits says how many decimal places the currency uses (money is stored in whole
// minor units, CLAUDE.md 9.4).

export interface Currency {
  code: string;
  symbol: string;
  name: string;
  minorUnits: number;
}

export const CURRENCIES: readonly Currency[] = [
  { code: 'INR', symbol: '₹', name: 'Indian rupee', minorUnits: 2 },
  { code: 'GBP', symbol: '£', name: 'British pound', minorUnits: 2 },
  { code: 'USD', symbol: '$', name: 'US dollar', minorUnits: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', minorUnits: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian dollar', minorUnits: 2 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian dollar', minorUnits: 2 },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand dollar', minorUnits: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore dollar', minorUnits: 2 },
  { code: 'AED', symbol: 'AED', name: 'UAE dirham', minorUnits: 2 },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi riyal', minorUnits: 2 },
  { code: 'LKR', symbol: 'Rs', name: 'Sri Lankan rupee', minorUnits: 2 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian ringgit', minorUnits: 2 },
  { code: 'ZAR', symbol: 'R', name: 'South African rand', minorUnits: 2 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss franc', minorUnits: 2 },
  { code: 'SEK', symbol: 'kr', name: 'Swedish krona', minorUnits: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese yen', minorUnits: 0 },
];

export function findCurrency(code: string): Currency | undefined {
  return CURRENCIES.find((c) => c.code === code);
}

// Country (ISO 3166 alpha-2) to its everyday currency, for the regions we list.
const EURO_COUNTRIES = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
export const CURRENCY_BY_COUNTRY: Readonly<Record<string, string>> = {
  IN: 'INR', GB: 'GBP', US: 'USD', AU: 'AUD', CA: 'CAD', NZ: 'NZD', SG: 'SGD', AE: 'AED',
  SA: 'SAR', LK: 'LKR', MY: 'MYR', ZA: 'ZAR', CH: 'CHF', SE: 'SEK', JP: 'JPY',
  ...Object.fromEntries(EURO_COUNTRIES.map((c) => [c, 'EUR'])),
};
