/* TEAM KITCHEN: the three rooms, the food and the crew. Data only; the rules are in sim.js, the pictures in view.js.
   Every room is cut into sides that need each other: what one side has, the other side has to cook or serve.

   The map: '#' wall  '.' floor  ' ' nothing  '~' a gap you can throw over  '=' counter  'b' chopping board  's' flat-top
   'o' soup pot  'G' the great fire with the big pan  'D' shelf of clean plates  'd' dirty plates come back here
   'W' sink  'w' drying rack  'X' the pass  'x' bin  'e' counter with the fire extinguisher  'l' lever of the bridge
   'g' bridge, down while a lever is held  'A' 'Z' walkways that take turns  'h' hatch, open only when a side has nobody
   '>' '<' belts  capitals below: crates  '1' '2' '3' where the chefs of each side start */
(function (GA) {
  'use strict';
  GA.CRATES = { B: 'bun', P: 'patty', C: 'cheese', L: 'lettuce', T: 'tomato', F: 'fish', R: 'rice', S: 'shrimp', O: 'pepper' };
  /* chop: goes over the board first; grill: goes on the flat-top (as it is, or chopped); pot, pan: what it may go into */
  GA.FOOD = {
    bun: { en: 'bun', es: 'pan' },
    patty: { en: 'patty', es: 'carne', grill: 'raw' },
    cheese: { en: 'cheese', es: 'queso' },
    lettuce: { en: 'lettuce', es: 'lechuga', chop: true },
    tomato: { en: 'tomato', es: 'tomate', chop: true, pot: true },
    fish: { en: 'fish', es: 'pescado', chop: true, grill: 'cut' },
    rice: { en: 'rice', es: 'arroz', pan: true },
    shrimp: { en: 'shrimp', es: 'camarón', chop: true, pan: true },
    pepper: { en: 'pepper', es: 'pimiento', chop: true, pan: true },
    soup: { en: 'soup', es: 'sopa' }
  };
  GA.DISHES = {
    classic: { en: 'Classic burger', es: 'Hamburguesa clásica', on: ['bun', 'patty', 'cheese'], pay: 20 },
    fresh: { en: 'Fresh burger', es: 'Hamburguesa fresca', on: ['bun', 'patty', 'lettuce', 'tomato'], pay: 28 },
    loaded: { en: 'Loaded burger', es: 'Hamburguesa completa', on: ['bun', 'patty', 'cheese', 'lettuce', 'tomato'], pay: 34 },
    catch: { en: 'Harbour burger', es: 'Hamburguesa del puerto', on: ['bun', 'fish', 'lettuce'], pay: 30 },
    bigcatch: { en: 'Captain’s burger', es: 'Hamburguesa del capitán', on: ['bun', 'fish', 'lettuce', 'tomato'], pay: 36 },
    soup: { en: 'Tomato soup', es: 'Sopa de tomate', on: ['soup'], pay: 26 },
    paella: { en: 'Giant paella', es: 'Paella gigante', on: ['rice', 'shrimp', 'shrimp', 'pepper'], pay: 90, big: true }
  };
  GA.LEVELS = [
    { id: 'fair', en: 'Moncho’s Food Fair', es: 'La feria de Moncho', host: 'Moncho',
      line: { en: 'The pantry is on one side, the fire on the other. Nobody makes a burger alone here!', es: 'La despensa está de un lado y el fuego del otro. ¡Aquí nadie hace una hamburguesa solo!' },
      sides: [{ en: 'Pantry', es: 'Despensa' }, { en: 'Fire', es: 'Fuego' }],
      secs: 210, hearts: 5, patience: 75, par: [280, 380, 540, 660, 800, 920, 1020], menu: [['classic', 3], ['fresh', 2], ['loaded', 1]],
      sky: 0xbfe8d8, ground: 0x7ac77a, floorA: '#f2e3ba', floorB: '#b9cdb4', look: 'fair',
      tips: [{ en: 'Put things on the middle counter, or throw them to a friend.', es: 'Pon las cosas en la barra del medio o lánzaselas a un amigo.' },
        { en: 'Flip each patty once, or it burns.', es: 'Voltea cada carne una vez o se quema.' },
        { en: 'Dirty plates come back on the fire side. The sink is in the pantry.', es: 'Los platos sucios vuelven del lado del fuego. El fregadero está en la despensa.' }],
      map: [
        '###################',
        '#LLTTCC=#=ssss==x##',
        '#.......=.........#',
        '#.......=.........#',
        'P..bb...=...==....X',
        'P.......h.........X',
        'B..bb...=...==....X',
        'B..1....=....2....#',
        '#.......=.........#',
        '#x=WWww=#=DD===dd=#',
        '###################'] },
    { id: 'harbour', en: 'Two Decks at the Harbour', es: 'Dos cubiertas en el puerto', host: 'Don Beto',
      line: { en: 'Fish on my deck, bread on yours, and only one bridge. Somebody has to hold that lever!', es: 'El pescado en mi cubierta, el pan en la tuya y un solo puente. ¡Alguien tiene que sostener la palanca!' },
      sides: [{ en: 'Fish deck', es: 'Cubierta del pescado' }, { en: 'Bread deck', es: 'Cubierta del pan' }],
      secs: 260, hearts: 5, par: [160, 240, 400, 540, 680, 800, 920], patience: 100, every: [30, 21, 16.5, 13.5, 11.5, 10, 9], menu: [['catch', 3], ['soup', 2], ['bigcatch', 2]], fire: true, gulls: true,
      sky: 0xcfe8dc, ground: 0x4fa3c7, floorA: '#d9b27c', floorB: '#cda46c', look: 'harbour',
      tips: [{ en: 'Food can fly over the water. Plates cannot.', es: 'La comida puede volar sobre el agua. Los platos no.' },
        { en: 'The bridge is down only while a friend holds a lever.', es: 'El puente baja solo mientras un amigo sostiene la palanca.' },
        { en: 'Gulls steal what lies around. Walk up to them!', es: 'Las gaviotas roban lo que dejas por ahí. ¡Acércate a ellas!' }],
      map: [
        '###########~~~############',
        '#FFFLLL==e#~~~#e=BBBTTT=x#',
        '#.........=~~~=..........#',
        '#.........=~~~=..........#',
        '#..bb.....=~~~=....bb....X',
        '#..bb....l=~~~=....bb....X',
        '#.........gggg...........X',
        '#....1....gggg....2......X',
        '#.........=~~~=l.........#',
        '#..===....=~~~=...===....d',
        '#..===....=~~~=...===....d',
        '#.........=~~~=..........#',
        '#.........=~~~=..........#',
        '#xssss=WWw#~~~#DD=oooo==x#',
        '###########~~~############'] },
    { id: 'final', en: 'The Golden Apron Final', es: 'La final del Golden Apron', host: 'Elena',
      line: { en: 'Three kitchens, one crew. Cook the giant paella together, and bring it to us together.', es: 'Tres cocinas, un solo equipo. Cocinen juntos la paella gigante y tráiganla juntos.' },
      sides: [{ en: 'Pantry', es: 'Despensa' }, { en: 'Fires', es: 'Fuegos' }, { en: 'Service', es: 'Servicio' }],
      secs: 330, hearts: 5, par: [240, 340, 440, 540, 640, 740, 840], patience: 140, every: [42, 31, 25, 21, 18, 16, 14.5], menu: [['loaded', 2], ['classic', 2], ['soup', 2], ['fresh', 1]], fire: true, turns: 24, banquets: 2,
      sky: 0xf7d98a, ground: 0xc9a24a, floorA: '#f7e6b8', floorB: '#e6c884', look: 'final',
      tips: [{ en: 'The walkways take turns: when one opens, the other closes.', es: 'Las pasarelas se turnan: cuando una abre, la otra cierra.' },
        { en: 'Belts carry anything, even plates.', es: 'Las cintas llevan de todo, hasta platos.' },
        { en: 'The big pan: two to stir, two to carry.', es: 'La paellera grande: dos para mover, dos para cargar.' }],
      map: [
        '#################################',
        '#BBPPCC=#   #=ssss==e#   #=DD==x#',
        '#.......#   #........#   #......#',
        '#.......>>>>>=.......#   #......X',
        '#.......#~~~#........>>>>>=.....X',
        '#..bb...#~~~#..==....#~~~#......X',
        '#..bb...AAAAA..==....ZZZZZ......X',
        '#...1...AAAAA...2....ZZZZZ..3...X',
        '#..bb...AAAAA........ZZZZZ......X',
        '#..bb...#~~~#..G.....#~~~#......X',
        '#.......#~~~#........#~~~#......#',
        '#.......#   #.......=<<<<<......d',
        '#.......>>>>>=.......#   #......d',
        '#.......#   #........#   #......#',
        '#LTTRSSO#   #xoo=WWw=#   #=====x#',
        '#################################'] }
  ];
  /* the crew: faces of this town, each with an apron of its own colour */
  GA.CREW = [
    { name: 'Chef', col: 0xf6c453, look: { skin: 0xe8b48c, hair: 0x4a3421, shirt: 0xfbf8f1, pants: 0x33463a, chefHat: true, mustache: true } },
    { name: 'Rosa', col: 0xe2574c, look: { skin: 0xc68863, hair: 0x8a8a92, hairStyle: 'bun', shirt: 0xfbf8f1, pants: 0x5d4a6b } },
    { name: 'Marco', col: 0x3f8f6b, look: { skin: 0xe8b48c, hair: 0x222222, hairStyle: 'cap', shirt: 0xfbf8f1, pants: 0x33455e, beard: true } },
    { name: 'Vale', col: 0x9a6ad8, look: { skin: 0xf2c9a4, hair: 0xe86aa8, hairStyle: 'mohawk', shirt: 0xfbf8f1, pants: 0x2c2c34, glasses: true } },
    { name: 'Mari', col: 0x2f9fd0, look: { skin: 0xd99a6c, hair: 0x2c1a12, hairStyle: 'longwave', shirt: 0xfbf8f1, pants: 0x7a4a3a, lashes: true } },
    { name: 'Moncho', col: 0xf08a3c, look: { skin: 0xb57a52, hair: 0x3a3428, hairStyle: 'bald', shirt: 0xfbf8f1, pants: 0x4a4238, mustache: true } },
    { name: 'Lucía', col: 0xf27fb2, look: { skin: 0x9a6238, hair: 0x1c1512, hairStyle: 'bob', shirt: 0xfbf8f1, pants: 0x3a4a6a, lashes: true } },
    { name: 'Elena', col: 0x8fc241, look: { skin: 0xdca57e, hair: 0xd8d4cc, hairStyle: 'bun', shirt: 0xfbf8f1, pants: 0x4a3a4a, glasses: true } }
  ];
  /* quick words: nobody has to type, nobody has to read what a stranger wrote */
  GA.WORDS = [
    { en: 'Plates, please!', es: '¡Platos, por favor!', i: '🍽️' }, { en: 'Coming to you!', es: '¡Ahí te va!', i: '👋' },
    { en: 'Hold the lever!', es: '¡Sostén la palanca!', i: '🕹️' }, { en: 'Fire!', es: '¡Fuego!', i: '🔥' },
    { en: 'Help me carry!', es: '¡Ayúdame a cargar!', i: '💪' }, { en: 'Great work!', es: '¡Buen trabajo!', i: '⭐' }
  ];
})(typeof window !== 'undefined' ? (window.GACoop = window.GACoop || {}) : (globalThis.GACoop = globalThis.GACoop || {}));
