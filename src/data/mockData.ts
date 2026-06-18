export interface TuneDNA {
  energy: number;
  emotion: number;
  danceability: number;
  complexity: number;
  tempo: number;
  instrumentDensity: number;
  instrumentalness: number; // New metric for bifurcation
  instruments: {
    drums: number;
    bass: number;
    synth: number;
    strings: number;
    guitar: number;
    vocals: number;
    piano: number;
    horns: number;
    percussion: number;
  };
  emotions: {
    joy: number;
    sadness: number;
    anger: number;
    nostalgia: number;
    tension: number;
    chill: number;
    euphoria: number;
    mystery: number;
  };
}

export interface QualitativeInsight {
  label: string;
  score: number;
}

export interface Pattern {
  name: string;
  songs: string[]; // IDs of songs in this pattern
}

export interface SimilarityEdge {
  id: string;
  score: number;
  sharedTraits: string[];
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  artwork: string;
  tuneDNA: TuneDNA;
  cluster: string;
  positionX: number;
  positionY: number;
  positionZ: number;
  similarity: SimilarityEdge[];
  insights: QualitativeInsight[];
  patternName: string;
  oppositeId?: string; // ID of a song with opposite traits
  color: string;
  humanId: string;
  machineId: string;
  durationMs: number; // Simulated duration
  audioUrl: string; // Real audio source
}

export interface UserProfile {
  id: string;
  name: string;
  listenerDNA: TuneDNA;
  preferences: string[];
}

const CLUSTERS = [
  'Late-Night Reflection',
  'Neon Ridge',
  'Morning Momentum',
  'Atmospheric Drift',
  'High-Energy Core',
  'Acoustic Warmth',
  'Indie Melancholy'
];

const PATTERNS = [
  'Emotional Isolation',
  'Driving at 2AM',
  'Hyper-Focused Work',
  'Sunday Morning Coffee',
  'Pre-Workout Adrenaline',
  'Cinematic Escapism'
];


const INSIGHT_LABELS = [
  'Emotional Resonance',
  'Atmospheric Match',
  'Late-Night Correlation',
  'Vocal Preference',
  'Rhythmic Affinity',
  'Acoustic Purity',
  'Synthesizer Dominance'
];

const ARTISTS = Array.from({ length: 50 }, (_, i) => `Artist ${i + 1}`);

function randomInRange(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export function generateTuneDNA(): TuneDNA {
  return {
    energy: Math.floor(randomInRange(10, 99)),
    emotion: Math.floor(randomInRange(10, 99)),
    danceability: Math.floor(randomInRange(10, 99)),
    complexity: Math.floor(randomInRange(10, 99)),
    tempo: Math.floor(randomInRange(10, 99)),
    instrumentDensity: Math.floor(randomInRange(10, 99)),
    instrumentalness: Math.floor(randomInRange(0, 100)),
    instruments: {
      drums: Math.floor(randomInRange(0, 99)),
      bass: Math.floor(randomInRange(0, 99)),
      synth: Math.floor(randomInRange(0, 99)),
      strings: Math.floor(randomInRange(0, 99)),
      guitar: Math.floor(randomInRange(0, 99)),
      vocals: Math.floor(randomInRange(0, 99)),
      piano: Math.floor(randomInRange(0, 99)),
      horns: Math.floor(randomInRange(0, 99)),
      percussion: Math.floor(randomInRange(0, 99))
    },
    emotions: {
      joy: Math.floor(randomInRange(0, 99)),
      sadness: Math.floor(randomInRange(0, 99)),
      anger: Math.floor(randomInRange(0, 99)),
      nostalgia: Math.floor(randomInRange(0, 99)),
      tension: Math.floor(randomInRange(0, 99)),
      chill: Math.floor(randomInRange(0, 99)),
      euphoria: Math.floor(randomInRange(0, 99)),
      mystery: Math.floor(randomInRange(0, 99))
    }
  };
}

export function calculateSimilarity(dna1: TuneDNA, dna2: TuneDNA): number {
  let diff = 0;
  
  // Weighting matrix to prioritize primary audio features over granular ones
  const weights = {
    energy: 2.0,
    emotion: 1.5,
    danceability: 1.5,
    tempo: 2.0,
    complexity: 1.0,
    instrumentDensity: 0.5,
    instrumentalness: 1.5,
    instruments: 0.2, // Small weight for granular instruments
    emotions: 0.5     // Medium weight for granular emotions
  };

  diff += weights.energy * Math.pow(dna1.energy - dna2.energy, 2);
  diff += weights.emotion * Math.pow(dna1.emotion - dna2.emotion, 2);
  diff += weights.danceability * Math.pow(dna1.danceability - dna2.danceability, 2);
  diff += weights.complexity * Math.pow(dna1.complexity - dna2.complexity, 2);
  diff += weights.tempo * Math.pow(dna1.tempo - dna2.tempo, 2);
  diff += weights.instrumentDensity * Math.pow(dna1.instrumentDensity - dna2.instrumentDensity, 2);
  diff += weights.instrumentalness * Math.pow(dna1.instrumentalness - dna2.instrumentalness, 2);

  Object.keys(dna1.instruments).forEach(k => {
    diff += weights.instruments * Math.pow(dna1.instruments[k as keyof typeof dna1.instruments] - dna2.instruments[k as keyof typeof dna2.instruments], 2);
  });
  Object.keys(dna1.emotions).forEach(k => {
    diff += weights.emotions * Math.pow(dna1.emotions[k as keyof typeof dna1.emotions] - dna2.emotions[k as keyof typeof dna2.emotions], 2);
  });

  return Math.sqrt(diff);
}

function getSharedTraits(dna1: TuneDNA, dna2: TuneDNA): string[] {
  const shared = [];
  if (Math.abs(dna1.emotion - dna2.emotion) < 15) shared.push('Emotional profile');
  if (Math.abs(dna1.tempo - dna2.tempo) < 15) shared.push('Tempo');
  if (Math.abs(dna1.energy - dna2.energy) < 15) shared.push('Energy level');
  if (Math.abs(dna1.instrumentDensity - dna2.instrumentDensity) < 15) shared.push('Production style');
  if (shared.length === 0) shared.push('Vocal similarity');
  return shared;
}

function hslToHex(h: number, s: number, l: number) {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function encodeMachineId(dna: TuneDNA): string {
  const hex = (n: number) => Math.max(0, Math.min(100, Math.floor(n))).toString(16).padStart(2, '0').toUpperCase();
  const i = dna.instruments;
  const e = dna.emotions;
  
  // Exactly 17 factors * 2 chars = 34 chars. With 0x prefix = 36 chars.
  // Structure: [Drums][Bass][Synth][Strings][Guitar][Vocals][Piano][Horns][Percussion][Joy][Sadness][Anger][Nostalgia][Tension][Chill][Euphoria][Mystery]
  return `0x${hex(i.drums)}${hex(i.bass)}${hex(i.synth)}${hex(i.strings)}${hex(i.guitar)}${hex(i.vocals)}${hex(i.piano)}${hex(i.horns)}${hex(i.percussion)}${hex(e.joy)}${hex(e.sadness)}${hex(e.anger)}${hex(e.nostalgia)}${hex(e.tension)}${hex(e.chill)}${hex(e.euphoria)}${hex(e.mystery)}`;
}

export function decodeMachineId(machineId: string): Partial<TuneDNA> {
  const cleanId = machineId.replace('0x', '');
  if (cleanId.length !== 34) throw new Error("Invalid Machine ID format");

  const parse = (index: number) => parseInt(cleanId.substring(index * 2, index * 2 + 2), 16);

  return {
    instruments: {
      drums: parse(0),
      bass: parse(1),
      synth: parse(2),
      strings: parse(3),
      guitar: parse(4),
      vocals: parse(5),
      piano: parse(6),
      horns: parse(7),
      percussion: parse(8)
    },
    emotions: {
      joy: parse(9),
      sadness: parse(10),
      anger: parse(11),
      nostalgia: parse(12),
      tension: parse(13),
      chill: parse(14),
      euphoria: parse(15),
      mystery: parse(16)
    }
  };
}

export function generateHashes(dna: TuneDNA) {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const i = dna.instruments;
  const e = dna.emotions;

  // Human ID (Full 17-Factor Granular Breakdown)
  const humanId = `[I:${pad(i.drums)}.${pad(i.bass)}.${pad(i.synth)}.${pad(i.strings)}.${pad(i.guitar)}.${pad(i.vocals)}.${pad(i.piano)}.${pad(i.horns)}.${pad(i.percussion)}] // [E:${pad(e.joy)}.${pad(e.sadness)}.${pad(e.anger)}.${pad(e.nostalgia)}.${pad(e.tension)}.${pad(e.chill)}.${pad(e.euphoria)}.${pad(e.mystery)}]`;

  // Bidirectional Machine Hash
  const machineId = encodeMachineId(dna);

  return { humanId, machineId };
}

export function generateUniverse(numSongs: number = 500): Song[] {
  const songs: Song[] = [];
  
  // A pool of reliable royalty-free testing tracks
  const audioPool = [
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
    'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3'
  ];
  
  for (let i = 0; i < numSongs; i++) {
    const dna = generateTuneDNA();
    const clusterIndex = Math.floor(Math.random() * CLUSTERS.length);
    const patternIndex = Math.floor(Math.random() * PATTERNS.length);
    
    const posX = (dna.energy - 50) * 2 + randomInRange(-20, 20);
    const posY = (dna.emotion - 50) * 2 + randomInRange(-20, 20);
    
    // Bifurcate on the Z axis based on instrumentalness
    // Instrumentalness > 50 pushes deep into positive Z, < 50 pushes deep into negative Z
    const zBifurcation = dna.instrumentalness > 50 ? 200 : -200;
    const posZ = zBifurcation + (dna.danceability - 50) * 2 + randomInRange(-20, 20);

    const hue = (clusterIndex * (360 / CLUSTERS.length)) + randomInRange(-10, 10);
    const color = hslToHex(hue, 80, 60);

    // Generate 3 qualitative insights
    const shuffledInsights = [...INSIGHT_LABELS].sort(() => 0.5 - Math.random());
    const insights = [
      { label: shuffledInsights[0], score: Math.floor(randomInRange(75, 98)) },
      { label: shuffledInsights[1], score: Math.floor(randomInRange(65, 88)) },
      { label: shuffledInsights[2], score: Math.floor(randomInRange(55, 78)) },
    ].sort((a, b) => b.score - a.score);

    const title = `Track ${Math.floor(Math.random() * 9000) + 1000}`;
    const { humanId, machineId } = generateHashes(dna);

    songs.push({
      id: `song-${i}`,
      title,
      artist: ARTISTS[Math.floor(Math.random() * ARTISTS.length)],
      artwork: `https://picsum.photos/seed/${i + 100}/1200/1200`,
      tuneDNA: dna,
      cluster: CLUSTERS[clusterIndex],
      patternName: PATTERNS[patternIndex],
      positionX: posX,
      positionY: posY,
      positionZ: posZ,
      similarity: [],
      insights,
      color,
      humanId,
      machineId,
      durationMs: Math.floor(randomInRange(150000, 300000)), // 2.5 to 5 minutes fallback
      audioUrl: audioPool[i % audioPool.length]
    });
  }

  // Find similarities, patterns, and opposites
  for (let i = 0; i < songs.length; i++) {
    const distances = [];
    for (let j = 0; j < songs.length; j++) {
      if (i === j) continue;
      const dist = calculateSimilarity(songs[i].tuneDNA, songs[j].tuneDNA);
      distances.push({ id: songs[j].id, dist, dna: songs[j].tuneDNA });
    }
    
    // Sort by most similar
    distances.sort((a, b) => a.dist - b.dist);
    
    // Nearest 30 are "Similar" for deeper exploration
    songs[i].similarity = distances.slice(0, 30).map(d => ({
      id: d.id,
      score: Math.max(0, 100 - Math.floor(d.dist / 3)),
      sharedTraits: getSharedTraits(songs[i].tuneDNA, d.dna)
    }));

    // The furthest is the "Opposite"
    songs[i].oppositeId = distances[distances.length - 1].id;
  }

  return songs;
}

// Generate 500 for better performance with post-processing while looking dense
export const universeData = generateUniverse(500);

export const userProfile: UserProfile = {
  id: 'user-1',
  name: 'AstroListener',
  listenerDNA: generateTuneDNA(),
  preferences: ['Emotional vocals', 'Atmospheric production', 'Moderate tempo', 'Introspective lyrics']
};

export const getPatternSongs = (patternName: string, excludeId: string) => {
  return universeData
    .filter(s => s.patternName === patternName && s.id !== excludeId)
    .slice(0, 3);
};
