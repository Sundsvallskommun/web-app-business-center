import { Asset } from '@/data-contracts/partyassets/data-contracts';
import { asOwned, Owned } from '@/interfaces/owned';
import { toAotDetails, toAotPresentation, toAotSections, withAotContact } from '@/services/aot-asset.service';
import { describe, expect, it } from 'vitest';
import { mockUser } from './helpers/fixtures';

const aotAsset = (value: unknown): Owned<Asset> => asOwned({ type: 'AlcoholServingPermit', jsonParameters: [{ value }] } as unknown as Asset);

const audience = {
  oneOf: [
    { const: 'PUBLIC', title: 'Allmänheten' },
    { const: 'CLOSED_COMPANY', title: 'Slutet sällskap' },
  ],
};

const schema = {
  $defs: { audience, location: { oneOf: [{ const: 'OUTDOOR', title: 'Uteservering' }] } },
  properties: {
    servingTo: { title: 'Servering till', items: { $ref: '#/$defs/audience' } },
    servingArea: { title: 'Serveringsyta' },
    servingHours: {
      title: 'Serveringstider',
      items: { properties: { location: { $ref: '#/$defs/location' }, audience: { $ref: '#/$defs/audience' } } },
    },
    conditions: { title: 'Villkor' },
    pointOfSale: { properties: { propertyDesignation: { title: 'Fastighetsbeteckning' } } },
    responsibleServingStaff: { title: 'Serveringsansvarig personal' },
    beverages: {
      title: 'Alkoholdrycker',
      items: {
        oneOf: [
          { const: 'WINE', title: 'Vin' },
          { const: 'STRONG_BEER', title: 'Starköl' },
        ],
      },
    },
    salesTypes: { title: 'Försäljning', items: { oneOf: [{ const: 'RETAIL', title: 'Detaljhandel' }] } },
  },
};

const sectionOf = (value: Record<string, unknown>, id: string) => toAotSections(value, schema).find(section => section.id === id);

const fieldOf = (value: Record<string, unknown>, id: string, label: string) =>
  sectionOf(value, id)?.fields.find(field => field.label === label)?.values;

const servingTimesOf = (value: Record<string, unknown>) => sectionOf(value, 'scope')?.fields.find(field => field.label === 'Serveringstider');

describe('aot-asset.service', () => {
  describe('toAotSections', () => {
    it('shows nothing for a value without anything to show', () => {
      expect(toAotSections({ caseRegistrationNumber: 'AOT-1', decision: { outcome: 'APPROVAL' } }, schema)).toEqual([]);
    });

    describe('place', () => {
      const premises = {
        name: 'Testrestaurangen',
        restaurantNumber: '00000000',
        address: { street: 'Testgatan 1', postalCode: '000 00', city: 'Teststad' },
        phoneNumber: '000-000 00 00',
        emailAddress: 'test@example.com',
      };

      it('describes the premises of an alcohol permit', () => {
        expect(sectionOf({ premises }, 'place')).toEqual({
          id: 'place',
          heading: 'Testrestaurangen, 00000000',
          fields: [{ values: ['Testgatan 1, 000 00 Teststad'] }, { labelKey: 'contact', values: ['000-000 00 00', 'test@example.com'] }],
        });
      });

      it('describes the point of sale of a tobacco permit', () => {
        const pointOfSale = { name: 'Kiosken', propertyDesignation: 'Testfastighet 1:1', address: { street: 'Testgatan 2' } };

        expect(sectionOf({ pointOfSale }, 'place')).toEqual({
          id: 'place',
          heading: 'Kiosken',
          fields: [
            { values: ['Testgatan 2'] },
            { label: 'Fastighetsbeteckning', values: ['Testfastighet 1:1'] },
            { labelKey: 'contact', values: [] },
          ],
        });
      });

      it('leaves out what is missing, but not the contact details, which can be changed', () => {
        expect(sectionOf({ premises: { name: 'Baren', address: { city: 'Teststad' } } }, 'place')).toEqual({
          id: 'place',
          heading: 'Baren',
          fields: [{ values: ['Teststad'] }, { labelKey: 'contact', values: [] }],
        });
      });
    });

    describe('scope', () => {
      it('shows the titles of coded values', () => {
        const value = { servingTo: ['PUBLIC'], beverages: ['WINE', 'STRONG_BEER'], salesTypes: ['RETAIL'] };

        expect(fieldOf(value, 'scope', 'Servering till')).toEqual(['Allmänheten']);
        expect(fieldOf(value, 'scope', 'Alkoholdrycker')).toEqual(['Vin', 'Starköl']);
        expect(fieldOf(value, 'scope', 'Försäljning')).toEqual(['Detaljhandel']);
      });

      it('labels a field by the title the schema has for it, and leaves the label out when there is none', () => {
        const value = { servingTo: ['PUBLIC'], beverages: ['WINE'], servingHours: [{ location: 'OUTDOOR', from: '11:00', to: '22:00' }] };
        const untitled = { properties: { servingTo: { title: 'Servering till' } } };

        expect(sectionOf(value, 'scope')?.fields).toEqual([
          { label: 'Servering till', values: ['Allmänheten'] },
          { label: 'Alkoholdrycker', values: ['Vin'] },
          { label: 'Serveringstider', values: [], groups: [{ label: 'Uteservering', values: ['11.00–22.00'] }] },
        ]);
        expect(toAotSections(value, untitled)[0].fields).toEqual([
          { label: 'Servering till', values: ['PUBLIC'] },
          { values: ['WINE'] },
          { values: [], groups: [{ values: ['11.00–22.00'] }] },
        ]);
      });

      it('shows the codes and no labels when there is no schema', () => {
        expect(toAotSections({ servingTo: ['PUBLIC'] }, null)).toEqual([{ id: 'scope', layout: 'COLUMNS', fields: [{ values: ['PUBLIC'] }] }]);
      });

      it('shows the serving area one line at a time', () => {
        expect(fieldOf({ servingArea: { description: 'Matsal plan 1\r\nBar\n\n Uteservering mot kajen ' } }, 'scope', 'Serveringsyta')).toEqual([
          'Matsal plan 1',
          'Bar',
          'Uteservering mot kajen',
        ]);
      });

      it('lays the fields out in columns with the conditions on a row of their own', () => {
        expect(sectionOf({ servingTo: ['PUBLIC'], conditions: ['Prövotid'] }, 'scope')).toEqual({
          id: 'scope',
          layout: 'COLUMNS',
          fields: [
            { label: 'Servering till', values: ['Allmänheten'] },
            { label: 'Villkor', values: ['Prövotid'], wide: true },
          ],
        });
      });

      it('shows the conditions in their order', () => {
        expect(fieldOf({ conditions: ['Ordningsvakter fredag', '', 'Prövotid'] }, 'scope', 'Villkor')).toEqual(['Ordningsvakter fredag', 'Prövotid']);
      });

      it('shows indoor serving times with what they apply to', () => {
        const servingHours = [
          { audience: 'PUBLIC', location: 'INDOOR', from: '11:00', to: '01:00', description: 'Sön–tor' },
          { audience: 'PUBLIC', from: '11:00', to: '02:00', description: 'Fre–lör' },
        ];

        expect(fieldOf({ servingHours }, 'scope', 'Serveringstider')).toEqual(['Sön–tor 11.00–01.00', 'Fre–lör 11.00–02.00']);
      });

      it('names the guests when the times differ between them', () => {
        const servingHours = [
          { audience: 'PUBLIC', location: 'INDOOR', from: '11:00', to: '01:00' },
          { audience: 'CLOSED_COMPANY', location: 'INDOOR', from: '11:00', to: '03:00' },
        ];

        expect(fieldOf({ servingHours }, 'scope', 'Serveringstider')).toEqual(['Allmänheten 11.00–01.00', 'Slutet sällskap 11.00–03.00']);
      });

      it('does not name the guests when only some of the times say who they are for', () => {
        const servingHours = [
          { audience: 'PUBLIC', from: '11:00', to: '01:00' },
          { from: '11:00', to: '03:00' },
        ];

        expect(fieldOf({ servingHours }, 'scope', 'Serveringstider')).toEqual(['11.00–01.00', '11.00–03.00']);
      });

      it('sets outdoor serving apart from the other serving times, a single period and time on one line', () => {
        const value = {
          servingPeriods: [
            { location: 'INDOOR', period: 'ALL_YEAR' },
            { location: 'OUTDOOR', period: 'ANNUAL_PERIOD', from: '05-01', to: '09-30' },
          ],
          servingHours: [
            { location: 'INDOOR', from: '11:00', to: '01:00' },
            { location: 'OUTDOOR', from: '11:00', to: '22:00' },
          ],
        };

        expect(servingTimesOf(value)).toEqual({
          label: 'Serveringstider',
          values: ['11.00–01.00'],
          groups: [{ label: 'Uteservering', values: ['1 maj–30 sep, 11.00–22.00'] }],
        });
      });

      it('lists outdoor periods and times when there are several', () => {
        const value = {
          servingPeriods: [
            { location: 'OUTDOOR', period: 'FIXED_PERIOD', fromDate: '2026-06-01', toDate: '2026-06-07' },
            { location: 'OUTDOOR', period: 'FIXED_PERIOD', fromDate: '2026-08-01', toDate: '2026-08-07' },
          ],
          servingHours: [{ location: 'OUTDOOR', from: '11:00', to: '22:00' }],
        };

        expect(servingTimesOf(value)?.groups).toEqual([
          { label: 'Uteservering', values: ['1 jun 2026–7 jun 2026', '1 aug 2026–7 aug 2026', '11.00–22.00'] },
        ]);
      });

      it('shows the period of a temporary permit with the serving times', () => {
        const value = {
          servingPeriods: [{ period: 'FIXED_PERIOD', fromDate: '2026-06-20', toDate: '2026-06-22' }],
          servingHours: [{ from: '11:00', to: '01:00' }],
        };

        expect(fieldOf(value, 'scope', 'Serveringstider')).toEqual(['20 jun 2026–22 jun 2026, 11.00–01.00']);
      });

      it('shows a period written in free text, and nothing for serving all year round', () => {
        const servingHours = [
          { description: 'Sön–tor', from: '11:00', to: '01:00' },
          { description: 'Fre–lör', from: '11:00', to: '02:00' },
        ];

        expect(
          fieldOf({ servingPeriods: [{ location: 'INDOOR', description: 'Under skidsäsongen' }], servingHours }, 'scope', 'Serveringstider'),
        ).toEqual(['Under skidsäsongen', 'Sön–tor 11.00–01.00', 'Fre–lör 11.00–02.00']);
        expect(fieldOf({ servingPeriods: [{ location: 'INDOOR', period: 'ALL_YEAR' }], servingHours }, 'scope', 'Serveringstider')).toEqual([
          'Sön–tor 11.00–01.00',
          'Fre–lör 11.00–02.00',
        ]);
      });
    });

    it('has no section for the responsible staff, who are sent as they are', () => {
      const responsibleServingStaff = [{ firstName: 'Test', lastName: 'Testsson', dateOfBirth: '1980-01-01' }];

      expect(sectionOf({ responsibleServingStaff }, 'responsibleStaff')).toBeUndefined();
    });

    it('ignores values of the wrong shape', () => {
      const value = { premises: 'x', servingTo: { code: 'PUBLIC' }, servingHours: {}, conditions: [1, {}], responsibleServingStaff: ['Test'] };

      expect(toAotSections(value, schema)).toEqual([]);
    });
  });

  describe('toAotPresentation', () => {
    const asset = (type: string, value: unknown, issued?: string): Owned<Asset> =>
      asOwned({ type, issued, jsonParameters: [{ value }] } as unknown as Asset);

    it('has what the asset is as the title, and says where and dates a permit by its decision', () => {
      const value = { premises: { name: 'Testrestaurangen' }, decision: { decisionDate: '2024-06-01' } };

      expect(toAotPresentation(asset('AlcoholServingPermit', value, '2024-06-10'), 'Serveringstillstånd')).toEqual({
        title: 'Serveringstillstånd',
        subtitle: 'Testrestaurangen · 1 juni 2024',
      });
    });

    it('says which kind of serving permit it is, and keeps the title of the asset for a kind it does not know', () => {
      const catering = { premises: { name: 'Testrestaurangen' }, servingPermitType: 'PERMANENT_CATERING' };
      const unknown = { premises: { name: 'Testrestaurangen' }, servingPermitType: 'SOMETHING_NEW' };

      expect(toAotPresentation(asset('AlcoholServingPermit', catering), 'Beslut om serveringstillstånd').title).toBe(
        'Cateringtillstånd för slutna sällskap',
      );
      expect(toAotPresentation(asset('AlcoholServingPermit', unknown), 'Beslut om serveringstillstånd').title).toBe('Beslut om serveringstillstånd');
    });

    it('names the point of sale of a tobacco permit', () => {
      expect(toAotPresentation(asset('TobaccoSalesPermit', { pointOfSale: { name: 'Kiosken' } }), 'Tobakstillstånd')).toEqual({
        title: 'Tobakstillstånd',
        subtitle: 'Kiosken',
      });
    });

    it('dates a notification by the day the asset was issued', () => {
      const value = { premises: { name: 'Kiosken' }, decision: { decisionDate: '2024-06-01' } };

      expect(toAotPresentation(asset('LowAlcoholBeerSalesNotification', value, '2024-05-20'), 'Anmälan om försäljning av folköl').subtitle).toBe(
        'Kiosken · 20 maj 2024',
      );
    });

    it('dates a permit without a decision date by the day the asset was issued', () => {
      const value = { premises: { name: 'Testrestaurangen' } };

      expect(toAotPresentation(asset('AlcoholServingPermit', value, '2024-06-10'), 'Serveringstillstånd').subtitle).toBe(
        'Testrestaurangen · 10 juni 2024',
      );
    });

    it('has the date alone as the subtitle when the asset has no place', () => {
      expect(toAotPresentation(asset('AlcoholServingPermit', {}, '2024-06-10'), 'Serveringstillstånd')).toEqual({
        title: 'Serveringstillstånd',
        subtitle: '10 juni 2024',
      });
    });

    it('adds nothing when the asset has no place and no date', () => {
      expect(toAotPresentation(asset('AlcoholServingPermit', {}), 'Serveringstillstånd')).toEqual({ title: 'Serveringstillstånd' });
      expect(toAotPresentation(asOwned({ type: 'AlcoholServingPermit' } as Asset), 'Serveringstillstånd')).toEqual({ title: 'Serveringstillstånd' });
    });
  });

  describe('toAotDetails', () => {
    it('reads the case registration number and the sections', async () => {
      await expect(toAotDetails(aotAsset({ caseRegistrationNumber: 'AOT-2026-000123', premises: { name: 'Baren' } }), mockUser)).resolves.toEqual({
        caseRegistrationNumber: 'AOT-2026-000123',
        sections: [{ id: 'place', heading: 'Baren', fields: [{ labelKey: 'contact', values: [] }] }],
        contact: {},
        responsibleStaff: { role: 'SERVING', persons: [] },
      });
    });

    it('says which kind of serving permit the asset is', async () => {
      const details = await toAotDetails(aotAsset({ servingPermitType: 'PERMANENT_CATERING' }), mockUser);

      expect(details?.servingPermitType).toBe('PERMANENT_CATERING');
    });

    it('reads a value handed over as a JSON string', async () => {
      await expect(toAotDetails(aotAsset('{"caseRegistrationNumber":"AOT-2026-000123"}'), mockUser)).resolves.toEqual({
        caseRegistrationNumber: 'AOT-2026-000123',
        sections: [],
        contact: {},
        responsibleStaff: { role: 'SERVING', persons: [] },
      });
    });

    it('leaves out a missing, blank or non-text case registration number', async () => {
      const bare = { sections: [], contact: {}, responsibleStaff: { role: 'SERVING', persons: [] } };
      await expect(toAotDetails(aotAsset({ other: 'x' }), mockUser)).resolves.toEqual(bare);
      await expect(toAotDetails(aotAsset({ caseRegistrationNumber: '  ' }), mockUser)).resolves.toEqual(bare);
      await expect(toAotDetails(aotAsset({ caseRegistrationNumber: 123 }), mockUser)).resolves.toEqual(bare);
    });

    it('reads the contact details of the place as they are stored', async () => {
      const details = await toAotDetails(aotAsset({ pointOfSale: { phoneNumber: '000-000 00 00', emailAddress: 'test@example.com' } }), mockUser);

      expect(details?.contact).toEqual({ phoneNumber: '000-000 00 00', emailAddress: 'test@example.com' });
    });

    it('returns undefined when there is no readable JSON parameter', async () => {
      await expect(toAotDetails(asOwned({} as Asset), mockUser)).resolves.toBeUndefined();
      await expect(toAotDetails(aotAsset('not-json'), mockUser)).resolves.toBeUndefined();
      await expect(toAotDetails(aotAsset(['a']), mockUser)).resolves.toBeUndefined();
    });
  });

  describe('withAotContact', () => {
    const contact = { phoneNumber: '070-000 00 00', emailAddress: ' test@example.com ' };
    const asset = (value: unknown): Owned<Asset> =>
      asOwned({
        jsonParameters: [
          { key: 'aot', schemaId: 'schema-1', value },
          { key: 'other', schemaId: 'schema-2', value: { kept: true } },
        ],
      } as unknown as Asset);

    it('changes the contact details of the place and keeps everything else', () => {
      const value = { conditions: 'Testvillkor', premises: { name: 'Testrestaurangen', phoneNumber: '+46600000000' } };

      expect(withAotContact(asset(value), contact)).toEqual([
        {
          key: 'aot',
          schemaId: 'schema-1',
          value: { conditions: 'Testvillkor', premises: { name: 'Testrestaurangen', phoneNumber: '+46700000000', emailAddress: 'test@example.com' } },
        },
        { key: 'other', schemaId: 'schema-2', value: { kept: true } },
      ]);
    });

    it('changes a point of sale, also in a value handed over as a JSON string', () => {
      const value = JSON.stringify({ pointOfSale: { name: 'Testbutiken' } });

      expect(withAotContact(asset(value), { ...contact, phoneNumber: '0046700000000' })?.[0].value).toEqual({
        pointOfSale: { name: 'Testbutiken', phoneNumber: '+46700000000', emailAddress: 'test@example.com' },
      });
    });

    it('returns undefined when the asset has no place to change', () => {
      expect(withAotContact(asset({ conditions: 'Testvillkor' }), contact)).toBeUndefined();
      expect(withAotContact(asOwned({} as Asset), contact)).toBeUndefined();
    });
  });
});
