// Keep ids in sync with server/src/utils/sports.js
export const SPORTS = [
  { id: 'cricket', name: 'Cricket', category: 'field', short: 'Cr', surface: 'pitch', a: '#155238', b: '#05140C' },
  { id: 'football', name: 'Football', category: 'field', short: 'Fb', surface: 'field', a: '#1A5A34', b: '#06170D' },
  { id: 'kabaddi', name: 'Kabaddi', category: 'field', short: 'Kb', surface: 'mat', a: '#6A3814', b: '#1B0D04' },
  { id: 'badminton', name: 'Badminton', category: 'court', short: 'Bd', surface: 'court', a: '#0F4D57', b: '#041519' },
  { id: 'basketball', name: 'Basketball', category: 'court', short: 'Bb', surface: 'court', a: '#7A3612', b: '#1F0C03' },
  { id: 'tennis', name: 'Tennis', category: 'court', short: 'Tn', surface: 'court', a: '#1E4C80', b: '#07142A' },
  { id: 'volleyball', name: 'Volleyball', category: 'court', short: 'Vb', surface: 'court', a: '#6E5718', b: '#1C1605' },
  { id: 'table-tennis', name: 'Table Tennis', category: 'court', short: 'TT', surface: 'court', a: '#174B6E', b: '#05141F' },
  { id: 'pickleball', name: 'Pickleball', category: 'court', short: 'Pb', surface: 'court', a: '#345A1C', b: '#0C1706' },
  { id: 'running', name: 'Running', category: 'move', short: 'Rn', surface: 'track', a: '#702A1F', b: '#1C0806' },
  { id: 'fitness', name: 'Fitness', category: 'move', short: 'Ft', surface: 'mat', a: '#3A3D36', b: '#0B0C0A' },
  { id: 'swimming', name: 'Swimming', category: 'move', short: 'Sw', surface: 'pool', a: '#0E5274', b: '#03141E' },
  { id: 'valorant', name: 'Valorant', category: 'esports', short: 'Vl', surface: 'arena', a: '#6A1B40', b: '#16040C' },
  { id: 'bgmi', name: 'BGMI', category: 'esports', short: 'BG', surface: 'arena', a: '#5E4A12', b: '#171204' },
  { id: 'ea-fc', name: 'EA FC', category: 'esports', short: 'FC', surface: 'arena', a: '#174D70', b: '#04131D' },
  { id: 'cs2', name: 'Counter-Strike 2', category: 'esports', short: 'CS', surface: 'arena', a: '#5A3B18', b: '#160E05' },
  { id: 'chess', name: 'Chess', category: 'board', short: 'Ch', surface: 'board', a: '#34362F', b: '#0A0B09' },
  { id: 'carrom', name: 'Carrom', category: 'board', short: 'Ca', surface: 'board', a: '#6B4219', b: '#1A1005' },
];

export const CATEGORIES = [
  { id: 'field', name: 'Field sports' },
  { id: 'court', name: 'Court sports' },
  { id: 'move', name: 'Run, swim, train' },
  { id: 'esports', name: 'PC & console' },
  { id: 'board', name: 'Board games' },
];

const byId = Object.fromEntries(SPORTS.map((s) => [s.id, s]));
export const sportOf = (id) => byId[id] || { id, name: id, short: (id || '?').slice(0, 2), surface: 'field', a: '#2A2D27', b: '#0A0B09' };

export const REACTIONS = ['🔥', '🙌', '⚡', '👀', '😂'];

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

export const SKILLS = [
  { id: 'any', name: 'Any level' },
  { id: 'beginner', name: 'Beginner' },
  { id: 'intermediate', name: 'Intermediate' },
  { id: 'advanced', name: 'Advanced' },
];
export const skillName = (id) => SKILLS.find((s) => s.id === id)?.name || 'Any level';

export const KUDOS = [
  { id: 'good_sport', name: 'Good sport', icon: '🤝' },
  { id: 'skilled', name: 'Skilled', icon: '🎯' },
  { id: 'on_time', name: 'On time', icon: '⏱️' },
  { id: 'great_host', name: 'Great host', icon: '⭐' },
];

export const CLUB_TYPES = {
  turf: 'Turf',
  court: 'Courts',
  ground: 'Ground',
  gaming_lounge: 'Gaming lounge',
  academy: 'Academy',
  gym: 'Gym',
  board_cafe: 'Board café',
  pool: 'Pool',
};

export const GOALS = [
  { id: 'Build stamina', hint: 'Run longer, tire less' },
  { id: 'Get stronger', hint: 'Build muscle and power' },
  { id: 'Play weekly', hint: 'Stay consistent, have fun' },
  { id: 'Improve skills', hint: 'Level up your game' },
  { id: 'Meet people', hint: 'Find a regular crew' },
];
