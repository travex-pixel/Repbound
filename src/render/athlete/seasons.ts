// One recurring lakeside edition per calendar month. Colours are shared by
// the stitched kit, the illuminated camp garland and the companion's coat.
const editions = [
  ['Tidal blue', '#85fffa', '#2185dc', '#21458a', '#ffce6c'],
  ['Flamingo', '#ffdfab', '#ff6b89', '#9e305e', '#92f4dc'],
  ['Firefly', '#ecffaf', '#64c655', '#15675e', '#ffed7b'],
  ['Maple', '#ffe282', '#e96627', '#902948', '#ffdc78'],
  ['Mulberry', '#f9c6f9', '#ad68c8', '#552970', '#ffc064'],
  ['Frost', '#ffffff', '#88d5fa', '#48599d', '#ecfcae'],
  ['Midnight', '#aacafa', '#545597', '#242345', '#ffc568'],
  ['Aurora', '#b7ffee', '#22bc9e', '#2a4d8d', '#ffaad1'],
  ['Wildflower', '#ffe0fc', '#ed80bb', '#794298', '#edffc6'],
  ['Solar flare', '#fffaac', '#ffb030', '#ae4028', '#fff8dc'],
  ['Lagoon', '#99ebff', '#41aabc', '#15518a', '#ffac6a'],
  ['Starfall', '#a5faff', '#8571ed', '#443597', '#ffcf65'],
] as const;
export function edition(month: number) {
  const [name, light, main, shadow, trim] = editions[month - 1] ?? editions[0];
  const pattern = ['chevron', 'stripe', 'wings'][month % 3];
  return { name, light, main, shadow, trim, pattern };
}
