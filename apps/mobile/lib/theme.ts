import tokens from '../../../design-system/tokens.json';

export const colors = Object.fromEntries(
  tokens.color.tokens.map(({ name, value }) => [name, value.light]),
);

export const spacing = Object.fromEntries(
  tokens.spacing.tokens.map(({ name, value }) => [name, Number.parseFloat(value)]),
);

export const typeSizes = Object.fromEntries(
  tokens.type.groups.flatMap(({ styles }) =>
    styles.map(({ name, fontSize }) => [name, Number.parseFloat(fontSize)]),
  ),
);

export const fieldRadius = Number.parseFloat(
  tokens.radius.tokens.find(({ name }) => name === 'radius-lg')!.value,
);

export const cardRadius = Number.parseFloat(
  tokens.radius.tokens.find(({ name }) => name === 'radius-2xl')!.value,
);

export const pillRadius = Number.parseFloat(
  tokens.radius.tokens.find(({ name }) => name === 'radius-full')!.value,
);
