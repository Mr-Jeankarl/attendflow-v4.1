// Septième passe : indication de section, salutation de l'accueil (icône collée au prénom), lune de nuit.
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { sectionHint, HomeTitle, isNightHour } from './HomeParts';

// Rendu en HTML, relu dans un conteneur.
const render = (element) => {
  const container = document.createElement('div');
  container.innerHTML = renderToStaticMarkup(element);
  return { container, unmount: () => {} };
};

describe('indication de section', () => {
  it('dit « Section de Bobo » ou « Section de Ouaga »', () => {
    expect(sectionHint('Bobo-Dioulasso')).toBe('Section de Bobo');
    expect(sectionHint('Ouagadougou')).toBe('Section de Ouaga');
    expect(sectionHint('')).toBe('');
  });
});

describe('salutation de l’accueil', () => {
  it('colle l’icône au prénom, court ou long, dans un bloc insécable', () => {
    for (const name of ['Al', 'Maximilien-Emmanuel']) {
      const { container, unmount } = render(<HomeTitle greeting="Bonsoir" firstName={name} hour={21} />);
      const end = container.querySelector('.hm-title-end');
      expect(container.querySelector('.hm-title').textContent).toBe(`Bonsoir, ${name}`);
      expect(end.textContent).toBe(name);
      expect(end.lastElementChild.classList.contains('hm-day-icon')).toBe(true);
      unmount();
    }
  });
  it('sans prénom, l’icône suit la salutation', () => {
    const { container } = render(<HomeTitle greeting="Bonjour" firstName="" hour={9} />);
    expect(container.querySelector('.hm-title-end').textContent).toBe('Bonjour');
  });
  it('la nuit, une lune ronde (disque et cratères), plus de croissant pointu', () => {
    expect(isNightHour(21)).toBe(true); expect(isNightHour(4)).toBe(true); expect(isNightHour(12)).toBe(false);
    const { container } = render(<HomeTitle greeting="Bonsoir" firstName="Awa" hour={22} />);
    const icon = container.querySelector('.hm-day-icon.is-night');
    expect(icon).not.toBeNull();
    expect(icon.querySelectorAll('circle').length).toBeGreaterThanOrEqual(5);
  });
});
