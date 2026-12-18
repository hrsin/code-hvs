// Activity rows → the days of the 12 calendar months that end with the latest one, and a month's
// numbers. These are the build-time data's helpers; live data uses buildActivity (ADR-077).
import { staticActivity as a } from './content';

export type { Day } from './activity';

export const MONTHS = a.months;
export const layDays = a.layDays;
export const valueOf = a.valueOf;
export const strengths = a.strengths;
export const amount = a.amount;
export const dayText = a.dayText;
export const monthNumbers = a.monthNumbers;
