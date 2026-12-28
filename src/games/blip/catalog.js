/**
 * Blip Starter Catalog — Versioned local dataset.
 * 12 packs × 5 categories × 4 pairs = 60 categories, 240 pairs, 480 answer slots.
 * Stable explicit IDs preserve saved selections across label edits or reordering.
 */

export const CATALOG_VERSION = 1;

/**
 * Helper to keep pair definitions compact while emitting explicit stable IDs.
 * @param {string} catId
 * @param {Array<[string, string, string]>} rows [pairKey, wordA, wordB]
 */
function makePairs(catId, rows) {
  return rows.map(([key, a, b]) => ({
    id: `${catId}.${key}`,
    words: [a, b],
  }));
}

export const STARTER_PACKS = [
  {
    id: 'animals',
    label: 'Animals',
    categories: [
      {
        id: 'animals.pets',
        label: 'Pets',
        level: 'easy',
        pairs: makePairs('animals.pets', [
          ['p1', 'Dog', 'Cat'],
          ['p2', 'Hamster', 'Guinea pig'],
          ['p3', 'Goldfish', 'Betta fish'],
          ['p4', 'Parrot', 'Canary'],
        ]),
      },
      {
        id: 'animals.farm',
        label: 'Farm animals',
        level: 'easy',
        pairs: makePairs('animals.farm', [
          ['p1', 'Cow', 'Goat'],
          ['p2', 'Horse', 'Donkey'],
          ['p3', 'Chicken', 'Duck'],
          ['p4', 'Sheep', 'Pig'],
        ]),
      },
      {
        id: 'animals.ocean',
        label: 'Ocean animals',
        level: 'easy',
        pairs: makePairs('animals.ocean', [
          ['p1', 'Dolphin', 'Whale'],
          ['p2', 'Octopus', 'Squid'],
          ['p3', 'Shark', 'Stingray'],
          ['p4', 'Crab', 'Lobster'],
        ]),
      },
      {
        id: 'animals.wild',
        label: 'Wild animals',
        level: 'easy',
        pairs: makePairs('animals.wild', [
          ['p1', 'Lion', 'Tiger'],
          ['p2', 'Giraffe', 'Zebra'],
          ['p3', 'Elephant', 'Rhino'],
          ['p4', 'Gorilla', 'Chimpanzee'],
        ]),
      },
      {
        id: 'animals.tiny',
        label: 'Tiny creatures',
        level: 'tricky',
        pairs: makePairs('animals.tiny', [
          ['p1', 'Bee', 'Wasp'],
          ['p2', 'Moth', 'Butterfly'],
          ['p3', 'Snail', 'Slug'],
          ['p4', 'Centipede', 'Millipede'],
        ]),
      },
    ],
  },
  {
    id: 'food',
    label: 'Food',
    categories: [
      {
        id: 'food.frozen-treats',
        label: 'Frozen treats',
        level: 'easy',
        pairs: makePairs('food.frozen-treats', [
          ['p1', 'Popsicle', 'Ice cream sandwich'],
          ['p2', 'Gelato', 'Sorbet'],
          ['p3', 'Milkshake', 'Smoothie'],
          ['p4', 'Sundae', 'Banana split'],
        ]),
      },
      {
        id: 'food.breakfast',
        label: 'Breakfast',
        level: 'easy',
        pairs: makePairs('food.breakfast', [
          ['p1', 'Pancakes', 'Waffles'],
          ['p2', 'Toast', 'Bagel'],
          ['p3', 'Scrambled eggs', 'Omelet'],
          ['p4', 'Cereal', 'Oatmeal'],
        ]),
      },
      {
        id: 'food.fruit',
        label: 'Fruit',
        level: 'easy',
        pairs: makePairs('food.fruit', [
          ['p1', 'Peach', 'Plum'],
          ['p2', 'Apple', 'Pear'],
          ['p3', 'Watermelon', 'Cantaloupe'],
          ['p4', 'Lemon', 'Lime'],
        ]),
      },
      {
        id: 'food.snacks',
        label: 'Snacks',
        level: 'easy',
        pairs: makePairs('food.snacks', [
          ['p1', 'Popcorn', 'Pretzels'],
          ['p2', 'Chips', 'Crackers'],
          ['p3', 'Raisins', 'Trail mix'],
          ['p4', 'Brownie', 'Cookie'],
        ]),
      },
      {
        id: 'food.dinner-dishes',
        label: 'Dinner dishes',
        level: 'tricky',
        pairs: makePairs('food.dinner-dishes', [
          ['p1', 'Taco', 'Burrito'],
          ['p2', 'Pizza', 'Calzone'],
          ['p3', 'Spaghetti', 'Lasagna'],
          ['p4', 'Ramen', 'Pho'],
        ]),
      },
    ],
  },
  {
    id: 'island-life',
    label: 'Island life',
    categories: [
      {
        id: 'island-life.beach-bag',
        label: 'Beach bag',
        level: 'easy',
        pairs: makePairs('island-life.beach-bag', [
          ['p1', 'Sunscreen', 'Sunglasses'],
          ['p2', 'Towel', 'Beach mat'],
          ['p3', 'Bucket', 'Sand shovel'],
          ['p4', 'Swim fins', 'Snorkel'],
        ]),
      },
      {
        id: 'island-life.on-the-water',
        label: 'On the water',
        level: 'easy',
        pairs: makePairs('island-life.on-the-water', [
          ['p1', 'Surfboard', 'Bodyboard'],
          ['p2', 'Kayak', 'Canoe'],
          ['p3', 'Sailboat', 'Speedboat'],
          ['p4', 'Pool float', 'Inner tube'],
        ]),
      },
      {
        id: 'island-life.local-favorites',
        label: 'Local favorites',
        level: 'tricky',
        pairs: makePairs('island-life.local-favorites', [
          ['p1', 'Spam musubi', 'Onigiri'],
          ['p2', 'Poke bowl', 'Chirashi'],
          ['p3', 'Malasada', 'Donut'],
          ['p4', 'Shave ice', 'Snow cone'],
        ]),
      },
      {
        id: 'island-life.reef-life',
        label: 'Reef life',
        level: 'tricky',
        pairs: makePairs('island-life.reef-life', [
          ['p1', 'Sea turtle', 'Monk seal'],
          ['p2', 'Moray eel', 'Sea snake'],
          ['p3', 'Sea urchin', 'Sea star'],
          ['p4', 'Clownfish', 'Butterflyfish'],
        ]),
      },
      {
        id: 'island-life.sights',
        label: 'Island sights',
        level: 'easy',
        pairs: makePairs('island-life.sights', [
          ['p1', 'Waterfall', 'Lagoon'],
          ['p2', 'Palm tree', 'Banana tree'],
          ['p3', 'Volcano', 'Mountain'],
          ['p4', 'Beach', 'Cliff'],
        ]),
      },
    ],
  },
  {
    id: 'sports',
    label: 'Sports',
    categories: [
      {
        id: 'sports.ball-games',
        label: 'Ball games',
        level: 'easy',
        pairs: makePairs('sports.ball-games', [
          ['p1', 'Basketball', 'Volleyball'],
          ['p2', 'Soccer', 'Football'],
          ['p3', 'Baseball', 'Softball'],
          ['p4', 'Tennis', 'Pickleball'],
        ]),
      },
      {
        id: 'sports.basketball-moves',
        label: 'Basketball moves',
        level: 'tricky',
        pairs: makePairs('sports.basketball-moves', [
          ['p1', 'Layup', 'Dunk'],
          ['p2', 'Crossover', 'Spin move'],
          ['p3', 'Chest pass', 'Bounce pass'],
          ['p4', 'Free throw', 'Three-pointer'],
        ]),
      },
      {
        id: 'sports.gear',
        label: 'Sports gear',
        level: 'easy',
        pairs: makePairs('sports.gear', [
          ['p1', 'Helmet', 'Knee pads'],
          ['p2', 'Bat', 'Racket'],
          ['p3', 'Cleats', 'Sneakers'],
          ['p4', 'Whistle', 'Stopwatch'],
        ]),
      },
      {
        id: 'sports.track-and-field',
        label: 'Track and field',
        level: 'tricky',
        pairs: makePairs('sports.track-and-field', [
          ['p1', 'Sprint', 'Relay'],
          ['p2', 'Long jump', 'High jump'],
          ['p3', 'Discus', 'Shot put'],
          ['p4', 'Hurdles', 'Steeplechase'],
        ]),
      },
      {
        id: 'sports.playground-games',
        label: 'Playground games',
        level: 'easy',
        pairs: makePairs('sports.playground-games', [
          ['p1', 'Tag', 'Hide-and-seek'],
          ['p2', 'Kickball', 'Dodgeball'],
          ['p3', 'Hopscotch', 'Jump rope'],
          ['p4', 'Red light green light', 'Simon says'],
        ]),
      },
    ],
  },
  {
    id: 'around-the-house',
    label: 'Around the house',
    categories: [
      {
        id: 'around-the-house.kitchen-tools',
        label: 'Kitchen tools',
        level: 'easy',
        pairs: makePairs('around-the-house.kitchen-tools', [
          ['p1', 'Fork', 'Spoon'],
          ['p2', 'Pan', 'Pot'],
          ['p3', 'Blender', 'Mixer'],
          ['p4', 'Toaster', 'Microwave'],
        ]),
      },
      {
        id: 'around-the-house.bedroom',
        label: 'Bedroom',
        level: 'easy',
        pairs: makePairs('around-the-house.bedroom', [
          ['p1', 'Pillow', 'Blanket'],
          ['p2', 'Bunk bed', 'Crib'],
          ['p3', 'Closet', 'Dresser'],
          ['p4', 'Night light', 'Lamp'],
        ]),
      },
      {
        id: 'around-the-house.bathroom',
        label: 'Bathroom',
        level: 'easy',
        pairs: makePairs('around-the-house.bathroom', [
          ['p1', 'Toothbrush', 'Toothpaste'],
          ['p2', 'Shampoo', 'Soap'],
          ['p3', 'Shower', 'Bathtub'],
          ['p4', 'Hairbrush', 'Comb'],
        ]),
      },
      {
        id: 'around-the-house.cleaning',
        label: 'Cleaning',
        level: 'easy',
        pairs: makePairs('around-the-house.cleaning', [
          ['p1', 'Broom', 'Mop'],
          ['p2', 'Sponge', 'Rag'],
          ['p3', 'Washer', 'Dryer'],
          ['p4', 'Vacuum', 'Dustpan'],
        ]),
      },
      {
        id: 'around-the-house.toolbox',
        label: 'Toolbox',
        level: 'tricky',
        pairs: makePairs('around-the-house.toolbox', [
          ['p1', 'Hammer', 'Mallet'],
          ['p2', 'Screw', 'Nail'],
          ['p3', 'Wrench', 'Pliers'],
          ['p4', 'Ruler', 'Tape measure'],
        ]),
      },
    ],
  },
  {
    id: 'school-days',
    label: 'School days',
    categories: [
      {
        id: 'school-days.pencil-case',
        label: 'Pencil case',
        level: 'easy',
        pairs: makePairs('school-days.pencil-case', [
          ['p1', 'Pen', 'Pencil'],
          ['p2', 'Crayon', 'Marker'],
          ['p3', 'Eraser', 'Sharpener'],
          ['p4', 'Glue stick', 'Tape'],
        ]),
      },
      {
        id: 'school-days.places',
        label: 'School places',
        level: 'easy',
        pairs: makePairs('school-days.places', [
          ['p1', 'Library', 'Classroom'],
          ['p2', 'Gym', 'Cafeteria'],
          ['p3', 'Office', "Nurse's room"],
          ['p4', 'Playground', 'Field'],
        ]),
      },
      {
        id: 'school-days.art-class',
        label: 'Art class',
        level: 'easy',
        pairs: makePairs('school-days.art-class', [
          ['p1', 'Paintbrush', 'Chalk'],
          ['p2', 'Clay', 'Play dough'],
          ['p3', 'Scissors', 'Hole punch'],
          ['p4', 'Glitter', 'Stickers'],
        ]),
      },
      {
        id: 'school-days.subjects',
        label: 'School subjects',
        level: 'tricky',
        pairs: makePairs('school-days.subjects', [
          ['p1', 'Math', 'Science'],
          ['p2', 'History', 'Geography'],
          ['p3', 'Reading', 'Writing'],
          ['p4', 'Music', 'Drama'],
        ]),
      },
      {
        id: 'school-days.science-lab',
        label: 'Science lab',
        level: 'tricky',
        pairs: makePairs('school-days.science-lab', [
          ['p1', 'Microscope', 'Magnifying glass'],
          ['p2', 'Beaker', 'Test tube'],
          ['p3', 'Magnet', 'Compass'],
          ['p4', 'Thermometer', 'Scale'],
        ]),
      },
    ],
  },
  {
    id: 'getting-around',
    label: 'Getting around',
    categories: [
      {
        id: 'getting-around.on-the-road',
        label: 'On the road',
        level: 'easy',
        pairs: makePairs('getting-around.on-the-road', [
          ['p1', 'Car', 'Truck'],
          ['p2', 'Bus', 'Van'],
          ['p3', 'Taxi', 'Limousine'],
          ['p4', 'Motorcycle', 'Scooter'],
        ]),
      },
      {
        id: 'getting-around.in-the-sky',
        label: 'In the sky',
        level: 'easy',
        pairs: makePairs('getting-around.in-the-sky', [
          ['p1', 'Airplane', 'Helicopter'],
          ['p2', 'Kite', 'Drone'],
          ['p3', 'Hot air balloon', 'Blimp'],
          ['p4', 'Rocket', 'Space shuttle'],
        ]),
      },
      {
        id: 'getting-around.wheels',
        label: 'Wheels',
        level: 'easy',
        pairs: makePairs('getting-around.wheels', [
          ['p1', 'Bicycle', 'Tricycle'],
          ['p2', 'Skateboard', 'Roller skates'],
          ['p3', 'Wagon', 'Stroller'],
          ['p4', 'Unicycle', 'Balance bike'],
        ]),
      },
      {
        id: 'getting-around.airport',
        label: 'At the airport',
        level: 'tricky',
        pairs: makePairs('getting-around.airport', [
          ['p1', 'Suitcase', 'Backpack'],
          ['p2', 'Passport', 'Boarding pass'],
          ['p3', 'Runway', 'Taxiway'],
          ['p4', 'Pilot', 'Flight attendant'],
        ]),
      },
      {
        id: 'getting-around.working-vehicles',
        label: 'Working vehicles',
        level: 'tricky',
        pairs: makePairs('getting-around.working-vehicles', [
          ['p1', 'Bulldozer', 'Excavator'],
          ['p2', 'Fire engine', 'Ambulance'],
          ['p3', 'Tow truck', 'Garbage truck'],
          ['p4', 'Tractor', 'Forklift'],
        ]),
      },
    ],
  },
  {
    id: 'outdoors',
    label: 'Outdoors',
    categories: [
      {
        id: 'outdoors.weather',
        label: 'Weather',
        level: 'easy',
        pairs: makePairs('outdoors.weather', [
          ['p1', 'Rain', 'Snow'],
          ['p2', 'Thunder', 'Lightning'],
          ['p3', 'Fog', 'Cloud'],
          ['p4', 'Tornado', 'Hurricane'],
        ]),
      },
      {
        id: 'outdoors.camping',
        label: 'Camping',
        level: 'easy',
        pairs: makePairs('outdoors.camping', [
          ['p1', 'Tent', 'Cabin'],
          ['p2', 'Sleeping bag', 'Hammock'],
          ['p3', 'Flashlight', 'Lantern'],
          ['p4', 'Campfire', 'Grill'],
        ]),
      },
      {
        id: 'outdoors.plants',
        label: 'Plants',
        level: 'easy',
        pairs: makePairs('outdoors.plants', [
          ['p1', 'Grass', 'Moss'],
          ['p2', 'Flower', 'Leaf'],
          ['p3', 'Cactus', 'Fern'],
          ['p4', 'Acorn', 'Pinecone'],
        ]),
      },
      {
        id: 'outdoors.landforms',
        label: 'Landforms',
        level: 'tricky',
        pairs: makePairs('outdoors.landforms', [
          ['p1', 'Hill', 'Dune'],
          ['p2', 'Canyon', 'Valley'],
          ['p3', 'Cave', 'Tunnel'],
          ['p4', 'Island', 'Peninsula'],
        ]),
      },
      {
        id: 'outdoors.night-sky',
        label: 'Night sky',
        level: 'tricky',
        pairs: makePairs('outdoors.night-sky', [
          ['p1', 'Moon', 'Sun'],
          ['p2', 'Comet', 'Meteor'],
          ['p3', 'Planet', 'Star'],
          ['p4', 'Telescope', 'Binoculars'],
        ]),
      },
    ],
  },
  {
    id: 'make-believe',
    label: 'Make believe',
    categories: [
      {
        id: 'make-believe.magical-creatures',
        label: 'Magical creatures',
        level: 'easy',
        pairs: makePairs('make-believe.magical-creatures', [
          ['p1', 'Dragon', 'Unicorn'],
          ['p2', 'Fairy', 'Mermaid'],
          ['p3', 'Giant', 'Troll'],
          ['p4', 'Goblin', 'Elf'],
        ]),
      },
      {
        id: 'make-believe.castle-life',
        label: 'Castle life',
        level: 'easy',
        pairs: makePairs('make-believe.castle-life', [
          ['p1', 'King', 'Queen'],
          ['p2', 'Knight', 'Guard'],
          ['p3', 'Crown', 'Tiara'],
          ['p4', 'Tower', 'Drawbridge'],
        ]),
      },
      {
        id: 'make-believe.pirate-treasure',
        label: 'Pirate treasure',
        level: 'easy',
        pairs: makePairs('make-believe.pirate-treasure', [
          ['p1', 'Gold coin', 'Diamond'],
          ['p2', 'Map', 'Spyglass'],
          ['p3', 'Treasure chest', 'Safe'],
          ['p4', 'Eye patch', 'Pirate hat'],
        ]),
      },
      {
        id: 'make-believe.superpowers',
        label: 'Superpowers',
        level: 'tricky',
        pairs: makePairs('make-believe.superpowers', [
          ['p1', 'Flying', 'Teleportation'],
          ['p2', 'Invisibility', 'Shape-shifting'],
          ['p3', 'Super speed', 'Super strength'],
          ['p4', 'Mind reading', 'Seeing the future'],
        ]),
      },
      {
        id: 'make-believe.space-missions',
        label: 'Space missions',
        level: 'tricky',
        pairs: makePairs('make-believe.space-missions', [
          ['p1', 'Alien', 'Robot'],
          ['p2', 'Spaceship', 'Space station'],
          ['p3', 'Astronaut', 'Explorer'],
          ['p4', 'Moon rover', 'Mars rover'],
        ]),
      },
    ],
  },
  {
    id: 'game-night',
    label: 'Game night',
    categories: [
      {
        id: 'game-night.toys',
        label: 'Toys',
        level: 'easy',
        pairs: makePairs('game-night.toys', [
          ['p1', 'Doll', 'Stuffed bear'],
          ['p2', 'Building blocks', 'Puzzle'],
          ['p3', 'Yo-yo', 'Spinning top'],
          ['p4', 'Toy car', 'Toy train'],
        ]),
      },
      {
        id: 'game-night.tabletop-pieces',
        label: 'Tabletop pieces',
        level: 'tricky',
        pairs: makePairs('game-night.tabletop-pieces', [
          ['p1', 'Dice', 'Spinner'],
          ['p2', 'Pawn', 'Token'],
          ['p3', 'Card', 'Tile'],
          ['p4', 'Scorepad', 'Timer'],
        ]),
      },
      {
        id: 'game-night.video-game-actions',
        label: 'Video game actions',
        level: 'tricky',
        pairs: makePairs('game-night.video-game-actions', [
          ['p1', 'Jump', 'Dash'],
          ['p2', 'Build', 'Craft'],
          ['p3', 'Respawn', 'Revive'],
          ['p4', 'Pause', 'Save'],
        ]),
      },
      {
        id: 'game-night.party-supplies',
        label: 'Party supplies',
        level: 'easy',
        pairs: makePairs('game-night.party-supplies', [
          ['p1', 'Balloon', 'Streamer'],
          ['p2', 'Cake', 'Cupcake'],
          ['p3', 'Present', 'Party favor'],
          ['p4', 'Candle', 'Sparkler'],
        ]),
      },
      {
        id: 'game-night.card-games',
        label: 'Card games',
        level: 'tricky',
        pairs: makePairs('game-night.card-games', [
          ['p1', 'Shuffle', 'Deal'],
          ['p2', 'Draw', 'Discard'],
          ['p3', 'Pair', 'Three of a kind'],
          ['p4', 'Hearts', 'Diamonds'],
        ]),
      },
    ],
  },
  {
    id: 'out-and-about',
    label: 'Out and about',
    categories: [
      {
        id: 'out-and-about.places-to-visit',
        label: 'Places to visit',
        level: 'easy',
        pairs: makePairs('out-and-about.places-to-visit', [
          ['p1', 'Zoo', 'Aquarium'],
          ['p2', 'Museum', 'Art gallery'],
          ['p3', 'Movie theater', 'Concert hall'],
          ['p4', 'Park', 'Garden'],
        ]),
      },
      {
        id: 'out-and-about.at-the-fair',
        label: 'At the fair',
        level: 'easy',
        pairs: makePairs('out-and-about.at-the-fair', [
          ['p1', 'Ferris wheel', 'Carousel'],
          ['p2', 'Roller coaster', 'Water slide'],
          ['p3', 'Cotton candy', 'Caramel apple'],
          ['p4', 'Bumper cars', 'Go-karts'],
        ]),
      },
      {
        id: 'out-and-about.stores',
        label: 'Stores',
        level: 'easy',
        pairs: makePairs('out-and-about.stores', [
          ['p1', 'Bakery', 'Candy shop'],
          ['p2', 'Toy store', 'Bookstore'],
          ['p3', 'Supermarket', 'Farmers market'],
          ['p4', 'Pet store', 'Flower shop'],
        ]),
      },
      {
        id: 'out-and-about.jobs',
        label: 'Jobs',
        level: 'tricky',
        pairs: makePairs('out-and-about.jobs', [
          ['p1', 'Doctor', 'Veterinarian'],
          ['p2', 'Chef', 'Baker'],
          ['p3', 'Teacher', 'Coach'],
          ['p4', 'Plumber', 'Electrician'],
        ]),
      },
      {
        id: 'out-and-about.city-sights',
        label: 'City sights',
        level: 'tricky',
        pairs: makePairs('out-and-about.city-sights', [
          ['p1', 'Bridge', 'Overpass'],
          ['p2', 'Skyscraper', 'Apartment building'],
          ['p3', 'Statue', 'Fountain'],
          ['p4', 'Crosswalk', 'Sidewalk'],
        ]),
      },
    ],
  },
  {
    id: 'sounds-and-actions',
    label: 'Sounds and actions',
    categories: [
      {
        id: 'sounds-and-actions.animal-sounds',
        label: 'Animal sounds',
        level: 'easy',
        pairs: makePairs('sounds-and-actions.animal-sounds', [
          ['p1', 'Bark', 'Howl'],
          ['p2', 'Meow', 'Purr'],
          ['p3', 'Chirp', 'Quack'],
          ['p4', 'Roar', 'Growl'],
        ]),
      },
      {
        id: 'sounds-and-actions.body-movements',
        label: 'Body movements',
        level: 'easy',
        pairs: makePairs('sounds-and-actions.body-movements', [
          ['p1', 'Run', 'Walk'],
          ['p2', 'Hop', 'Skip'],
          ['p3', 'Crawl', 'Climb'],
          ['p4', 'Wave', 'Clap'],
        ]),
      },
      {
        id: 'sounds-and-actions.funny-noises',
        label: 'Funny noises',
        level: 'easy',
        pairs: makePairs('sounds-and-actions.funny-noises', [
          ['p1', 'Sneeze', 'Hiccup'],
          ['p2', 'Giggle', 'Laugh'],
          ['p3', 'Snore', 'Yawn'],
          ['p4', 'Whisper', 'Hum'],
        ]),
      },
      {
        id: 'sounds-and-actions.instruments',
        label: 'Instruments',
        level: 'tricky',
        pairs: makePairs('sounds-and-actions.instruments', [
          ['p1', 'Guitar', 'Ukulele'],
          ['p2', 'Piano', 'Organ'],
          ['p3', 'Trumpet', 'Trombone'],
          ['p4', 'Violin', 'Cello'],
        ]),
      },
      {
        id: 'sounds-and-actions.dance-moves',
        label: 'Dance moves',
        level: 'tricky',
        pairs: makePairs('sounds-and-actions.dance-moves', [
          ['p1', 'Twirl', 'Slide'],
          ['p2', 'Stomp', 'Tap'],
          ['p3', 'Wiggle', 'Shake'],
          ['p4', 'Leap', 'Two-step'],
        ]),
      },
    ],
  },
];

function norm(text) {
  return String(text ?? '').trim().toLowerCase();
}

/**
 * Validate a pack catalog according to Blip's contract.
 * Rejects duplicate IDs, empty packs, empty categories, blank words,
 * identical alternatives, and reversed duplicate pairs (trimmed, case-folded).
 */
export function validateCatalog(packs) {
  const errors = [];
  if (!Array.isArray(packs) || packs.length === 0) {
    return { ok: false, errors: ['Catalog must be a non-empty array of packs.'] };
  }

  const seenPackIds = new Set();
  const seenCategoryIds = new Set();
  const seenPairIds = new Set();
  const seenGlobalWords = new Set();
  let packCount = 0;
  let categoryCount = 0;
  let pairCount = 0;

  for (const pack of packs) {
    if (!pack || !norm(pack.id)) {
      errors.push('Pack is missing an id.');
      continue;
    }
    if (seenPackIds.has(pack.id)) {
      errors.push(`Duplicate pack id "${pack.id}".`);
    }
    seenPackIds.add(pack.id);
    if (!norm(pack.label)) {
      errors.push(`Pack "${pack.id}" is missing a label.`);
    }
    if (!Array.isArray(pack.categories) || pack.categories.length === 0) {
      errors.push(`Pack "${pack.id}" has no categories.`);
      continue;
    }
    packCount += 1;

    for (const cat of pack.categories) {
      if (!cat || !norm(cat.id)) {
        errors.push(`Category in pack "${pack.id}" is missing an id.`);
        continue;
      }
      if (seenCategoryIds.has(cat.id)) {
        errors.push(`Duplicate category id "${cat.id}".`);
      }
      seenCategoryIds.add(cat.id);
      if (!norm(cat.label)) {
        errors.push(`Category "${cat.id}" is missing a label.`);
      }
      if (cat.level !== 'easy' && cat.level !== 'tricky') {
        errors.push(`Category "${cat.id}" has invalid level "${cat.level}".`);
      }
      if (!Array.isArray(cat.pairs) || cat.pairs.length === 0) {
        errors.push(`Category "${cat.id}" has no pairs.`);
        continue;
      }
      categoryCount += 1;

      const seenPairKeys = new Set();
      for (const pair of cat.pairs) {
        if (!pair || !norm(pair.id)) {
          errors.push(`Pair in category "${cat.id}" is missing an id.`);
          continue;
        }
        if (seenPairIds.has(pair.id)) {
          errors.push(`Duplicate pair id "${pair.id}".`);
        }
        seenPairIds.add(pair.id);
        if (!Array.isArray(pair.words) || pair.words.length !== 2) {
          errors.push(`Pair "${pair.id}" must have exactly 2 words.`);
          continue;
        }
        const [rawA, rawB] = pair.words;
        const a = norm(rawA);
        const b = norm(rawB);
        if (!a || !b) {
          errors.push(`Pair "${pair.id}" contains a blank word.`);
          continue;
        }
        if (a === b) {
          errors.push(`Pair "${pair.id}" has identical alternatives ("${rawA}" / "${rawB}").`);
          continue;
        }
        const key = a < b ? `${a}||${b}` : `${b}||${a}`;
        if (seenPairKeys.has(key)) {
          errors.push(`Category "${cat.id}" has a duplicate or reversed pair ("${rawA}" / "${rawB}").`);
          continue;
        }
        seenPairKeys.add(key);
        seenGlobalWords.add(a);
        seenGlobalWords.add(b);
        pairCount += 1;
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      packs: packCount,
      categories: categoryCount,
      pairs: pairCount,
      distinctLabels: seenGlobalWords.size,
    },
  };
}

export function buildCatalogIndex(packs = STARTER_PACKS) {
  const categoriesById = new Map();
  const packsById = new Map();
  const allCategoryIds = [];

  for (const pack of packs) {
    packsById.set(pack.id, pack);
    for (const cat of pack.categories) {
      categoriesById.set(cat.id, { ...cat, packId: pack.id, packLabel: pack.label });
      allCategoryIds.push(cat.id);
    }
  }

  return { packs, packsById, categoriesById, allCategoryIds };
}

export function getMixSummary(packs, selectedIds, easyOnly = false) {
  const selected = new Set(selectedIds);
  let packCount = 0;
  let categoryCount = 0;
  let pairCount = 0;

  for (const pack of packs) {
    let packHasEligible = false;
    for (const cat of pack.categories) {
      if (!selected.has(cat.id)) continue;
      if (easyOnly && cat.level !== 'easy') continue;
      packHasEligible = true;
      categoryCount += 1;
      pairCount += cat.pairs.length;
    }
    if (packHasEligible) packCount += 1;
  }

  return { packs: packCount, categories: categoryCount, pairs: pairCount };
}

export function getEligibleCategoryIds(packs, selectedIds, easyOnly = false) {
  const selected = new Set(selectedIds);
  const out = [];
  for (const pack of packs) {
    for (const cat of pack.categories) {
      if (!selected.has(cat.id)) continue;
      if (easyOnly && cat.level !== 'easy') continue;
      out.push(cat.id);
    }
  }
  return out;
}
