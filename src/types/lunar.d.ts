declare module 'lunar-javascript' {
  export const LunarUtil: { DAY: string[]; MONTH: string[] };
  export const LunarMonth: {
    fromYm(year: number, month: number): { getDayCount(): number };
  };
  export interface LunarObj {
    getYear(): number;
    getYearInGanZhi(): string;
    getMonthInGanZhi(): string;
    getDayInGanZhi(): string;
    getYearShengXiao(): string;
    getMonthInChinese(): string;
    getDayInChinese(): string;
    getMonth(): number;
    getDay(): number;
    getJieQi(): string;
    getDayYi(): string[];
    getDayJi(): string[];
    getFestivals(): string[];
    getSolar(): SolarObj;
    getDayChongDesc(): string;
    getDaySha(): string;
    getDayTianShen(): string;
    getDayTianShenLuck(): string;
    getPengZuGan(): string;
    getPengZuZhi(): string;
    getDayPositionCaiDesc(): string;
    getDayPositionXiDesc(): string;
    getDayPositionFuDesc(): string;
    getXiu(): string;
    getXiuLuck(): string;
    getDayNaYin(): string;
  }
  export interface SolarObj {
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getLunar(): LunarObj;
    getFestivals(): string[];
    toYmd(): string;
  }
  export const Solar: {
    fromYmd(y: number, m: number, d: number): SolarObj;
    fromDate(d: Date): SolarObj;
  };
  export const Lunar: {
    fromYmd(y: number, m: number, d: number): LunarObj;
  };
  export interface HolidayObj {
    /** YYYY-MM-DD */
    getDay(): string;
    getName(): string;
    isWork(): boolean;
    getTarget(): string;
  }
  export const HolidayUtil: {
    getHoliday(y: number, m: number, d: number): HolidayObj | null;
    getHolidays(year: number): HolidayObj[];
  };
}
