import type { BenefitEvent, Prize, VirtualCard } from '../types/bingo';
import { generateBingoCardNumbers } from '../utils/bingoEngine';

export const HERO_BINGO_IMAGE = '/src/assets/images/hero_bingo_beneficio_1797118966111.jpg';

export const PRIZE_IMAGES = [
  {
    label: 'Canasta Gourmet',
    url: '/src/assets/images/prize_canasta_gourmet_1797118966453.jpg',
  },
  {
    label: 'Audio y Tornamesa',
    url: '/src/assets/images/prize_audio_hogar_1797118966549.jpg',
  },
  {
    label: 'Cena Artesanal',
    url: '/src/assets/images/prize_cena_especial_1797118965915.jpg',
  },
  {
    label: 'Bicicleta Urbana',
    url: '/src/assets/images/prize_bicicleta_urbana_1797118966241.jpg',
  },
];

export function createDemoBundle(ownerId = 'demo-organizer', eventId = 'evt_beneficio_demo'): {
  event: BenefitEvent;
  prizes: Prize[];
  cards: VirtualCard[];
} {
  const event: BenefitEvent = {
    id: eventId,
    ownerId,
    title: 'Gran Bingo Solidario Pro-Salud Comunitaria',
    cause:
      'Recaudación destinada a equipamiento médico básico y canastas de apoyo para familias del barrio.',
    eventDate: '20 Dic 2026 · 19:30 hrs',
    currency: 'CLP',
    cardPrice: 1000,
    goalAmount: 100000,
    winMode: 'line',
    status: 'selling',
    drawnNumbers: [],
    lastDrawnNumber: 0,
    binguitoPrice: 500,
    binguitoWinMode: 'letter_x',
    binguitoDrawnNumbers: [],
    binguitoLastDrawnNumber: 0,
    transferHolder: 'Comité Pro-Salud Comunitaria',
    transferRut: '12.345.678-9',
    transferBank: 'BancoEstado',
    transferAccountType: 'CuentaRUT',
    transferAccountNumber: '12345678',
    transferEmail: 'beneficio@comunidad.cl',
    transferWhatsapp: '+56 9 1234 5678',
  };

  const prizes: Prize[] = [
    {
      id: 'prz_1_canasta',
      ownerId,
      eventId,
      title: 'Canasta Gourmet Artesanal',
      description: 'Aceite de oliva extra virgen, café de origen, chocolates artesanales y miel orgánica.',
      sponsor: 'Almacén Don Julio',
      estimatedValue: 85000,
      roundOrder: 1,
      winPattern: 'line',
      gameType: 'bingo5',
      imageUrl: PRIZE_IMAGES[0].url,
      status: 'pending',
      winnerCardCode: '',
      winnerName: '',
    },
    {
      id: 'prz_2_cena',
      ownerId,
      eventId,
      title: 'Cena para Dos en Bistró El Roble',
      description: 'Menú degustación de tres tiempos con maridaje y vajilla conmemorativa de regalo.',
      sponsor: 'Bistró El Roble',
      estimatedValue: 120000,
      roundOrder: 2,
      winPattern: 'four_corners',
      gameType: 'bingo5',
      imageUrl: PRIZE_IMAGES[2].url,
      status: 'pending',
      winnerCardCode: '',
      winnerName: '',
    },
    {
      id: 'prz_3_audio',
      ownerId,
      eventId,
      title: 'Sistema de Audio y Tornamesa Minimal',
      description: 'Parlante inalámbrico de alta fidelidad junto a tornamesa de tracción por correa.',
      sponsor: 'Casa Acústica Sur',
      estimatedValue: 260000,
      roundOrder: 3,
      winPattern: 'letter_l',
      gameType: 'bingo5',
      imageUrl: PRIZE_IMAGES[1].url,
      status: 'pending',
      winnerCardCode: '',
      winnerName: '',
    },
    {
      id: 'prz_4_bicicleta',
      ownerId,
      eventId,
      title: 'Bicicleta Urbana Clásica (Premio Mayor)',
      description: 'Cuadro verde bosque, sillín de cuero, canasto tejido delantero y timbre de bronce.',
      sponsor: 'Ciclos & Ruta',
      estimatedValue: 450000,
      roundOrder: 4,
      winPattern: 'full',
      gameType: 'bingo5',
      imageUrl: PRIZE_IMAGES[3].url,
      status: 'pending',
      winnerCardCode: '',
      winnerName: '',
    },
    {
      id: 'prz_5_binguito',
      ownerId,
      eventId,
      title: 'Premio Binguito Express: Tabla de Picoteo',
      description: 'Ronda especial de Binguito 5×5 completando la Letra X entre pausas.',
      sponsor: 'Emporio Vecinal',
      estimatedValue: 35000,
      roundOrder: 5,
      winPattern: 'letter_x',
      gameType: 'binguito5',
      imageUrl: PRIZE_IMAGES[0].url,
      status: 'pending',
      winnerCardCode: '',
      winnerName: '',
    },
  ];

  const mainCards: VirtualCard[] = Array.from({ length: 12 }, (_, idx) => {
    const seq = String(idx + 1).padStart(3, '0');
    return {
      id: `crd_${seq}`,
      ownerId,
      eventId,
      code: `BNG-${seq}`,
      cardType: 'bingo5',
      numbers: generateBingoCardNumbers(),
      status: 'available',
      buyerName: '',
      buyerContact: '',
      pricePaid: 0,
    };
  });

  const binguitoCards: VirtualCard[] = Array.from({ length: 6 }, (_, idx) => {
    const seq = String(idx + 1).padStart(3, '0');
    return {
      id: `bgt_${seq}`,
      ownerId,
      eventId,
      code: `BGT-${seq}`,
      cardType: 'binguito5',
      numbers: generateBingoCardNumbers(),
      status: 'available',
      buyerName: '',
      buyerContact: '',
      pricePaid: 0,
    };
  });

  return { event, prizes, cards: [...mainCards, ...binguitoCards] };
}
