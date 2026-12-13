import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CartonesView } from './components/CartonesView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PremiosView } from './components/PremiosView';
import { PublicPortalView } from './components/PublicPortalView';
import { ResumenView } from './components/ResumenView';
import { SorteoEnVivoView } from './components/SorteoEnVivoView';
import { createDemoBundle } from './data/demoSeed';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import type {
  BenefitEvent,
  BinguitoWinPattern,
  CardFormat,
  CurrencyCode,
  Prize,
  PublicEvent,
  PublicTicket,
  VirtualCard,
  WinPattern,
  WorkspaceTab,
} from './types/bingo';
import {
  createSanitizedId,
  generateBingoCardNumbers,
  getCardFormat,
  isBinguitoFormat,
} from './utils/bingoEngine';

function toBuyerAlias(fullName: string): string {
  const cleaned = fullName.trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 40);
  return `${parts[0]} ${parts[1][0]}.`.slice(0, 40);
}

function buildPublicEventPayload(evt: Partial<BenefitEvent> & { id: string }, uid: string, fallback: BenefitEvent) {
  return {
    id: evt.id,
    ownerId: uid,
    title: (evt.title ?? fallback.title).slice(0, 120),
    cause: (evt.cause ?? fallback.cause).slice(0, 500),
    eventDate: (evt.eventDate ?? fallback.eventDate).slice(0, 64),
    currency: evt.currency ?? fallback.currency,
    cardPrice: evt.cardPrice ?? fallback.cardPrice,
    winMode: evt.winMode ?? fallback.winMode,
    status: evt.status ?? fallback.status,
    drawnNumbers: (evt.drawnNumbers ?? fallback.drawnNumbers).slice(0, 75),
    lastDrawnNumber: evt.lastDrawnNumber ?? fallback.lastDrawnNumber,
    binguitoPrice: evt.binguitoPrice ?? fallback.binguitoPrice ?? 500,
    binguitoWinMode: evt.binguitoWinMode ?? fallback.binguitoWinMode ?? 'letter_x',
    binguitoDrawnNumbers: (evt.binguitoDrawnNumbers ?? fallback.binguitoDrawnNumbers ?? []).slice(0, 75),
    binguitoLastDrawnNumber: evt.binguitoLastDrawnNumber ?? fallback.binguitoLastDrawnNumber ?? 0,
    transferHolder: (evt.transferHolder ?? fallback.transferHolder ?? '').slice(0, 100),
    transferRut: (evt.transferRut ?? fallback.transferRut ?? '').slice(0, 32),
    transferBank: (evt.transferBank ?? fallback.transferBank ?? '').slice(0, 80),
    transferAccountType: (evt.transferAccountType ?? fallback.transferAccountType ?? '').slice(0, 60),
    transferAccountNumber: (evt.transferAccountNumber ?? fallback.transferAccountNumber ?? '').slice(0, 60),
    transferEmail: (evt.transferEmail ?? fallback.transferEmail ?? '').slice(0, 100),
    transferWhatsapp: (evt.transferWhatsapp ?? fallback.transferWhatsapp ?? '').slice(0, 40),
    updatedAt: serverTimestamp(),
  };
}

function PublicPortalLoader({ eventId, cardId }: { eventId: string; cardId: string | null }) {
  const [publicEvent, setPublicEvent] = useState<PublicEvent | null>(null);
  const [publicPrizes, setPublicPrizes] = useState<Prize[]>([]);
  const [publicTickets, setPublicTickets] = useState<PublicTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (eventId === 'evt_beneficio_demo') {
      const demo = createDemoBundle();
      setPublicEvent({
        id: demo.event.id,
        ownerId: demo.event.ownerId,
        title: demo.event.title,
        cause: demo.event.cause,
        eventDate: demo.event.eventDate,
        currency: demo.event.currency,
        cardPrice: demo.event.cardPrice,
        winMode: demo.event.winMode,
        status: demo.event.status,
        drawnNumbers: demo.event.drawnNumbers,
        lastDrawnNumber: demo.event.lastDrawnNumber,
        binguitoPrice: demo.event.binguitoPrice,
        binguitoWinMode: demo.event.binguitoWinMode,
        binguitoDrawnNumbers: demo.event.binguitoDrawnNumbers,
        binguitoLastDrawnNumber: demo.event.binguitoLastDrawnNumber,
        transferHolder: demo.event.transferHolder,
        transferRut: demo.event.transferRut,
        transferBank: demo.event.transferBank,
        transferAccountType: demo.event.transferAccountType,
        transferAccountNumber: demo.event.transferAccountNumber,
        transferEmail: demo.event.transferEmail,
        transferWhatsapp: demo.event.transferWhatsapp,
      });
      setPublicPrizes(demo.prizes);
      setPublicTickets(
        demo.cards.map((c) => ({
          id: c.id,
          ownerId: c.ownerId,
          eventId: c.eventId,
          code: c.code,
          cardType: getCardFormat(c),
          numbers: c.numbers,
          status: c.status,
          buyerAlias: toBuyerAlias(c.buyerName),
        })),
      );
      setLoading(false);
      return;
    }

    const eventPath = `publicEvents/${eventId}`;
    const prizesPath = `publicEvents/${eventId}/prizes`;
    const ticketsPath = `publicEvents/${eventId}/tickets`;

    const unsubEvent = onSnapshot(
      doc(db, 'publicEvents', eventId),
      (snap) => {
        if (!snap.exists()) {
          setNotFound(true);
          setPublicEvent(null);
        } else {
          setNotFound(false);
          setPublicEvent(snap.data() as PublicEvent);
        }
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.GET, eventPath);
      },
    );

    const unsubPrizes = onSnapshot(
      query(collection(db, prizesPath), where('eventId', '==', eventId), limit(50)),
      (snap) => {
        setPublicPrizes(
          snap.docs.map((d) => d.data() as Prize).sort((a, b) => a.roundOrder - b.roundOrder),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, prizesPath);
      },
    );

    const unsubTickets = onSnapshot(
      query(collection(db, ticketsPath), where('eventId', '==', eventId), limit(200)),
      (snap) => {
        setPublicTickets(
          snap.docs.map((d) => d.data() as PublicTicket).sort((a, b) => a.code.localeCompare(b.code)),
        );
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ticketsPath);
      },
    );

    return () => {
      unsubEvent();
      unsubPrizes();
      unsubTickets();
    };
  }, [eventId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Cargando cartones y datos del beneficio...</p>
        </div>
      </div>
    );
  }

  if (notFound || !publicEvent) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">Enlace de bingo no disponible</h1>
          <p className="text-sm text-slate-600">
            Este evento aún no ha sido publicado por el organizador o el enlace es incorrecto.
          </p>
          <a
            href={window.location.origin}
            className="inline-block px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
          >
            Ir al inicio
          </a>
        </div>
      </div>
    );
  }

  return (
    <PublicPortalView
      event={publicEvent}
      prizes={publicPrizes}
      tickets={publicTickets}
      initialCardId={cardId}
    />
  );
}

function BingoWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('resumen');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  // Local instant demo state (used seamlessly before sign-in or when signed in with no events yet)
  const [demoData, setDemoData] = useState(() => createDemoBundle());

  // Cloud Firestore state
  const [cloudEvents, setCloudEvents] = useState<BenefitEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [cloudPrizes, setCloudPrizes] = useState<Prize[]>([]);
  const [cloudCards, setCloudCards] = useState<VirtualCard[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);

  const [externalSellCardId, setExternalSellCardId] = useState<string | null>(null);
  const [previewPublicState, setPreviewPublicState] = useState<{ open: boolean; cardId: string | null }>({
    open: false,
    cardId: null,
  });

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to user's BenefitEvents when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setCloudEvents([]);
      setSelectedEventId('');
      return;
    }

    setLoadingCloud(true);
    const eventsPath = 'events';
    const q = query(
      collection(db, eventsPath),
      where('ownerId', '==', user.uid),
      limit(20),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data() as BenefitEvent);
        setCloudEvents(items);
        setSelectedEventId((prev) => {
          if (prev && items.some((e) => e.id === prev)) return prev;
          return items[0]?.id || '';
        });
        setLoadingCloud(false);
      },
      (error) => {
        setLoadingCloud(false);
        handleFirestoreError(error, OperationType.LIST, eventsPath);
      },
    );

    return unsubscribe;
  }, [authReady, user]);

  // Subscribe to Prizes and VirtualCards for the active cloud event
  useEffect(() => {
    if (!authReady || !user || !selectedEventId) {
      setCloudPrizes([]);
      setCloudCards([]);
      return;
    }

    const prizesPath = `events/${selectedEventId}/prizes`;
    const cardsPath = `events/${selectedEventId}/cards`;

    const prizesQuery = query(
      collection(db, prizesPath),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    const cardsQuery = query(
      collection(db, cardsPath),
      where('ownerId', '==', user.uid),
      limit(200),
    );

    const unsubPrizes = onSnapshot(
      prizesQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as Prize)
          .sort((a, b) => a.roundOrder - b.roundOrder);
        setCloudPrizes(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, prizesPath);
      },
    );

    const unsubCards = onSnapshot(
      cardsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as VirtualCard)
          .sort((a, b) => a.code.localeCompare(b.code));
        setCloudCards(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, cardsPath);
      },
    );

    return () => {
      unsubPrizes();
      unsubCards();
    };
  }, [authReady, user, selectedEventId]);

  const isCloudActive = Boolean(user && selectedEventId && cloudEvents.some((e) => e.id === selectedEventId));

  const activeEvent = useMemo(() => {
    if (isCloudActive) {
      return cloudEvents.find((e) => e.id === selectedEventId) || demoData.event;
    }
    return demoData.event;
  }, [isCloudActive, cloudEvents, selectedEventId, demoData.event]);

  const activePrizes = useMemo(() => {
    return isCloudActive ? cloudPrizes : demoData.prizes;
  }, [isCloudActive, cloudPrizes, demoData.prizes]);

  const activeCards = useMemo(() => {
    return isCloudActive ? cloudCards : demoData.cards;
  }, [isCloudActive, cloudCards, demoData.cards]);

  // Ensure public mirror exists whenever user interacts with cloud event
  const ensurePublicMirror = useCallback(
    async (evt: BenefitEvent, prizesList: Prize[], cardsList: VirtualCard[]) => {
      if (!user) return;
      const pubRef = doc(db, 'publicEvents', evt.id);
      const existingPub = await getDoc(pubRef);
      if (!existingPub.exists()) {
        await setDoc(pubRef, buildPublicEventPayload(evt, user.uid, evt));
        const batch = writeBatch(db);
        for (const prize of prizesList) {
          batch.set(doc(db, 'publicEvents', evt.id, 'prizes', prize.id), {
            id: prize.id,
            ownerId: user.uid,
            eventId: evt.id,
            title: prize.title.slice(0, 120),
            description: prize.description.slice(0, 300),
            sponsor: prize.sponsor.slice(0, 100),
            estimatedValue: prize.estimatedValue,
            roundOrder: prize.roundOrder,
            winPattern: prize.winPattern,
            gameType: prize.gameType || 'bingo5',
            imageUrl: prize.imageUrl.slice(0, 300),
            status: prize.status,
            winnerCardCode: prize.winnerCardCode.slice(0, 32),
            winnerName: prize.winnerName.slice(0, 80),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const card of cardsList) {
          batch.set(doc(db, 'publicEvents', evt.id, 'tickets', card.id), {
            id: card.id,
            ownerId: user.uid,
            eventId: evt.id,
            code: card.code,
            cardType: getCardFormat(card),
            numbers: card.numbers,
            status: card.status,
            buyerAlias: toBuyerAlias(card.buyerName),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    },
    [user],
  );

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.');
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const handleSeedCloudDemo = useCallback(async () => {
    if (!user) return;
    const evtId = createSanitizedId('evt');
    const seed = createDemoBundle(user.uid, evtId);

    const eventRef = doc(db, 'events', evtId);
    const pubEventRef = doc(db, 'publicEvents', evtId);
    try {
      await setDoc(eventRef, {
        id: evtId,
        ownerId: user.uid,
        title: seed.event.title,
        cause: seed.event.cause,
        eventDate: seed.event.eventDate,
        currency: seed.event.currency,
        cardPrice: seed.event.cardPrice,
        goalAmount: seed.event.goalAmount,
        winMode: seed.event.winMode,
        status: seed.event.status,
        drawnNumbers: seed.event.drawnNumbers,
        lastDrawnNumber: seed.event.lastDrawnNumber,
        binguitoPrice: seed.event.binguitoPrice ?? 500,
        binguitoWinMode: seed.event.binguitoWinMode ?? 'letter_x',
        binguitoDrawnNumbers: seed.event.binguitoDrawnNumbers ?? [],
        binguitoLastDrawnNumber: seed.event.binguitoLastDrawnNumber ?? 0,
        transferHolder: seed.event.transferHolder || '',
        transferRut: seed.event.transferRut || '',
        transferBank: seed.event.transferBank || '',
        transferAccountType: seed.event.transferAccountType || '',
        transferAccountNumber: seed.event.transferAccountNumber || '',
        transferEmail: seed.event.transferEmail || '',
        transferWhatsapp: seed.event.transferWhatsapp || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(pubEventRef, buildPublicEventPayload(seed.event, user.uid, seed.event));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `events/${evtId}`);
    }

    const batch = writeBatch(db);

    for (const prize of seed.prizes) {
      const pId = createSanitizedId('prz');
      const prizePayload = {
        id: pId,
        ownerId: user.uid,
        eventId: evtId,
        title: prize.title,
        description: prize.description,
        sponsor: prize.sponsor,
        estimatedValue: prize.estimatedValue,
        roundOrder: prize.roundOrder,
        winPattern: prize.winPattern,
        gameType: prize.gameType || 'bingo5',
        imageUrl: prize.imageUrl,
        status: 'pending' as const,
        winnerCardCode: '',
        winnerName: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(doc(db, 'events', evtId, 'prizes', pId), prizePayload);
      batch.set(doc(db, 'publicEvents', evtId, 'prizes', pId), prizePayload);
    }

    const seededCards = [
      ...seed.cards.filter((c) => getCardFormat(c) === 'bingo5').slice(0, 6),
      ...seed.cards.filter((c) => isBinguitoFormat(getCardFormat(c))).slice(0, 4),
    ];

    for (const card of seededCards) {
      const cId = createSanitizedId('crd');
      const cardFormat = getCardFormat(card);
      batch.set(doc(db, 'events', evtId, 'cards', cId), {
        id: cId,
        ownerId: user.uid,
        eventId: evtId,
        code: card.code,
        cardType: cardFormat,
        numbers: card.numbers,
        status: card.status,
        buyerName: card.buyerName,
        buyerContact: card.buyerContact,
        pricePaid: card.pricePaid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'publicEvents', evtId, 'tickets', cId), {
        id: cId,
        ownerId: user.uid,
        eventId: evtId,
        code: card.code,
        cardType: cardFormat,
        numbers: card.numbers,
        status: card.status,
        buyerAlias: toBuyerAlias(card.buyerName),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      setSelectedEventId(evtId);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `events/${evtId}`);
    }
  }, [user]);

  const handleCreateNewEvent = useCallback(
    async (
      title: string,
      cause: string,
      cardPrice: number,
      goalAmount: number,
      currency: CurrencyCode,
    ) => {
      if (!user) return;
      const evtId = createSanitizedId('evt');
      const path = `events/${evtId}`;
      try {
        await setDoc(doc(db, 'events', evtId), {
          id: evtId,
          ownerId: user.uid,
          title: title.slice(0, 120),
          cause: cause.slice(0, 500),
          eventDate: 'Próximo evento',
          currency,
          cardPrice,
          goalAmount,
          winMode: 'line',
          status: 'selling',
          drawnNumbers: [],
          lastDrawnNumber: 0,
          binguitoPrice: Math.max(100, Math.round(cardPrice / 2)),
          binguitoWinMode: 'letter_x',
          binguitoDrawnNumbers: [],
          binguitoLastDrawnNumber: 0,
          transferHolder: '',
          transferRut: '',
          transferBank: '',
          transferAccountType: '',
          transferAccountNumber: '',
          transferEmail: '',
          transferWhatsapp: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'publicEvents', evtId), {
          id: evtId,
          ownerId: user.uid,
          title: title.slice(0, 120),
          cause: cause.slice(0, 500),
          eventDate: 'Próximo evento',
          currency,
          cardPrice,
          winMode: 'line',
          status: 'selling',
          drawnNumbers: [],
          lastDrawnNumber: 0,
          binguitoPrice: Math.max(100, Math.round(cardPrice / 2)),
          binguitoWinMode: 'letter_x',
          binguitoDrawnNumbers: [],
          binguitoLastDrawnNumber: 0,
          transferHolder: '',
          transferRut: '',
          transferBank: '',
          transferAccountType: '',
          transferAccountNumber: '',
          transferEmail: '',
          transferWhatsapp: '',
          updatedAt: serverTimestamp(),
        });

        setSelectedEventId(evtId);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user],
  );

  const handleUpdateEvent = useCallback(
    async (patch: Partial<BenefitEvent>) => {
      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          event: { ...prev.event, ...patch },
        }));
        return;
      }

      const path = `events/${activeEvent.id}`;
      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);
        await updateDoc(doc(db, 'events', activeEvent.id), {
          title: (patch.title ?? activeEvent.title).slice(0, 120),
          cause: (patch.cause ?? activeEvent.cause).slice(0, 500),
          eventDate: (patch.eventDate ?? activeEvent.eventDate).slice(0, 64),
          currency: patch.currency ?? activeEvent.currency,
          cardPrice: patch.cardPrice ?? activeEvent.cardPrice,
          binguitoPrice: patch.binguitoPrice ?? activeEvent.binguitoPrice ?? 500,
          goalAmount: patch.goalAmount ?? activeEvent.goalAmount,
          winMode: patch.winMode ?? activeEvent.winMode,
          binguitoWinMode: patch.binguitoWinMode ?? activeEvent.binguitoWinMode ?? 'letter_x',
          status: patch.status ?? activeEvent.status,
          transferHolder: (patch.transferHolder ?? activeEvent.transferHolder ?? '').slice(0, 100),
          transferRut: (patch.transferRut ?? activeEvent.transferRut ?? '').slice(0, 32),
          transferBank: (patch.transferBank ?? activeEvent.transferBank ?? '').slice(0, 80),
          transferAccountType: (patch.transferAccountType ?? activeEvent.transferAccountType ?? '').slice(0, 60),
          transferAccountNumber: (patch.transferAccountNumber ?? activeEvent.transferAccountNumber ?? '').slice(0, 60),
          transferEmail: (patch.transferEmail ?? activeEvent.transferEmail ?? '').slice(0, 100),
          transferWhatsapp: (patch.transferWhatsapp ?? activeEvent.transferWhatsapp ?? '').slice(0, 40),
          updatedAt: serverTimestamp(),
        });

        await setDoc(
          doc(db, 'publicEvents', activeEvent.id),
          buildPublicEventPayload({ ...activeEvent, ...patch, id: activeEvent.id }, user.uid, activeEvent),
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isCloudActive, user, activeEvent, activePrizes, activeCards, ensurePublicMirror],
  );

  const handleUpdateDrawState = useCallback(
    async (
      drawnNumbers: number[],
      lastDrawnNumber: number,
      winMode?: WinPattern | BinguitoWinPattern,
      mode: CardFormat = 'bingo5',
    ) => {
      const isBinguitoMode = isBinguitoFormat(mode);

      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          event: isBinguitoMode
            ? {
                ...prev.event,
                binguitoDrawnNumbers: drawnNumbers.slice(0, 75),
                binguitoLastDrawnNumber: lastDrawnNumber,
                binguitoWinMode: (winMode ?? prev.event.binguitoWinMode ?? 'letter_x') as BinguitoWinPattern,
                status:
                  drawnNumbers.length > 0 || prev.event.drawnNumbers.length > 0 ? 'live' : 'selling',
              }
            : {
                ...prev.event,
                drawnNumbers: drawnNumbers.slice(0, 75),
                lastDrawnNumber,
                winMode: (winMode ?? prev.event.winMode) as WinPattern,
                status:
                  drawnNumbers.length > 0 || (prev.event.binguitoDrawnNumbers?.length || 0) > 0
                    ? 'live'
                    : 'selling',
              },
        }));
        return;
      }

      const path = `events/${activeEvent.id}`;
      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);

        if (isBinguitoMode) {
          const nextBinguitoWinMode: BinguitoWinPattern =
            (winMode ?? activeEvent.binguitoWinMode ?? 'letter_x') as BinguitoWinPattern;
          const nextStatus =
            drawnNumbers.length > 0 || activeEvent.drawnNumbers.length > 0 ? 'live' : 'selling';
          const payload = {
            binguitoDrawnNumbers: drawnNumbers.slice(0, 75),
            binguitoLastDrawnNumber: lastDrawnNumber,
            binguitoWinMode: nextBinguitoWinMode,
            status: nextStatus,
            updatedAt: serverTimestamp(),
          };
          await updateDoc(doc(db, 'events', activeEvent.id), payload);
          await updateDoc(doc(db, 'publicEvents', activeEvent.id), payload);
        } else {
          const nextStatus =
            drawnNumbers.length > 0 || (activeEvent.binguitoDrawnNumbers?.length || 0) > 0
              ? 'live'
              : 'selling';
          const nextWinMode = (winMode ?? activeEvent.winMode) as WinPattern;
          const payload = {
            drawnNumbers: drawnNumbers.slice(0, 75),
            lastDrawnNumber,
            winMode: nextWinMode,
            status: nextStatus,
            updatedAt: serverTimestamp(),
          };
          await updateDoc(doc(db, 'events', activeEvent.id), payload);
          await updateDoc(doc(db, 'publicEvents', activeEvent.id), payload);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isCloudActive, user, activeEvent, activePrizes, activeCards, ensurePublicMirror],
  );

  const handleAddPrize = useCallback(
    async (
      input: Omit<Prize, 'id' | 'ownerId' | 'eventId' | 'status' | 'winnerCardCode' | 'winnerName'>,
    ) => {
      const pId = createSanitizedId('prz');
      if (!isCloudActive || !user) {
        const nextPrize: Prize = {
          id: pId,
          ownerId: activeEvent.ownerId,
          eventId: activeEvent.id,
          ...input,
          gameType: input.gameType || 'bingo5',
          status: 'pending',
          winnerCardCode: '',
          winnerName: '',
        };
        setDemoData((prev) => ({
          ...prev,
          prizes: [...prev.prizes, nextPrize],
        }));
        return;
      }

      const path = `events/${activeEvent.id}/prizes/${pId}`;
      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);
        const payload = {
          id: pId,
          ownerId: user.uid,
          eventId: activeEvent.id,
          title: input.title.slice(0, 120),
          description: input.description.slice(0, 300),
          sponsor: input.sponsor.slice(0, 100),
          estimatedValue: input.estimatedValue,
          roundOrder: input.roundOrder,
          winPattern: input.winPattern,
          gameType: input.gameType || 'bingo5',
          imageUrl: input.imageUrl.slice(0, 300),
          status: 'pending' as const,
          winnerCardCode: '',
          winnerName: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(doc(db, 'events', activeEvent.id, 'prizes', pId), payload);
        await setDoc(doc(db, 'publicEvents', activeEvent.id, 'prizes', pId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isCloudActive, user, activeEvent, activePrizes, activeCards, ensurePublicMirror],
  );

  const handleUpdatePrize = useCallback(
    async (prizeId: string, patch: Partial<Prize>) => {
      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          prizes: prev.prizes.map((p) => (p.id === prizeId ? { ...p, ...patch } : p)),
        }));
        return;
      }

      const existing = activePrizes.find((p) => p.id === prizeId);
      if (!existing) return;

      const path = `events/${activeEvent.id}/prizes/${prizeId}`;
      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);
        const isAwardPatch =
          patch.status !== undefined ||
          patch.winnerCardCode !== undefined ||
          patch.winnerName !== undefined;

        const updatePayload = isAwardPatch
          ? {
              status: patch.status ?? existing.status,
              winnerCardCode: (patch.winnerCardCode ?? existing.winnerCardCode).slice(0, 32),
              winnerName: (patch.winnerName ?? existing.winnerName).slice(0, 80),
              updatedAt: serverTimestamp(),
            }
          : {
              title: (patch.title ?? existing.title).slice(0, 120),
              description: (patch.description ?? existing.description).slice(0, 300),
              sponsor: (patch.sponsor ?? existing.sponsor).slice(0, 100),
              estimatedValue: patch.estimatedValue ?? existing.estimatedValue,
              roundOrder: patch.roundOrder ?? existing.roundOrder,
              winPattern: patch.winPattern ?? existing.winPattern,
              gameType: patch.gameType ?? existing.gameType ?? 'bingo5',
              imageUrl: (patch.imageUrl ?? existing.imageUrl).slice(0, 300),
              updatedAt: serverTimestamp(),
            };

        await updateDoc(doc(db, 'events', activeEvent.id, 'prizes', prizeId), updatePayload);
        await updateDoc(doc(db, 'publicEvents', activeEvent.id, 'prizes', prizeId), updatePayload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isCloudActive, user, activeEvent, activePrizes, activeCards, ensurePublicMirror],
  );

  const handleDeletePrize = useCallback(
    async (prizeId: string) => {
      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          prizes: prev.prizes.filter((p) => p.id !== prizeId),
        }));
        return;
      }
      const path = `events/${activeEvent.id}/prizes/${prizeId}`;
      try {
        await deleteDoc(doc(db, 'events', activeEvent.id, 'prizes', prizeId));
        const pubPrize = await getDoc(doc(db, 'publicEvents', activeEvent.id, 'prizes', prizeId));
        if (pubPrize.exists()) {
          await deleteDoc(doc(db, 'publicEvents', activeEvent.id, 'prizes', prizeId));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isCloudActive, user, activeEvent.id],
  );

  const handleGenerateCardBatch = useCallback(
    async (count: number, format: CardFormat = 'bingo5') => {
      const isBinguitoBatch = isBinguitoFormat(format);
      const targetFormat: CardFormat = isBinguitoBatch ? 'binguito5' : 'bingo5';
      const prefix = isBinguitoBatch ? 'BGT-' : 'BNG-';
      const highestSeq = activeCards
        .filter((c) => isBinguitoFormat(getCardFormat(c)) === isBinguitoBatch)
        .reduce((max, c) => {
          const match = c.code.match(/(\d+)$/);
          const num = match ? Number(match[1]) : 0;
          return Math.max(max, num);
        }, 0);

      const newCards: VirtualCard[] = Array.from({ length: count }, (_, idx) => {
        const seq = String(highestSeq + idx + 1).padStart(3, '0');
        return {
          id: createSanitizedId(isBinguitoBatch ? 'bgt' : 'crd'),
          ownerId: user?.uid || activeEvent.ownerId,
          eventId: activeEvent.id,
          code: `${prefix}${seq}`,
          cardType: targetFormat,
          numbers: generateBingoCardNumbers(),
          status: 'available',
          buyerName: '',
          buyerContact: '',
          pricePaid: 0,
        };
      });

      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          cards: [...prev.cards, ...newCards],
        }));
        return;
      }

      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);
        const batch = writeBatch(db);
        for (const card of newCards) {
          batch.set(doc(db, 'events', activeEvent.id, 'cards', card.id), {
            id: card.id,
            ownerId: user.uid,
            eventId: activeEvent.id,
            code: card.code,
            cardType: targetFormat,
            numbers: card.numbers,
            status: card.status,
            buyerName: card.buyerName,
            buyerContact: card.buyerContact,
            pricePaid: card.pricePaid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'publicEvents', activeEvent.id, 'tickets', card.id), {
            id: card.id,
            ownerId: user.uid,
            eventId: activeEvent.id,
            code: card.code,
            cardType: targetFormat,
            numbers: card.numbers,
            status: card.status,
            buyerAlias: '',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `events/${activeEvent.id}/cards`);
      }
    },
    [activeCards, isCloudActive, user, activeEvent, activePrizes, ensurePublicMirror],
  );

  const handleUpdateCard = useCallback(
    async (cardId: string, patch: Partial<VirtualCard>) => {
      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          cards: prev.cards.map((c) => (c.id === cardId ? { ...c, ...patch } : c)),
        }));
        return;
      }

      const existing = activeCards.find((c) => c.id === cardId);
      if (!existing) return;

      const path = `events/${activeEvent.id}/cards/${cardId}`;
      try {
        await ensurePublicMirror(activeEvent, activePrizes, activeCards);
        const nextStatus = patch.status ?? existing.status;
        const nextBuyerName = (patch.buyerName ?? existing.buyerName).slice(0, 80);

        await updateDoc(doc(db, 'events', activeEvent.id, 'cards', cardId), {
          status: nextStatus,
          buyerName: nextBuyerName,
          buyerContact: (patch.buyerContact ?? existing.buyerContact).slice(0, 80),
          pricePaid: patch.pricePaid ?? existing.pricePaid,
          transferRef: (patch.transferRef ?? existing.transferRef ?? '').slice(0, 80),
          transferVerified: patch.transferVerified ?? existing.transferVerified ?? false,
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'publicEvents', activeEvent.id, 'tickets', cardId), {
          id: existing.id,
          ownerId: user.uid,
          eventId: activeEvent.id,
          code: existing.code,
          cardType: getCardFormat(existing),
          numbers: existing.numbers,
          status: nextStatus,
          buyerAlias: toBuyerAlias(nextBuyerName),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isCloudActive, user, activeCards, activeEvent, activePrizes, ensurePublicMirror],
  );

  const handleDeleteCard = useCallback(
    async (cardId: string) => {
      if (!isCloudActive || !user) {
        setDemoData((prev) => ({
          ...prev,
          cards: prev.cards.filter((c) => c.id !== cardId),
        }));
        return;
      }

      const path = `events/${activeEvent.id}/cards/${cardId}`;
      try {
        await deleteDoc(doc(db, 'events', activeEvent.id, 'cards', cardId));
        const pubTicket = await getDoc(doc(db, 'publicEvents', activeEvent.id, 'tickets', cardId));
        if (pubTicket.exists()) {
          await deleteDoc(doc(db, 'publicEvents', activeEvent.id, 'tickets', cardId));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isCloudActive, user, activeEvent.id],
  );

  const handleRestoreAvailableCards = useCallback(async () => {
    if (!isCloudActive || !user) {
      setDemoData((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => ({
          ...c,
          status: 'available',
          buyerName: '',
          buyerContact: '',
          pricePaid: 0,
          transferRef: '',
          transferVerified: false,
        })),
      }));
      return;
    }

    const occupied = activeCards.filter((c) => c.status !== 'available');
    if (occupied.length === 0) return;

    try {
      await ensurePublicMirror(activeEvent, activePrizes, activeCards);
      const batch = writeBatch(db);
      for (const card of occupied) {
        batch.update(doc(db, 'events', activeEvent.id, 'cards', card.id), {
          status: 'available',
          buyerName: '',
          buyerContact: '',
          pricePaid: 0,
          transferRef: '',
          transferVerified: false,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'publicEvents', activeEvent.id, 'tickets', card.id), {
          id: card.id,
          ownerId: user.uid,
          eventId: activeEvent.id,
          code: card.code,
          cardType: getCardFormat(card),
          numbers: card.numbers,
          status: 'available',
          buyerAlias: '',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `events/${activeEvent.id}/cards`);
    }
  }, [isCloudActive, user, activeCards, activeEvent, activePrizes, ensurePublicMirror]);

  const handleAwardPrize = useCallback(
    async (prizeId: string, winnerCardCode: string, winnerName: string) => {
      await handleUpdatePrize(prizeId, {
        status: 'won',
        winnerCardCode,
        winnerName,
      });
    },
    [handleUpdatePrize],
  );

  const handlePrimaryHeaderAction = () => {
    if (!user) {
      void handleSignIn();
      return;
    }
    const nextAvailable = activeCards.find((c) => c.status === 'available');
    setActiveTab('cartones');
    if (nextAvailable) {
      setExternalSellCardId(nextAvailable.id);
    }
  };

  const handleOpenPublicPreview = (cardId: string | null = null) => {
    if (isCloudActive) {
      void ensurePublicMirror(activeEvent, activePrizes, activeCards);
    }
    setPreviewPublicState({ open: true, cardId });
  };

  if (previewPublicState.open) {
    return (
      <PublicPortalView
        event={{
          id: activeEvent.id,
          ownerId: activeEvent.ownerId,
          title: activeEvent.title,
          cause: activeEvent.cause,
          eventDate: activeEvent.eventDate,
          currency: activeEvent.currency,
          cardPrice: activeEvent.cardPrice,
          winMode: activeEvent.winMode,
          status: activeEvent.status,
          drawnNumbers: activeEvent.drawnNumbers,
          lastDrawnNumber: activeEvent.lastDrawnNumber,
          binguitoPrice: activeEvent.binguitoPrice,
          binguitoWinMode: activeEvent.binguitoWinMode,
          binguitoDrawnNumbers: activeEvent.binguitoDrawnNumbers,
          binguitoLastDrawnNumber: activeEvent.binguitoLastDrawnNumber,
          transferHolder: activeEvent.transferHolder,
          transferRut: activeEvent.transferRut,
          transferBank: activeEvent.transferBank,
          transferAccountType: activeEvent.transferAccountType,
          transferAccountNumber: activeEvent.transferAccountNumber,
          transferEmail: activeEvent.transferEmail,
          transferWhatsapp: activeEvent.transferWhatsapp,
        }}
        prizes={activePrizes}
        tickets={activeCards.map((c) => ({
          id: c.id,
          ownerId: c.ownerId,
          eventId: c.eventId,
          code: c.code,
          cardType: getCardFormat(c),
          numbers: c.numbers,
          status: c.status,
          buyerAlias: toBuyerAlias(c.buyerName),
        }))}
        initialCardId={previewPublicState.cardId}
        isPreview
        onExitPreview={() => setPreviewPublicState({ open: false, cardId: null })}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('resumen')}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left"
          >
            Bingo Solidario
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {(
              [
                { id: 'resumen', label: 'Resumen' },
                { id: 'premios', label: 'Premios' },
                { id: 'cartones', label: 'Cartones' },
                { id: 'sorteo', label: 'Sorteo en Vivo' },
              ] as const
            ).map((navItem) => {
              const active = activeTab === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => setActiveTab(navItem.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-red-700 text-slate-900 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handlePrimaryHeaderAction}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Vender Cartón' : 'Conectar Google'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8">
        {authError && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        {user && cloudEvents.length > 1 && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <span className="text-xs font-medium text-slate-500">Evento activo:</span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="text-sm font-medium text-slate-900 bg-transparent focus:outline-none flex-1 max-w-md"
            >
              {cloudEvents.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {loadingCloud ? (
          <div className="space-y-4">
            <div className="h-64 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'resumen' && (
              <ResumenView
                event={activeEvent}
                prizes={activePrizes}
                cards={activeCards}
                isSignedIn={Boolean(user)}
                userEmail={user?.email || null}
                hasCloudEvents={cloudEvents.length > 0}
                onNavigate={setActiveTab}
                onUpdateEvent={handleUpdateEvent}
                onSignIn={handleSignIn}
                onSeedCloudDemo={handleSeedCloudDemo}
                onCreateNewEvent={handleCreateNewEvent}
                onOpenPublicPreview={() => handleOpenPublicPreview(null)}
              />
            )}

            {activeTab === 'premios' && (
              <PremiosView
                event={activeEvent}
                prizes={activePrizes}
                onAddPrize={handleAddPrize}
                onUpdatePrize={handleUpdatePrize}
                onDeletePrize={handleDeletePrize}
              />
            )}

            {activeTab === 'cartones' && (
              <CartonesView
                event={activeEvent}
                cards={activeCards}
                onGenerateBatch={handleGenerateCardBatch}
                onUpdateCard={handleUpdateCard}
                onDeleteCard={handleDeleteCard}
                onRestoreAvailable={handleRestoreAvailableCards}
                onOpenCardPreview={(cardId) => handleOpenPublicPreview(cardId)}
                externalSellModalCardId={externalSellCardId}
                onClearExternalSell={() => setExternalSellCardId(null)}
              />
            )}

            {activeTab === 'sorteo' && (
              <SorteoEnVivoView
                event={activeEvent}
                prizes={activePrizes}
                cards={activeCards}
                onUpdateDrawState={handleUpdateDrawState}
                onAwardPrize={handleAwardPrize}
              />
            )}
          </>
        )}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Bingo Solidario · Gestor integral de beneficios, premios y cartones virtuales</span>
          {user && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="text-slate-600 hover:text-slate-900 underline whitespace-nowrap"
            >
              Cerrar sesión ({user.email})
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const publicEventId = searchParams?.get('evento');
  const publicCardId = searchParams?.get('carton') || null;

  return (
    <ErrorBoundary>
      {publicEventId ? (
        <PublicPortalLoader eventId={publicEventId} cardId={publicCardId} />
      ) : (
        <BingoWorkspace />
      )}
    </ErrorBoundary>
  );
}
