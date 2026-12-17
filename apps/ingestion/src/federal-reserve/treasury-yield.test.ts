import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { treasuryYield } from './treasury-yield.js';

const PERCENT = 'UNIT="Percent:_Per_Year" UNIT_MULT="1"';

const series = (name: string, unit: string, ...weeks: string[]) =>
  `<kf:Series FREQ="21" SERIES_NAME="${name}" ${unit}>\n${weeks.join('\n')}\n</kf:Series>\n`;

const week = (friday: string, value: string, status = 'A') =>
  `<frb:Obs OBS_STATUS="${status}" OBS_VALUE="${value}" TIME_PERIOD="${friday}" />`;

const read = (xml: string, fileName = 'H15_data.xml') =>
  treasuryYield.read(() => Promise.resolve(Buffer.from(zipSync({ [fileName]: strToU8(xml) }))));

const readWeeks = (...weeks: string[]) => read(series('RIFLGFCY10_N.WF', PERCENT, ...weeks));

describe('reading the Treasury yield', () => {
  it('gives each week of the nominal weekly series, from its Monday', async () => {
    const release = [
      series('RIFLGFCY10_N.B', PERCENT, week('2026-12-11', '4.97')),
      series('RIFLGFCY10_N.WF', PERCENT, week('2026-12-04', '5.03'), week('2026-12-11', '4.95')),
      series('RIFLGFCY10_XII_N.WF', PERCENT, week('2026-12-11', '2.31')),
    ];

    expect(await read(release.join(''))).toEqual([
      { geographyCode: 'US', periodStart: '2026-11-30', value: 5.03 },
      { geographyCode: 'US', periodStart: '2026-12-07', value: 4.95 },
    ]);
  });

  it.each(['ND', 'NA', 'NC'])('leaves out a week with the status %s', async (status) => {
    const weeks = await readWeeks(week('2026-12-04', '-9999', status), week('2026-12-11', '4.95'));
    expect(weeks).toEqual([{ geographyCode: 'US', periodStart: '2026-12-07', value: 4.95 }]);
  });

  it.each([
    ['-9999 as a real value', week('2026-12-11', '-9999')],
    ['a status it does not know', week('2026-12-11', '4.95', 'E')],
    ['a value that is not a number', week('2026-12-11', 'n/a')],
    ['attributes it does not know', '<frb:Obs VALUE="4.95" DATE="2026-12-11" />'],
  ])('refuses a week with %s', async (_case, element) => {
    await expect(readWeeks(element)).rejects.toThrow(`Cannot read this week: ${element}`);
  });

  it.each(['2026-12-09', 'December 11'])('refuses a week that ends on %s', async (date) => {
    await expect(readWeeks(week(date, '4.95'))).rejects.toThrow('does not end on a Friday');
  });

  it.each(['UNIT="Percent" UNIT_MULT="1"', 'UNIT="Percent:_Per_Year" UNIT_MULT="100"'])(
    'refuses the unit %s',
    async (unit) => {
      const release = series('RIFLGFCY10_N.WF', unit, week('2026-12-11', '4.95'));
      await expect(read(release)).rejects.toThrow('does not state');
    },
  );

  it('refuses a release without the series or the data file', async () => {
    await expect(read(series('RIFLGFCY10_N.B', PERCENT))).rejects.toThrow('has no series');
    await expect(read('', 'other.xml')).rejects.toThrow('has no H15_data.xml');
  });
});
