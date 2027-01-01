const dark = {
  bg: '#15120F', card: '#201B17', raised: '#2C2520', line: '#3A322B', text: '#F8F1E7', dim: '#B5A899', faint: '#85796D',
  mango: '#FFB02E', onMango: '#201300', red: '#FF7A5C', leaf: '#8CC98A', sky: '#8DB8E8', plum: '#D6A2D8', warnBg: '#3B2418', bar: 'light' as 'light' | 'dark',
};
const light: typeof dark = {
  bg: '#FAF5EC', card: '#FFFFFF', raised: '#F1E8DA', line: '#DDD0BE', text: '#221A12', dim: '#65584A', faint: '#8A7C6C',
  mango: '#F29F05', onMango: '#201300', red: '#C2401F', leaf: '#2F7D3B', sky: '#2C66A8', plum: '#8B468E', warnBg: '#FCE6D8', bar: 'dark',
};
/** Read at render time. The app remounts when the theme changes. */
export let C = dark;
export const setTheme = (t: 'dark' | 'light') => { C = t === 'light' ? light : dark; };
export const HEAD = 'Bricolage-Bold', NUM = 'Bricolage-ExtraBold';
