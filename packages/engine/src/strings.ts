/** Every name a player sees for the game and its cards. Rename things here, nowhere else. */
export const STRINGS = {
  title: 'Pirate Lord',
  suits: {
    parrot: 'Parrot',
    map: 'Map',
    chest: 'Treasure Chest',
    jolly: 'Jolly Roger',
  },
  specials: {
    escape: { name: 'Escape', help: 'Never wins' },
    pirate: { name: 'Pirate', help: 'Beats every number' },
    tigress: { name: 'Tigress', help: 'Pirate or Escape' },
    lord: { name: 'Pirate Lord', help: 'Beats everything' },
  },
  ghost: 'The Ghost',
} as const;
