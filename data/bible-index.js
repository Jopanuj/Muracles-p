// Complete 73-Book Catholic Bible Index (46 Old Testament + 27 New Testament)
// `nr` maps directly to api.getbible.net/v2/douayrheims/{nr}/{chapter}.json (all 73 Catholic books verified!)
// `webName` maps to bible-api.com/{webName}+{chapter}?translation=web

export const CATHOLIC_BIBLE_BOOKS = [
  // Old Testament — Pentateuch (5)
  { nr: 1, name: 'Genesis', webName: 'genesis', testament: 'OT', group: 'Pentateuch', chapters: 50, summary: 'Creation, humanity’s story, Noah, Abraham, Isaac, Jacob, and Joseph.' },
  { nr: 2, name: 'Exodus', webName: 'exodus', testament: 'OT', group: 'Pentateuch', chapters: 40, summary: 'Liberation from Egypt, Passover, Mount Sinai, and the Ten Commandments.' },
  { nr: 3, name: 'Leviticus', webName: 'leviticus', testament: 'OT', group: 'Pentateuch', chapters: 27, summary: 'Worship, holiness, atonement, and loving one’s neighbor as oneself.' },
  { nr: 4, name: 'Numbers', webName: 'numbers', testament: 'OT', group: 'Pentateuch', chapters: 36, summary: 'Israel’s forty-year wilderness journey of trust, struggle, and guidance.' },
  { nr: 5, name: 'Deuteronomy', webName: 'deuteronomy', testament: 'OT', group: 'Pentateuch', chapters: 34, summary: 'Moses’ farewell covenant call: love God with all your heart, soul, and strength.' },

  // Old Testament — Historical Books (16, incl. Tobit, Judith, 1–2 Maccabees)
  { nr: 6, name: 'Joshua', webName: 'joshua', testament: 'OT', group: 'Historical', chapters: 24, summary: 'Entering the Promised Land and renewing Israel’s covenant.' },
  { nr: 7, name: 'Judges', webName: 'judges', testament: 'OT', group: 'Historical', chapters: 21, summary: 'Cycles of crisis and rescue through leaders like Deborah, Gideon, and Samson.' },
  { nr: 8, name: 'Ruth', webName: 'ruth', testament: 'OT', group: 'Historical', chapters: 4, summary: 'A luminous story of cross-border loyalty, kindness, and King David’s ancestry.' },
  { nr: 9, name: '1 Samuel', webName: '1samuel', testament: 'OT', group: 'Historical', chapters: 31, summary: 'Prophet Samuel, King Saul, and the anointing of young shepherd David.' },
  { nr: 10, name: '2 Samuel', webName: '2samuel', testament: 'OT', group: 'Historical', chapters: 24, summary: 'David’s reign in Jerusalem, human failings, repentance, and God’s promise.' },
  { nr: 11, name: '1 Kings', webName: '1kings', testament: 'OT', group: 'Historical', chapters: 22, summary: 'Solomon’s wisdom and Temple, division of the kingdom, and prophet Elijah.' },
  { nr: 12, name: '2 Kings', webName: '2kings', testament: 'OT', group: 'Historical', chapters: 25, summary: 'Elisha’s miracles, Israel’s prophets, and the journey into Babylonian exile.' },
  { nr: 13, name: '1 Chronicles', webName: '1chronicles', testament: 'OT', group: 'Historical', chapters: 29, summary: 'Genealogies and David’s preparations for liturgical worship.' },
  { nr: 14, name: '2 Chronicles', webName: '2chronicles', testament: 'OT', group: 'Historical', chapters: 36, summary: 'Solomon’s Temple dedication and the history of Judah’s kings.' },
  { nr: 15, name: 'Ezra', webName: 'ezra', testament: 'OT', group: 'Historical', chapters: 10, summary: 'Returning from exile to rebuild Jerusalem’s Temple and community.' },
  { nr: 16, name: 'Nehemiah', webName: 'nehemiah', testament: 'OT', group: 'Historical', chapters: 13, summary: 'Rebuilding Jerusalem’s walls with courage, prayer, and social justice.' },
  { nr: 69, name: 'Tobit', webName: 'tobit', testament: 'OT', group: 'Historical', deuterocanon: true, chapters: 14, summary: 'Deuterocanonical story of Archangel Raphael, faithful marriage, almsgiving, and healing.' },
  { nr: 70, name: 'Judith', webName: 'judith', testament: 'OT', group: 'Historical', deuterocanon: true, chapters: 16, summary: 'Deuterocanonical tale of a brave widow trusting God to save her besieged town.' },
  { nr: 17, name: 'Esther', webName: 'esther', testament: 'OT', group: 'Historical', chapters: 10, summary: 'Queen Esther’s courage saving her people "for such a time as this."' },
  { nr: 80, name: '1 Maccabees', webName: '1maccabees', testament: 'OT', group: 'Historical', deuterocanon: true, chapters: 16, summary: 'Deuterocanonical chronicle of religious freedom and the rededication of the Temple.' },
  { nr: 81, name: '2 Maccabees', webName: '2maccabees', testament: 'OT', group: 'Historical', deuterocanon: true, chapters: 15, summary: 'Deuterocanonical witness of faithful martyrs and prayer for the departed.' },

  // Old Testament — Wisdom & Poetry (7, incl. Wisdom & Sirach)
  { nr: 18, name: 'Job', webName: 'job', testament: 'OT', group: 'Wisdom & Poetry', chapters: 42, summary: 'Poetic wrestling with innocent suffering, honesty, and awe before the Creator.' },
  { nr: 19, name: 'Psalms', webName: 'psalms', testament: 'OT', group: 'Wisdom & Poetry', chapters: 150, summary: 'The 150 songs of praise, lament, gratitude, and quiet trust.' },
  { nr: 20, name: 'Proverbs', webName: 'proverbs', testament: 'OT', group: 'Wisdom & Poetry', chapters: 31, summary: 'Timeless practical wisdom on friendship, speech, fairness, and daily choices.' },
  { nr: 21, name: 'Ecclesiastes', webName: 'ecclesiastes', testament: 'OT', group: 'Wisdom & Poetry', chapters: 12, summary: 'Reflective meditation on fleeting time, joy, and "a time for everything."' },
  { nr: 22, name: 'Song of Songs', webName: 'songofsolomon', testament: 'OT', group: 'Wisdom & Poetry', chapters: 8, summary: 'Lyrical love poetry celebrating tenderness, longing, and God’s covenant affection.' },
  { nr: 73, name: 'Wisdom', webName: 'wisdom', testament: 'OT', group: 'Wisdom & Poetry', deuterocanon: true, chapters: 19, summary: 'Deuterocanonical hymn to Lady Wisdom and the eternal destiny of the righteous.' },
  { nr: 74, name: 'Sirach (Ecclesiasticus)', webName: 'sirach', testament: 'OT', group: 'Wisdom & Poetry', deuterocanon: true, chapters: 51, summary: 'Deuterocanonical guide to humility, friendship, patience, and reverence.' },

  // Old Testament — Prophets (18, incl. Baruch)
  { nr: 23, name: 'Isaiah', webName: 'isaiah', testament: 'OT', group: 'Prophets', chapters: 66, summary: 'Soaring visions of Emmanuel, justice, comfort, and the Suffering Servant.' },
  { nr: 24, name: 'Jeremiah', webName: 'jeremiah', testament: 'OT', group: 'Prophets', chapters: 52, summary: 'The tender, courageous prophet promising a new covenant written on the heart.' },
  { nr: 25, name: 'Lamentations', webName: 'lamentations', testament: 'OT', group: 'Prophets', chapters: 5, summary: 'Raw poetry of grief holding fast to God’s mercies "new every morning."' },
  { nr: 75, name: 'Baruch', webName: 'baruch', testament: 'OT', group: 'Prophets', deuterocanon: true, chapters: 6, summary: 'Deuterocanonical letter of comfort, repentance, and wisdom during exile.' },
  { nr: 26, name: 'Ezekiel', webName: 'ezekiel', testament: 'OT', group: 'Prophets', chapters: 48, summary: 'Visions of dry bones returning to life and living water flowing from the Temple.' },
  { nr: 27, name: 'Daniel', webName: 'daniel', testament: 'OT', group: 'Prophets', chapters: 12, summary: 'Steadfast fidelity in Babylon, the fiery furnace, and lions’ den.' },
  { nr: 28, name: 'Hosea', webName: 'hosea', testament: 'OT', group: 'Prophets', chapters: 14, summary: 'God’s unfailing mercy pictured as faithful, restoring love.' },
  { nr: 29, name: 'Joel', webName: 'joel', testament: 'OT', group: 'Prophets', chapters: 3, summary: 'Promise of the Spirit poured out generously upon all people.' },
  { nr: 30, name: 'Amos', webName: 'amos', testament: 'OT', group: 'Prophets', chapters: 9, summary: 'Thunderous call: "Let justice roll down like waters."' },
  { nr: 31, name: 'Obadiah', webName: 'obadiah', testament: 'OT', group: 'Prophets', chapters: 1, summary: 'Brief prophecy affirming accountability and solidarity.' },
  { nr: 32, name: 'Jonah', webName: 'jonah', testament: 'OT', group: 'Prophets', chapters: 4, summary: 'Reluctant prophet discovering God’s mercy reaches far beyond borders.' },
  { nr: 33, name: 'Micah', webName: 'micah', testament: 'OT', group: 'Prophets', chapters: 7, summary: 'Bethlehem’s promise: "Do justice, love kindness, and walk humbly with God."' },
  { nr: 34, name: 'Nahum', webName: 'nahum', testament: 'OT', group: 'Prophets', chapters: 3, summary: 'Hope that oppressive violence will not endure forever.' },
  { nr: 35, name: 'Habakkuk', webName: 'habakkuk', testament: 'OT', group: 'Prophets', chapters: 3, summary: 'Honest dialogue turning worry into trust: "The righteous live by faith."' },
  { nr: 36, name: 'Zephaniah', webName: 'zephaniah', testament: 'OT', group: 'Prophets', chapters: 3, summary: 'Promise of joy: God rejoices over his humble people with singing.' },
  { nr: 37, name: 'Haggai', webName: 'haggai', testament: 'OT', group: 'Prophets', chapters: 2, summary: 'Encouragement to rebuild hope and worship with renewed heart.' },
  { nr: 38, name: 'Zechariah', webName: 'zechariah', testament: 'OT', group: 'Prophets', chapters: 14, summary: 'Visions of a humble king entering Jerusalem bringing peace.' },
  { nr: 39, name: 'Malachi', webName: 'malachi', testament: 'OT', group: 'Prophets', chapters: 4, summary: 'Final Old Testament hope of the rising "sun of righteousness with healing."' },

  // New Testament — Gospels & Acts (5)
  { nr: 40, name: 'Matthew', webName: 'matthew', testament: 'NT', group: 'Gospels', chapters: 28, summary: 'Sermon on the Mount, Beatitudes, parables, and the Great Commission.' },
  { nr: 41, name: 'Mark', webName: 'mark', testament: 'NT', group: 'Gospels', chapters: 16, summary: 'Fast-paced, vivid witness of Jesus’ miracles, compassion, and Cross.' },
  { nr: 42, name: 'Luke', webName: 'luke', testament: 'NT', group: 'Gospels', chapters: 24, summary: 'Gospel of Mercy: Annunciation, Magnificat, Good Samaritan, and Prodigal Son.' },
  { nr: 43, name: 'John', webName: 'john', testament: 'NT', group: 'Gospels', chapters: 21, summary: 'Soaring portrait of the Word made flesh, seven signs, and enduring love.' },
  { nr: 44, name: 'Acts of the Apostles', webName: 'acts', testament: 'NT', group: 'Acts', chapters: 28, summary: 'Pentecost, Stephen, Peter, and Paul carrying the Gospel across nations.' },

  // New Testament — Letters & Revelation (22)
  { nr: 45, name: 'Romans', webName: 'romans', testament: 'NT', group: 'Pauline Letters', chapters: 16, summary: 'Paul’s grand symphony on grace, mercy, and nothing separating us from God’s love.' },
  { nr: 46, name: '1 Corinthians', webName: '1corinthians', testament: 'NT', group: 'Pauline Letters', chapters: 16, summary: 'Unity in diversity, the Eucharist, Resurrection, and the Hymn to Love (ch. 13).' },
  { nr: 47, name: '2 Corinthians', webName: '2corinthians', testament: 'NT', group: 'Pauline Letters', chapters: 13, summary: 'Strength perfected in weakness and ministry of reconciliation.' },
  { nr: 48, name: 'Galatians', webName: 'galatians', testament: 'NT', group: 'Pauline Letters', chapters: 6, summary: 'Christian freedom and the fruits of the Spirit: love, joy, peace, patience.' },
  { nr: 49, name: 'Ephesians', webName: 'ephesians', testament: 'NT', group: 'Pauline Letters', chapters: 6, summary: 'One family united in Christ across every dividing wall.' },
  { nr: 50, name: 'Philippians', webName: 'philippians', testament: 'NT', group: 'Pauline Letters', chapters: 4, summary: 'Radiant letter of joy from prison: "Rejoice in the Lord always!"' },
  { nr: 51, name: 'Colossians', webName: 'colossians', testament: 'NT', group: 'Pauline Letters', chapters: 4, summary: 'Cosmic hymn to Christ holding all creation together in peace.' },
  { nr: 52, name: '1 Thessalonians', webName: '1thessalonians', testament: 'NT', group: 'Pauline Letters', chapters: 5, summary: 'Earliest Christian letter: pray continually and encourage one another.' },
  { nr: 53, name: '2 Thessalonians', webName: '2thessalonians', testament: 'NT', group: 'Pauline Letters', chapters: 3, summary: 'Steadiness, honest daily work, and steadfast hope.' },
  { nr: 54, name: '1 Timothy', webName: '1timothy', testament: 'NT', group: 'Pauline Letters', chapters: 6, summary: 'Gentle pastoral leadership, integrity, and caring for widows.' },
  { nr: 55, name: '2 Timothy', webName: '2timothy', testament: 'NT', group: 'Pauline Letters', chapters: 4, summary: 'Paul’s moving final testament: "I have fought the good fight."' },
  { nr: 56, name: 'Titus', webName: 'titus', testament: 'NT', group: 'Pauline Letters', chapters: 3, summary: 'Practicing visible goodness, gentleness, and courtesy.' },
  { nr: 57, name: 'Philemon', webName: 'philemon', testament: 'NT', group: 'Pauline Letters', chapters: 1, summary: 'Brief plea welcoming a runaway slave back "no longer as slave, but as brother."' },
  { nr: 58, name: 'Hebrews', webName: 'hebrews', testament: 'NT', group: 'Letters', chapters: 13, summary: 'Christ’s mercy and the great "cloud of witnesses" encouraging weary runners.' },
  { nr: 59, name: 'James', webName: 'james', testament: 'NT', group: 'Catholic Letters', chapters: 5, summary: 'Faith lived out actively through humble words and caring for the poor.' },
  { nr: 60, name: '1 Peter', webName: '1peter', testament: 'NT', group: 'Catholic Letters', chapters: 5, summary: 'Give a reason for your hope "with gentleness and reverence."' },
  { nr: 61, name: '2 Peter', webName: '2peter', testament: 'NT', group: 'Catholic Letters', chapters: 3, summary: 'Growing steadily in goodness, patience, and knowledge.' },
  { nr: 62, name: '1 John', webName: '1john', testament: 'NT', group: 'Catholic Letters', chapters: 5, summary: 'God is light and love—perfect love casts out fear.' },
  { nr: 63, name: '2 John', webName: '2john', testament: 'NT', group: 'Catholic Letters', chapters: 1, summary: 'Walking faithfully together in truth and mutual love.' },
  { nr: 64, name: '3 John', webName: '3john', testament: 'NT', group: 'Catholic Letters', chapters: 1, summary: 'Brief praise for joyful hospitality toward traveling messengers.' },
  { nr: 65, name: 'Jude', webName: 'jude', testament: 'NT', group: 'Catholic Letters', chapters: 1, summary: 'Keep yourselves anchored in mercy, peace, and steadfast love.' },
  { nr: 66, name: 'Revelation', webName: 'revelation', testament: 'NT', group: 'Prophecy', chapters: 22, summary: 'Pastoral hope that God wipes every tear away and makes all things new.' }
];

export const FEATURED_PASSAGES = [
  { label: 'Creation (Gen 1)', nr: 1, chapter: 1 },
  { label: 'Psalm 23 (Shepherd)', nr: 19, chapter: 23 },
  { label: 'Tobit 12 (Raphael)', nr: 69, chapter: 12 },
  { label: 'Wisdom 3 (Souls in Peace)', nr: 73, chapter: 3 },
  { label: 'Sirach 2 (Trust in Trials)', nr: 74, chapter: 2 },
  { label: 'Beatitudes (Mt 5)', nr: 40, chapter: 5 },
  { label: 'Magnificat (Lk 1)', nr: 42, chapter: 1 },
  { label: 'Nativity (Lk 2)', nr: 42, chapter: 2 },
  { label: 'Word Made Flesh (Jn 1)', nr: 43, chapter: 1 },
  { label: 'Hymn to Love (1 Cor 13)', nr: 46, chapter: 13 }
];
