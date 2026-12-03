export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
// '' / whitespace -> NaN so required-field checks stay simple
export const toNumber = (str) => (String(str ?? '').trim() === '' ? NaN : Number(str))
