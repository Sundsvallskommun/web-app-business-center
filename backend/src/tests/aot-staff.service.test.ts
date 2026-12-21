import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { asOwned, Owned } from '@/interfaces/owned';
import {
  isOldEnough,
  isSamePerson,
  readResponsibleStaff,
  recordsAddedAt,
  responsibleStaffChange,
  swedishDate,
  withoutResponsiblePerson,
  withResponsiblePerson,
} from '@/services/aot-staff.service';
import { describe, expect, it } from 'vitest';

const test = { firstName: 'Test', lastName: 'Testsson', dateOfBirth: '1980-01-01' };
const example = { firstName: 'Exempel', lastName: 'Exempelsson', dateOfBirth: '1990-01-01' };
const NOW = new Date('2026-06-01T08:14:00Z');

const permit = (value: unknown, type = 'AlcoholServingPermit'): Owned<Asset> => asOwned({ type, jsonParameters: [{ value }] } as unknown as Asset);
const staffOf = (parameters: Asset['jsonParameters']) => (parameters?.[0].value as unknown as Record<string, unknown>).responsibleServingStaff;
const thrown = (run: () => unknown): HttpException => {
  try {
    run();
  } catch (error) {
    return error as HttpException;
  }
  throw new Error('nothing was thrown');
};

describe('aot-staff.service', () => {
  describe('isOldEnough', () => {
    it('accepts a person from the twentieth birthday', () => {
      expect(isOldEnough('2006-06-01', '2026-06-01')).toBe(true);
      expect(isOldEnough('1980-01-01', '2026-06-01')).toBe(true);
    });

    it('refuses a person who has not turned twenty', () => {
      expect(isOldEnough('2006-06-02', '2026-06-01')).toBe(false);
      expect(isOldEnough('2027-01-01', '2026-06-01')).toBe(false);
    });

    it('refuses what is not a date', () => {
      expect(isOldEnough('1980-02-30', '2026-06-01')).toBe(false);
      expect(isOldEnough('', '2026-06-01')).toBe(false);
    });
  });

  it('tells the day in Sweden, also when it is another day in UTC', () => {
    expect(swedishDate(new Date('2026-06-01T22:30:00Z'))).toBe('2026-06-02');
  });

  it('knows a person by name, whatever the case, and date of birth', () => {
    expect(isSamePerson(test, { firstName: ' test', lastName: 'TESTSSON ', dateOfBirth: '1980-01-01' })).toBe(true);
    expect(isSamePerson(test, { ...test, dateOfBirth: '1980-01-02' })).toBe(false);
  });

  describe('readResponsibleStaff', () => {
    it('reads the persons responsible for the serving', () => {
      const responsibleServingStaff = [{ ...test, fromDate: '2024-06-01' }, 'x', { firstName: 'Exempel', other: 1 }];

      expect(readResponsibleStaff(permit({ responsibleServingStaff }))).toEqual({
        role: 'SERVING',
        persons: [{ ...test, fromDate: '2024-06-01' }, { firstName: 'Exempel' }],
      });
    });

    it('reads the persons of a farm sales permit as responsible for the sales', () => {
      expect(readResponsibleStaff(permit({ servingPermitType: 'FARM_SALES' }))).toEqual({ role: 'SALES', persons: [] });
    });

    it('returns undefined for an asset that is not an alcohol permit', () => {
      expect(readResponsibleStaff(permit({ responsibleServingStaff: [test] }, 'TobaccoSalesPermit'))).toBeUndefined();
    });
  });

  describe('withResponsiblePerson', () => {
    it('adds the person from today and keeps everything else', () => {
      const asset = permit({ premises: { name: 'Testrestaurangen' }, responsibleServingStaff: [test] });

      const [parameter] = withResponsiblePerson(asset, { ...example, firstName: ' Exempel ' }, NOW);

      expect(parameter.value).toEqual({
        premises: { name: 'Testrestaurangen' },
        responsibleServingStaff: [test, { ...example, fromDate: '2026-06-01' }],
      });
    });

    it('stores the moment as well when told that the asset records it', () => {
      const added = staffOf(withResponsiblePerson(permit({}), example, NOW, true));

      expect(added).toEqual([{ ...example, fromDate: '2026-06-01', addedAt: '2026-06-01T08:14:00.000Z' }]);
    });

    it('refuses a person under twenty', () => {
      const error = thrown(() => withResponsiblePerson(permit({}), { ...example, dateOfBirth: '2006-06-02' }, NOW));

      expect(error.status).toBe(400);
    });

    it('refuses a person who is already responsible', () => {
      const asset = permit({ responsibleServingStaff: [test] });

      expect(thrown(() => withResponsiblePerson(asset, { ...test, firstName: 'TEST' }, NOW)).status).toBe(409);
    });

    it('refuses an asset without a readable value, or that is not an alcohol permit', () => {
      expect(thrown(() => withResponsiblePerson(permit(undefined), example, NOW)).status).toBe(409);
      expect(thrown(() => withResponsiblePerson(permit({}, 'TobaccoSalesPermit'), example, NOW)).status).toBe(409);
    });
  });

  describe('withoutResponsiblePerson', () => {
    it('removes the person and keeps everything else', () => {
      const asset = permit(JSON.stringify({ premises: { name: 'Testrestaurangen' }, responsibleServingStaff: [test, example] }));

      const [parameter] = withoutResponsiblePerson(asset, test);

      expect(parameter.value).toEqual({ premises: { name: 'Testrestaurangen' }, responsibleServingStaff: [example] });
    });

    it('removes a person stored without a last name or a date of birth', () => {
      const asset = permit({ responsibleServingStaff: [{ firstName: 'Exempel' }, test] });

      expect(staffOf(withoutResponsiblePerson(asset, { firstName: 'Exempel' }))).toEqual([test]);
    });

    it('refuses to remove the last person', () => {
      expect(thrown(() => withoutResponsiblePerson(permit({ responsibleServingStaff: [test] }), test)).status).toBe(409);
    });

    it('refuses a person who is not responsible', () => {
      expect(
        thrown(() => withoutResponsiblePerson(permit({ responsibleServingStaff: [test, example] }), { ...test, lastName: 'Annan' })).status,
      ).toBe(404);
    });
  });

  it('records the moment a person is added only when the schema has a place for it', () => {
    const items = (properties: Record<string, { title: string }>) => ({ properties: { responsibleServingStaff: { items: { properties } } } });

    expect(recordsAddedAt(items({ addedAt: { title: 'Tillagd' } }))).toBe(true);
    expect(recordsAddedAt(items({ fromDate: { title: 'Från och med' } }))).toBe(false);
    expect(recordsAddedAt(null)).toBe(false);
  });

  it('describes a change by the name and the date of birth of the person', () => {
    expect(responsibleStaffChange('SERVING', { added: test })).toEqual({
      sourceType: 'AOT',
      subType: 'RESPONSIBLE_PERSONS',
      message: 'Serveringsansvarig tillagd',
      fields: [{ key: 'responsibleServingStaff', to: 'Test Testsson 1980-01-01' }],
    });
    expect(responsibleStaffChange('SALES', { removed: test })).toMatchObject({
      message: 'Försäljningsansvarig borttagen',
      fields: [{ key: 'responsibleServingStaff', from: 'Test Testsson 1980-01-01' }],
    });
  });
});
