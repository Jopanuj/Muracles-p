import { APOSTOLIC_SAINTS } from './apostolic.js';
import { EARLY_CHURCH_SAINTS } from './early-church.js';
import { MEDIEVAL_SAINTS } from './medieval.js';
import { EARLY_MODERN_SAINTS } from './early-modern.js';
import { MODERN_SAINTS } from './modern.js';
import { EXTRA_EARLY_SAINTS } from './extra-early.js';
import { EXTRA_MODERN_SAINTS } from './extra-modern.js';
import { SAINT_MEDIA, MIRACLE_MEDIA } from './media.js';

export const ERAS = [
  { id: 'all', label: 'All Eras', numeral: 'ALL', span: '1st – 21st c.' },
  { id: 'apostolic', label: 'Apostolic & Biblical', numeral: 'I', span: '1st century' },
  { id: 'early', label: 'Early Church', numeral: 'II', span: '2nd – 5th c.' },
  { id: 'medieval', label: 'Medieval', numeral: 'III', span: '6th – 15th c.' },
  { id: 'early-modern', label: 'Early Modern', numeral: 'IV', span: '16th – 18th c.' },
  { id: 'modern', label: 'Modern & Contemporary', numeral: 'V', span: '19th – 21st c.' }
];

export const REGIONS = [
  'All Regions',
  'Europe',
  'Middle East & Africa',
  'Asia & India',
  'Americas'
];

export const MIRACLE_CATEGORIES = [
  { id: 'all', label: 'All Types', desc: 'Browse every documented miracle and spiritual sign.' },
  { id: 'healing', label: 'Healings & Cures', desc: 'Biblical, historical, and medically reviewed recoveries attributed to intercession.' },
  { id: 'apparition', label: 'Apparitions & Visions', desc: 'Approved Marian apparitions, visions of Christ, and angelic guidance.' },
  { id: 'eucharistic', label: 'Eucharistic', desc: 'Signs honoring the Real Presence of Christ in the Blessed Sacrament.' },
  { id: 'martyrdom', label: 'Martyrdom & Witness', desc: 'Serene endurance, forgiveness, and luminous grace during persecution.' },
  { id: 'provision', label: 'Provision & Nature', desc: 'Multiplying bread, answered storms, springs, and harmony with creation.' },
  { id: 'mystical', label: 'Mystical & Stigmata', desc: 'Stigmata, levitation, inner illumination, and contemplative union.' },
  { id: 'incorruption', label: 'Incorruption & Relics', desc: 'Remarkably preserved remains and enduring pilgrimage shrines.' }
];

// Link specific miracle artwork / real shrine photographs to corresponding saints
const SAINT_EXTRA_GALLERY = {
  'mary-mother-of-god': ['cana', 'guadalupe-tilma', 'lourdes-grotto', 'fatima'],
  'matthew': ['calling-matthew'],
  'thomas-the-apostle': ['doubting-thomas'],
  'paul': ['damascus'],
  'peter': ['st-peters'],
  'james-the-greater': ['santiago'],
  'benedict-of-nursia': ['monte-cassino'],
  'francis-of-assisi': ['stigmata-francis', 'assisi-basilica'],
  'anthony-of-padua': ['padua-basilica'],
  'francis-xavier': ['bom-jesus-goa'],
  'teresa-of-avila': ['ecstasy-teresa'],
  'juan-diego': ['guadalupe-tilma'],
  'devasahayam-pillai': ['kottar'],
  'bernadette-soubirous': ['lourdes-grotto'],
  'faustina-kowalska': ['divine-mercy'],
  'alphonsa': ['bharananganam'],
  'carlo-acutis': ['assisi-basilica']
};

const RAW_SAINTS = [
  ...APOSTOLIC_SAINTS,
  ...EARLY_CHURCH_SAINTS,
  ...MEDIEVAL_SAINTS,
  ...EARLY_MODERN_SAINTS,
  ...MODERN_SAINTS,
  ...EXTRA_EARLY_SAINTS,
  ...EXTRA_MODERN_SAINTS
];

export const SAINTS = RAW_SAINTS.map((saint) => {
  const media = SAINT_MEDIA[saint.id] || {};
  const extraKeys = SAINT_EXTRA_GALLERY[saint.id] || [];
  const gallery = extraKeys
    .map((key) => {
      const item = MIRACLE_MEDIA[key];
      return item && item.thumb ? { id: key, ...item } : null;
    })
    .filter(Boolean);

  return {
    ...saint,
    image: media.thumb || null,
    imageFile: media.imageFile || null,
    imageCaption: media.caption || '',
    commonsUrl: media.commonsUrl || null,
    sourceUrl: media.sourceUrl || `https://en.wikipedia.org/wiki/${encodeURIComponent(saint.name.replace(/^St\.\s+/, '').replace(/\s+/g, '_'))}`,
    sourceTitle: media.sourceTitle || saint.fullName,
    gallery
  };
});

export const MIRACLE_SPOTLIGHTS = [
  {
    id: 'cana',
    title: 'The Wedding at Cana',
    saintId: 'mary-mother-of-god',
    saintName: 'St. Mary',
    year: 'c. AD 28',
    category: 'Biblical Sign',
    explanation: 'Painted by Paolo Veronese (1563, Louvre Museum). Mary’s quiet words—“Do whatever he tells you”—frame Christ’s first miracle as a gesture of attentive care and abundant joy.',
    mediaKey: 'cana'
  },
  {
    id: 'calling-matthew',
    title: 'The Calling of St. Matthew',
    saintId: 'matthew',
    saintName: 'St. Matthew',
    year: 'c. AD 28',
    category: 'Conversion',
    explanation: 'Caravaggio’s masterpiece (1599–1600, Rome). A beam of natural window light slices across a dark counting table—illustrating how mercy sees beyond past compromise.',
    mediaKey: 'calling-matthew'
  },
  {
    id: 'doubting-thomas',
    title: 'The Incredulity of St. Thomas',
    saintId: 'thomas-the-apostle',
    saintName: 'St. Thomas',
    year: 'c. AD 30–33',
    category: 'Resurrection Witness',
    explanation: 'Caravaggio (c. 1601–1602, Potsdam). Christ welcomes honest questioning gently, transforming doubt into the New Testament’s highest confession: “My Lord and my God!”',
    mediaKey: 'doubting-thomas'
  },
  {
    id: 'damascus',
    title: 'Conversion on the Way to Damascus',
    saintId: 'paul',
    saintName: 'St. Paul',
    year: 'c. AD 34',
    category: 'Apparition',
    explanation: 'Caravaggio (1601, Santa Maria del Popolo, Rome). Blinding grace knocks Saul from certainty into humility, launching Christianity’s global mission.',
    mediaKey: 'damascus'
  },
  {
    id: 'stigmata-francis',
    title: 'St. Francis Receiving the Stigmata',
    saintId: 'francis-of-assisi',
    saintName: 'St. Francis of Assisi',
    year: '1224',
    category: 'Mystical Sign',
    explanation: 'Attributed to Jan van Eyck (c. 1430–1432, Turin). Documents humanity’s earliest widely attested stigmata at Mount La Verna—signifying union with Christ’s compassion.',
    mediaKey: 'stigmata-francis'
  },
  {
    id: 'guadalupe-tilma',
    title: 'Tilma of Our Lady of Guadalupe',
    saintId: 'juan-diego',
    saintName: 'St. Juan Diego',
    year: '1531',
    category: 'Apparition',
    explanation: 'Original agave-fiber cloak venerated in Mexico City. Nearly 500 years later, the fragile cactus cloth displays an image encoded with Nahuatl royal and maternal symbols.',
    mediaKey: 'guadalupe-tilma'
  },
  {
    id: 'bom-jesus-goa',
    title: 'Basilica of Bom Jesus, Old Goa',
    saintId: 'francis-xavier',
    saintName: 'St. Francis Xavier',
    year: '1554 – Present',
    category: 'Relic Shrine',
    explanation: 'UNESCO World Heritage basilica in Goa, India housing the remarkably preserved relics of St. Francis Xavier in a silver casket drawn out for solemn exposition every decade.',
    mediaKey: 'bom-jesus-goa'
  },
  {
    id: 'ecstasy-teresa',
    title: 'Ecstasy of St. Teresa (Transverberation)',
    saintId: 'teresa-of-avila',
    saintName: 'St. Teresa of Ávila',
    year: 'c. 1559',
    category: 'Mystical Vision',
    explanation: 'Gian Lorenzo Bernini’s sculpted marble altar (1647–1652, Rome) visualizing Teresa’s account of divine love consuming fear like a gentle flame-tipped arrow.',
    mediaKey: 'ecstasy-teresa'
  },
  {
    id: 'kottar',
    title: 'Cathedral of St. Francis Xavier, Kottar',
    saintId: 'devasahayam-pillai',
    saintName: 'St. Devasahayam Pillai',
    year: '1752 – Present',
    category: 'Indian Martyr Shrine',
    explanation: 'Historic cathedral in Nagercoil, Tamil Nadu holding the tomb of India’s first canonized layman saint—celebrated across languages and communities every January 14.',
    mediaKey: 'kottar'
  },
  {
    id: 'lourdes-grotto',
    title: 'Sanctuary & Grotto of Lourdes',
    saintId: 'bernadette-soubirous',
    saintName: 'St. Bernadette Soubirous',
    year: '1858 – Present',
    category: 'Healing Shrine',
    explanation: 'Real photograph of the Pyrenees sanctuary where over 7,000 unexplained recoveries have been logged and 70+ officially declared miraculous by independent medical review.',
    mediaKey: 'lourdes-grotto'
  },
  {
    id: 'bharananganam',
    title: 'Shrine of St. Alphonsa, Bharananganam',
    saintId: 'alphonsa',
    saintName: 'St. Alphonsa',
    year: '1946 – Present',
    category: 'Indian Pilgrimage Shrine',
    explanation: 'St. Mary’s Forane Church in Kerala, India—pilgrimage heart of St. Alphonsa, India’s first woman saint, welcoming millions seeking quiet peace and healing.',
    mediaKey: 'bharananganam'
  },
  {
    id: 'divine-mercy',
    title: 'The Divine Mercy Image',
    saintId: 'faustina-kowalska',
    saintName: 'St. Faustina Kowalska',
    year: '1934',
    category: 'Devotional Vision',
    explanation: 'Original Vilnius painting by Eugeniusz Kazimirowski under St. Faustina’s guidance: pale and red rays symbolize baptismal grace and Eucharistic mercy.',
    mediaKey: 'divine-mercy'
  }
].map((spot) => {
  const m = MIRACLE_MEDIA[spot.mediaKey] || {};
  return {
    ...spot,
    image: m.thumb || null,
    commonsUrl: m.commonsUrl || null,
    sourceUrl: m.sourceUrl || null,
    sourceTitle: m.sourceTitle || spot.title
  };
});

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const MIRACLE_MEDIA_MAP = MIRACLE_MEDIA;
