import { Bean } from '../../../classes/bean/bean';
import { IBeanInformation } from '../../../interfaces/bean/iBeanInformation';
import { createEmptyBeanInformation } from '../bean-construction.service';
import { applySavedSpellings } from '../saved-spellings';

function createBean(
  fields: { name?: string; roaster?: string } & Partial<IBeanInformation>,
): Bean {
  const { name = '', roaster = '', ...origin } = fields;
  const bean = new Bean();
  bean.name = name;
  bean.roaster = roaster;
  bean.bean_information = [{ ...createEmptyBeanInformation(), ...origin }];
  return bean;
}

describe('applySavedSpellings', () => {
  it('should ignore case, accents, spaces and punctuation in all names', () => {
    // Arrange
    const saved = createBean({
      name: 'F.B.U.Gah',
      roaster: 'Café Luna',
      country: 'Etiopía',
      region: 'Fresno, Tolima',
      farm: 'El Paraíso',
      farmer: 'José Pérez',
      variety: 'SL-28, SL-34',
      processing: 'Semi-Lavado',
    });
    const bean = createBean({
      name: 'F.BU.GAH',
      roaster: 'CAFE LUNA',
      country: 'ETIOPIA',
      region: 'Fresno - Tolima',
      farm: 'El Paraiso',
      farmer: 'Jose Perez',
      variety: 'SL28, SL34',
      processing: 'semi lavado',
    });

    // Act
    applySavedSpellings(bean, [saved]);

    // Assert
    expect(bean.name).toBe(saved.name);
    expect(bean.roaster).toBe(saved.roaster);
    expect(bean.bean_information).toEqual(saved.bean_information);
  });

  it('should use the most used of several saved spellings', () => {
    // Arrange
    const bean = createBean({ roaster: 'cafe luna' });

    // Act
    applySavedSpellings(bean, [
      createBean({ roaster: 'CAFE LUNA' }),
      createBean({ roaster: 'Café Luna' }),
      createBean({ roaster: 'Café Luna' }),
    ]);

    // Assert
    expect(bean.roaster).toBe('Café Luna');
  });

  [
    { roaster: 'Luna', saved: 'Luna Coffee', expected: 'Luna Coffee' },
    {
      roaster: 'LUNA COFFEE S.L.',
      saved: 'Luna Coffee',
      expected: 'Luna Coffee',
    },
    { roaster: 'luna.es', saved: 'Luna', expected: 'Luna' },
    { roaster: 'Luna Coffee', saved: 'Luna Roasters', expected: 'Luna Coffee' },
    { roaster: 'Lunares', saved: 'Luna', expected: 'Lunares' },
  ].forEach(({ roaster, saved, expected }) => {
    it(`should spell the roaster "${roaster}" as "${expected}" if "${saved}" is saved`, () => {
      // Arrange
      const bean = createBean({ roaster });

      // Act
      applySavedSpellings(bean, [createBean({ roaster: saved })]);

      // Assert
      expect(bean.roaster).toBe(expected);
    });
  });

  it('should keep names that only look similar', () => {
    // Arrange
    const saved = [createBean({ name: 'Lot 12', region: 'ขาว' })];
    // The region differs only in its tone mark
    const bean = createBean({ name: 'Lot 1-2', region: 'ข่าว' });

    // Act
    applySavedSpellings(bean, saved);

    // Assert
    expect(bean.name).toBe('Lot 1-2');
    expect(bean.bean_information[0].region).toBe('ข่าว');
  });

  it('should handle every origin of a blend', () => {
    // Arrange
    const bean = createBean({ country: 'KENIA' });
    bean.bean_information.push({
      ...createEmptyBeanInformation(),
      country: 'peru',
    });

    // Act
    applySavedSpellings(bean, [
      createBean({ country: 'Kenia' }),
      createBean({ country: 'Perú' }),
    ]);

    // Assert
    expect(bean.bean_information.map((origin) => origin.country)).toEqual([
      'Kenia',
      'Perú',
    ]);
  });

  it('should ignore empty and missing names', () => {
    // Arrange
    const saved = [1, 2, 3].map(() => createBean({ name: '-' }));
    saved[0].bean_information = undefined;
    saved[1].bean_information = [{} as IBeanInformation];
    saved[2].roaster = undefined;
    const bean = createBean({ roaster: 'Luna', country: 'Kenia' });

    // Act
    applySavedSpellings(bean, saved);

    // Assert
    expect(bean.name).toBe('');
    expect(bean.roaster).toBe('Luna');
    expect(bean.bean_information[0].country).toBe('Kenia');
  });
});
