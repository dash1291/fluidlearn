import { formatSessionTime, formatStudyTime } from '@/time/formatStudyTime';
import {
  formatSessionTime as websiteSession,
  formatStudyTime as websiteStudy,
} from '../../../../src/app/learn/[language]/formatStudyTime';

const values = [-5, 0, 1, 59, 60, 61, 599, 3599, 3600, 3661, 7325, 86399, 100000.7];

describe('formatStudyTime', () => {
  it('equals the website on a table of values', () => {
    for (const v of values) {
      expect(formatStudyTime(v)).toBe(websiteStudy(v));
      expect(formatSessionTime(v)).toBe(websiteSession(v));
    }
  });

  it('formats a few known values', () => {
    expect(formatStudyTime(3725)).toBe('1h 2m');
    expect(formatStudyTime(125)).toBe('2m');
    expect(formatSessionTime(65)).toBe('1:05');
    expect(formatSessionTime(3725)).toBe('1:02:05');
  });
});
