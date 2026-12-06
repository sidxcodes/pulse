// Keep ids in sync with client/src/lib/sports.js
export const SPORTS = [
  { id: 'cricket', name: 'Cricket', category: 'field' },
  { id: 'football', name: 'Football', category: 'field' },
  { id: 'kabaddi', name: 'Kabaddi', category: 'field' },
  { id: 'badminton', name: 'Badminton', category: 'court' },
  { id: 'basketball', name: 'Basketball', category: 'court' },
  { id: 'tennis', name: 'Tennis', category: 'court' },
  { id: 'volleyball', name: 'Volleyball', category: 'court' },
  { id: 'table-tennis', name: 'Table Tennis', category: 'court' },
  { id: 'pickleball', name: 'Pickleball', category: 'court' },
  { id: 'running', name: 'Running', category: 'move' },
  { id: 'fitness', name: 'Fitness', category: 'move' },
  { id: 'swimming', name: 'Swimming', category: 'move' },
  { id: 'valorant', name: 'Valorant', category: 'esports' },
  { id: 'bgmi', name: 'BGMI', category: 'esports' },
  { id: 'ea-fc', name: 'EA FC', category: 'esports' },
  { id: 'cs2', name: 'Counter-Strike 2', category: 'esports' },
  { id: 'chess', name: 'Chess', category: 'board' },
  { id: 'carrom', name: 'Carrom', category: 'board' },
];

export const SPORT_IDS = SPORTS.map((s) => s.id);
export const sportName = (id) => SPORTS.find((s) => s.id === id)?.name || id;

export const REACTIONS = ['🔥', '🙌', '⚡', '👀', '😂'];
export const KUDOS_TYPES = ['good_sport', 'skilled', 'on_time', 'great_host'];
export const GAME_TAGS = [
  'Beginner friendly',
  'Competitive',
  'Bring your own gear',
  'Gear provided',
  'Floodlights',
  'Women only',
  'Free entry',
  'Split the cost',
];
