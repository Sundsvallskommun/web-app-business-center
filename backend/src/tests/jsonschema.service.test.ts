import { enumTitles, optionTitle, propertyTitle, propertyValues } from '@/services/jsonschema.service';

describe('jsonschema.service', () => {
  describe('enumTitles', () => {
    const schema = {
      properties: {
        // string field: oneOf directly on the property
        type: {
          oneOf: [
            { const: 'A', title: 'Alpha' },
            { const: 'B', title: 'Beta' },
          ],
        },
        // array field: oneOf under items
        aids: { items: { oneOf: [{ const: 'X', title: 'Ex' }] } },
      },
    };

    it('returns the raw values unchanged when there is no schema', () => {
      expect(enumTitles(null, 'type', ['A'])).toEqual(['A']);
    });

    it('resolves titles for a string (oneOf) field', () => {
      expect(enumTitles(schema, 'type', ['A', 'B'])).toEqual(['Alpha', 'Beta']);
    });

    it('resolves titles for an array (items.oneOf) field', () => {
      expect(enumTitles(schema, 'aids', ['X'])).toEqual(['Ex']);
    });

    it('falls back to the raw value for an unknown const', () => {
      expect(enumTitles(schema, 'type', ['A', 'Z'])).toEqual(['Alpha', 'Z']);
    });

    it('returns the values unchanged when the field is not in the schema', () => {
      expect(enumTitles(schema, 'missing', ['A'])).toEqual(['A']);
    });

    it('follows references to shared definitions', () => {
      const withDefs = {
        $defs: { audience: { oneOf: [{ const: 'PUBLIC', title: 'Allmänheten' }] } },
        properties: { servingTo: { items: { $ref: '#/$defs/audience' } }, mainAudience: { $ref: '#/$defs/audience' } },
      };

      expect(enumTitles(withDefs, 'servingTo', ['PUBLIC'])).toEqual(['Allmänheten']);
      expect(enumTitles(withDefs, 'mainAudience', ['PUBLIC'])).toEqual(['Allmänheten']);
      expect(enumTitles({ properties: { servingTo: { items: { $ref: '#/$defs/missing' } } } }, 'servingTo', ['PUBLIC'])).toEqual(['PUBLIC']);
    });

    it('defaults to an empty array when no values are given', () => {
      expect(enumTitles(schema, 'type')).toEqual([]);
    });
  });

  describe('propertyTitle', () => {
    const schema = {
      $defs: { address: { title: 'Adress', properties: { street: { title: 'Gatuadress' } } } },
      properties: {
        conditions: { title: ' Villkor ' },
        premises: { title: 'Serveringsställe', properties: { name: { title: 'Namn' }, address: { $ref: '#/$defs/address' } } },
        permitHolder: { title: 'Tillståndshavare', $ref: '#/$defs/address' },
        untitled: {},
      },
    };

    it('returns the title of a top-level property', () => {
      expect(propertyTitle(schema, 'conditions')).toBe('Villkor');
    });

    it('returns the title of a property inside an object', () => {
      expect(propertyTitle(schema, 'premises', 'name')).toBe('Namn');
    });

    it('follows references to shared definitions', () => {
      expect(propertyTitle(schema, 'premises', 'address')).toBe('Adress');
      expect(propertyTitle(schema, 'premises', 'address', 'street')).toBe('Gatuadress');
    });

    it('prefers the title given where the definition is used', () => {
      expect(propertyTitle(schema, 'permitHolder')).toBe('Tillståndshavare');
    });

    it('returns undefined when there is no schema, property or title', () => {
      expect(propertyTitle(null, 'conditions')).toBeUndefined();
      expect(propertyTitle(schema, 'missing')).toBeUndefined();
      expect(propertyTitle(schema, 'missing', 'name')).toBeUndefined();
      expect(propertyTitle(schema, 'untitled')).toBeUndefined();
    });

    it('finds a property inside the objects of an array', () => {
      const withArray = { properties: { servingHours: { items: { properties: { from: { title: 'Från klockan' } } } } } };

      expect(propertyTitle(withArray, 'servingHours', 'from')).toBe('Från klockan');
    });
  });

  describe('optionTitle', () => {
    const schema = {
      $defs: { location: { oneOf: [{ const: 'OUTDOOR', title: 'Uteservering' }, { const: 'INDOOR' }] } },
      properties: {
        servingHours: { items: { properties: { location: { $ref: '#/$defs/location' } } } },
        salesTypes: { items: { oneOf: [{ const: 'RETAIL', title: 'Detaljhandel' }] } },
      },
    };

    it('returns the title of an option of a property', () => {
      expect(optionTitle(schema, 'RETAIL', 'salesTypes')).toBe('Detaljhandel');
      expect(optionTitle(schema, 'OUTDOOR', 'servingHours', 'location')).toBe('Uteservering');
    });

    it('returns undefined when there is no schema, property, option or title', () => {
      expect(optionTitle(null, 'OUTDOOR', 'servingHours', 'location')).toBeUndefined();
      expect(optionTitle(schema, 'OUTDOOR', 'missing')).toBeUndefined();
      expect(optionTitle(schema, 'ROOFTOP', 'servingHours', 'location')).toBeUndefined();
      expect(optionTitle(schema, 'INDOOR', 'servingHours', 'location')).toBeUndefined();
    });
  });

  describe('propertyValues', () => {
    const schema = {
      properties: {
        salesTypes: { items: { oneOf: [{ const: 'RETAIL', title: 'Detaljhandel' }] } },
        premises: { properties: { name: { title: 'Namn' } } },
      },
    };
    const value = { salesTypes: ['RETAIL', 'WHOLESALE'], conditions: [' Prövotid ', '', 1, {}], premises: { name: 'Baren', seats: 40 } };

    it('reads a text and a list of texts, trimmed and without blanks', () => {
      expect(propertyValues(schema, value, 'premises', 'name')).toEqual(['Baren']);
      expect(propertyValues(schema, value, 'conditions')).toEqual(['Prövotid']);
    });

    it('reads a coded value by the title of its option, or as the code when it has none', () => {
      expect(propertyValues(schema, value, 'salesTypes')).toEqual(['Detaljhandel', 'WHOLESALE']);
      expect(propertyValues(null, value, 'salesTypes')).toEqual(['RETAIL', 'WHOLESALE']);
    });

    it('gives nothing for what is missing or is not text', () => {
      expect(propertyValues(schema, value, 'missing')).toEqual([]);
      expect(propertyValues(schema, value, 'premises')).toEqual([]);
      expect(propertyValues(schema, value, 'premises', 'seats')).toEqual([]);
      expect(propertyValues(schema, value, 'salesTypes', 'name')).toEqual([]);
      expect(propertyValues(schema, undefined, 'premises', 'name')).toEqual([]);
    });
  });
});
