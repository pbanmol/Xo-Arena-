import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  AIDifficulty,
  AppTheme,
  Board,
  ChatMessage,
  DirectChallenge,
  GameMode,
  MatchRecord,
  OnlinePlayer,
  Player,
  TabScreen,
  UpgradeRequest,
  UserProfile
} from './types/game';
import { storage, calculateLevelInfo } from './services/storage';
import { sound } from './services/sound';
import { bgm } from './services/bgm';
import { haptics } from './services/haptics';
import { applySystemBarsTheme } from './services/systemBars';
import { SecurityBlockReason, unityAdsService } from './services/unityAds';
import { checkWinner, getAIMove } from './services/ai';
import {
  getCommunityChatReply,
  getCommunityPlayerSkill,
  getDynamicCommunityOnlinePlayers,
  getDynamicCommunityProfiles,
  getRealisticChatTimings,
  isCommunityPlayerUid
} from './services/communityPlayers';
import {
  acceptChallenge,
  cancelOutgoingChallenge,
  createPrivateRoom,
  declineChallenge,
  DEFAULT_PREMIUM_PRICE_INR,
  exitOnlineMatch,
  fetchOnlinePlayersOnce,
  incrementUnityAdAnalytics,
  initAuthListener,
  isPremiumActiveNow,
  joinMatchmakingQueue,
  joinPrivateRoom,
  listenToAppPaymentConfig,
  listenToChat,
  listenToIncomingChallenges,
  listenToLeaderboard,
  listenToLiveMatchMoves,
  listenToMatch,
  listenToMyUpgradeStatus,
  listenToOnlinePlayers,
  listenToOpponentTyping,
  listenToOutgoingChallenge,
  loginWithEmail,
  logOut,
  makeOnlineMove,
  registerWithEmail,
  requestMatchRestart,
  sendChatMessage,
  sendDirectChallenge,
  setMatchTypingStatus,
  setupMatchPresenceAndWatchOpponent,
  setupPresence,
  syncUserProfile,
  stabilizePermanentPlayerUids,
  UPGRADE_UPI_ID,
  isAuthorizedAdminUser
} from './services/firebase';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './components/HomeScreen';
import { GameArena } from './components/GameArena';
import { OnlineLobby } from './components/OnlineLobby';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { HistoryScreen } from './components/HistoryScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ResultModal } from './components/ResultModal';
import { ChallengeModal } from './components/ChallengeModal';
import { LocalSetupModal } from './components/LocalSetupModal';
import { AuthModal } from './components/AuthModal';
import { VpnDnsBlockerModal } from './components/VpnDnsBlockerModal';
import { UpgradeModal } from './components/UpgradeModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { OnboardingModal } from './components/OnboardingModal';
import { ToastContainer, ToastItem } from './components/Toast';
import { SplashScreen } from './components/SplashScreen';
import { localNotificationsService } from './services/localNotifications';

export default function App() {
  // Initial App Startup Splash & Entry Gate (Synchronously detect returning signed-in user to guarantee ZERO login flash)
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isRestoringSession, setIsRestoringSession] = useState<boolean>(() =>
    Boolean(storage.get<string | null>('signed_in_uid', null))
  );
  const [authReady, setAuthReady] = useState<boolean>(() =>
    Boolean(storage.get<string | null>('signed_in_uid', null))
  );
  const [hasChosenEntryMode, setHasChosenEntryMode] = useState<boolean>(() =>
    Boolean(storage.get<string | null>('signed_in_uid', null))
  );

  // Navigation & Mobile Soft Keyboard State
  const [activeTab, setActiveTab] = useState<TabScreen>('home');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  // Settings & Theme (Default: Crimson Red, White/Light Mode)
  const [theme, setTheme] = useState<AppTheme>(() => storage.get('theme', 'crimson'));
  const [isDark, setIsDark] = useState<boolean>(() => storage.get('dark_mode', false));
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => storage.get('sound', true));
  const [musicEnabled, setMusicEnabled] = useState<boolean>(() => bgm.getEnabled());
  const [musicVolume, setMusicVolume] = useState<number>(() => bgm.getVolume());
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => storage.get('haptics', true));

  // User Profile & Auth (Load cached signed-in profile immediately on reopen)
  const [profile, setProfile] = useState<UserProfile>(() => {
    const savedUid = storage.get<string | null>('signed_in_uid', null);
    return savedUid ? storage.getProfile(savedUid) : storage.getProfile();
  });
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Lists & Dynamic Daily-Growing Community Roster Ticker
  const [history, setHistory] = useState<MatchRecord[]>(() => storage.getHistory());
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>(() => storage.getAchievements());
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayer[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [communityTick, setCommunityTick] = useState<number>(() => Date.now());
  const [sessionRosterSeed, setSessionRosterSeed] = useState<number>(() =>
    Math.floor(Math.random() * 100000) + 1
  );

  // Toast notifications
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Game Engine State
  const [gameMode, setGameMode] = useState<GameMode>('computer');
  const [aiDifficulty, setAiDifficulty] = useState<AIDifficulty>('classic');
  const [board, setBoard] = useState<Board>(Array(9).fill(null));
  const [currentTurn, setCurrentTurn] = useState<Player>('X');
  const [winningLine, setWinningLine] = useState<number[]>([]);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [moveHistory, setMoveHistory] = useState<{ index: number; player: Player }[]>([]);
  const [playerNames, setPlayerNames] = useState<{ X: string; O: string }>({
    X: 'Player X',
    O: 'XO Bot'
  });
  const [scores, setScores] = useState<{ X: number; O: number; draws: number }>({
    X: 0,
    O: 0,
    draws: 0
  });

  // Online Multiplayer State
  const [activeOnlineMatchId, setActiveOnlineMatchId] = useState<string | null>(null);
  const [myOnlineSymbol, setMyOnlineSymbol] = useState<Player | undefined>(undefined);
  const [currentRoomCode, setCurrentRoomCode] = useState<string | undefined>(undefined);
  const [isMatchmaking, setIsMatchmaking] = useState(false);
  const [matchmakingTime, setMatchmakingTime] = useState(0);
  const matchmakingCancelRef = useRef<(() => Promise<void>) | null>(null);
  const matchmakingAbortRef = useRef<{ cancelled: boolean } | null>(null);
  const matchmakingTimerRef = useRef<any>(null);
  const [createdRoomCode, setCreatedRoomCode] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [opponentTypingName, setOpponentTypingName] = useState<string | null>(null);
  const [restartRequestedByMe, setRestartRequestedByMe] = useState(false);
  const [hasRulesPermissionNotice, setHasRulesPermissionNotice] = useState(false);
  const [outgoingChallenge, setOutgoingChallenge] = useState<{
    id: string;
    targetUid: string;
    targetName: string;
  } | null>(null);
  const [activeCommunityOpponent, setActiveCommunityOpponent] = useState<{
    uid: string;
    name: string;
  } | null>(null);
  const communityChatTimerRef = useRef<any>(null);
  const communityTypingTimerRef = useRef<any>(null);
  const pendingUserMessagesRef = useRef<string[]>([]);
  const chatMessagesRef = useRef<ChatMessage[]>(chatMessages);
  const scoresRef = useRef(scores);
  const moveHistoryLenRef = useRef<number>(0);

  // Refs to prevent listener leaks, stale closures, and duplicate round endings
  const outgoingChallengeUnsubRef = useRef<(() => void) | null>(null);
  const outgoingChallengeTimerRef = useRef<any>(null);
  const privateRoomWaiterRef = useRef<(() => void) | null>(null);
  const pendingRoomMatchIdRef = useRef<string | null>(null);
  const completedRoundKeyRef = useRef<string | null>(null);
  const prevOnlinePiecesRef = useRef<number>(0);
  const onlineRoundRef = useRef<number>(1);
  const onlineNamesRef = useRef<{ X: string; O: string }>({ X: 'Player X', O: 'Player O' });
  const onlineOpponentUidRef = useRef<string | null>(null);
  const onlinePresenceUnsubRef = useRef<(() => void) | null>(null);
  const onlineMatchCutRef = useRef<boolean>(false);
  const moveInFlightRef = useRef<boolean>(false);
  const tapLockRef = useRef<boolean>(false);
  const aiMoveTimerRef = useRef<any>(null);
  const pendingPostMatchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const lastIncomingChallengeIdRef = useRef<string | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  const boardRef = useRef<Board>(board);
  const turnRef = useRef<Player>(currentTurn);
  const isGameOverRef = useRef<boolean>(isGameOver);
  const handleMatchEndedRef = useRef<
    (
      result: 'win' | 'loss' | 'draw',
      winner: Player | 'draw',
      modeDescription: string,
      opponentOverride?: string,
      winnerNameOverride?: string,
      movesOverride?: number
    ) => void
  >(() => {});
  const handleExitOnlineRef = useRef<(notifyServer?: boolean) => void>(() => {});
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);
  useEffect(() => {
    turnRef.current = currentTurn;
  }, [currentTurn]);
  useEffect(() => {
    isGameOverRef.current = isGameOver;
  }, [isGameOver]);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
  }, [chatMessages]);
  useEffect(() => {
    scoresRef.current = scores;
  }, [scores]);
  useEffect(() => {
    moveHistoryLenRef.current = moveHistory.length;
  }, [moveHistory.length]);

  // Modals
  const [resultModal, setResultModal] = useState<{
    isOpen: boolean;
    outcome: 'win' | 'loss' | 'draw' | null;
    winnerName?: string;
    earnedXP: number;
  }>({
    isOpen: false,
    outcome: null,
    earnedXP: 0
  });
  const [incomingChallenge, setIncomingChallenge] = useState<DirectChallenge | null>(null);
  const [localSetupOpen, setLocalSetupOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: () => void;
  } | null>(null);

  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminInitialUnlocked, setAdminInitialUnlocked] = useState(false);
  const [upgradeRequest, setUpgradeRequest] = useState<UpgradeRequest | null>(null);
  const [premiumPrice, setPremiumPrice] = useState<number>(() =>
    Number(storage.get<number>('premium_price_inr', DEFAULT_PREMIUM_PRICE_INR)) || DEFAULT_PREMIUM_PRICE_INR
  );
  const [liveUpiId, setLiveUpiId] = useState<string>(() =>
    storage.get<string>('premium_upi_id', UPGRADE_UPI_ID) || UPGRADE_UPI_ID
  );
  const [liveQrImageUrl, setLiveQrImageUrl] = useState<string>(() =>
    storage.get<string>('premium_qr_image_url', '') || ''
  );
  const [vpnBlockState, setVpnBlockState] = useState<{ isOpen: boolean; reason: SecurityBlockReason }>({
    isOpen: false,
    reason: ''
  });
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(() => {
    const seen = storage.get<boolean>('xo_seen_onboarding', false);
    return !seen;
  });
  const pendingBlockedActionRef = useRef<(() => void) | null>(null);
  const adInFlightRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      localNotificationsService.initAndSchedule().catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  // Subscribe to live Admin-configured Payment Settings (Price + UPI ID + QR) & Analytics callbacks
  useEffect(() => {
    try {
      unityAdsService.setAnalyticsCallbacks({
        onAdShown: () => {
          void incrementUnityAdAnalytics('shown').catch(() => {});
        },
        onAdCompleted: () => {
          void incrementUnityAdAnalytics('completed').catch(() => {});
        }
      });
    } catch {
      // never disrupt app startup
    }

    const unsubConfig = listenToAppPaymentConfig(({ priceInr, upiId, qrImageUrl }) => {
      setPremiumPrice(priceInr);
      setLiveUpiId(upiId);
      setLiveQrImageUrl(qrImageUrl || '');
    });

    const preloadTimer = setTimeout(() => {
      unityAdsService.preloadAd();
    }, 500);

    const handleSecurityState = (event: Event) => {
      const detail = (event as CustomEvent<{ blocked?: boolean; reason?: SecurityBlockReason }>).detail;
      if (!detail) return;
      if (detail.blocked) {
        setVpnBlockState((prev) =>
          prev.isOpen ? { isOpen: true, reason: detail.reason || prev.reason || 'vpn' } : prev
        );
      } else {
        unityAdsService.preloadAd();
        setVpnBlockState((prev) => {
          if (prev.isOpen) {
            const pending = pendingBlockedActionRef.current;
            pendingBlockedActionRef.current = null;
            if (pending) {
              setTimeout(() => pending(), 80);
            }
          }
          return { isOpen: false, reason: '' };
        });
      }
    };

    window.addEventListener('androidSecurityState', handleSecurityState);
    return () => {
      clearTimeout(preloadTimer);
      unsubConfig();
      window.removeEventListener('androidSecurityState', handleSecurityState);
    };
  }, []);

  // Refs for fresh Android Back Button (popstate) handling & History API navigation stack
  const navStackRef = useRef<TabScreen[]>(['home']);
  const prevTabRef = useRef<TabScreen>('home');
  const isHandlingPopRef = useRef<boolean>(false);
  const prevOverlayKeysRef = useRef<string>('');
  const backStateRef = useRef({
    activeTab: 'home' as TabScreen,
    adminModalOpen: false,
    upgradeModalOpen: false,
    authModalOpen: false,
    localSetupOpen: false,
    vpnBlockOpen: false,
    confirmDialogOpen: false,
    resultModalOpen: false,
    incomingChallenge: null as DirectChallenge | null,
    outgoingChallengeOpen: false,
    createdRoomCodeOpen: false,
    isMatchmaking: false,
    isOnlineMatch: false,
    hasCommunityOpp: false
  });
  const backActionsRef = useRef({
    clearOutgoingChallenge: (_cancelRemote?: boolean) => {},
    clearPendingPrivateRoom: (_cancelRemote?: boolean) => {},
    handleCancelMatchmaking: () => {},
    handleDeclineChallenge: (_c: DirectChallenge) => {}
  });
  const exitGuardBypassRef = useRef<boolean>(false);

  const pushHistoryEntry = useCallback((tag: string) => {
    if (typeof window === 'undefined') return;
    try {
      window.history.pushState({ xoArenaGuard: true, tag, ts: Date.now() }, '', window.location.href);
    } catch {
      // Ignore restricted history contexts
    }
  }, []);

  useEffect(() => {
    backStateRef.current = {
      activeTab,
      adminModalOpen,
      upgradeModalOpen,
      authModalOpen,
      localSetupOpen,
      vpnBlockOpen: vpnBlockState.isOpen,
      confirmDialogOpen: Boolean(confirmDialog),
      resultModalOpen: Boolean(resultModal.isOpen),
      incomingChallenge,
      outgoingChallengeOpen: Boolean(outgoingChallenge),
      createdRoomCodeOpen: Boolean(createdRoomCode),
      isMatchmaking,
      isOnlineMatch: activeTab === 'arena' && gameMode === 'online',
      hasCommunityOpp: Boolean(activeCommunityOpponent)
    };

    // Push a History entry whenever navigating to a new tab
    if (activeTab !== prevTabRef.current) {
      if (!isHandlingPopRef.current) {
        if (activeTab === 'home') {
          navStackRef.current = ['home'];
        } else {
          const stack = navStackRef.current;
          if (stack[stack.length - 1] !== activeTab) {
            navStackRef.current = [...stack, activeTab].slice(-15);
          }
        }
        pushHistoryEntry(`tab:${activeTab}`);
      }
      prevTabRef.current = activeTab;
    }

    // Push a History entry whenever a new modal, popup, room, or matchmaking state opens
    const openOverlays: string[] = [];
    if (isMatchmaking) openOverlays.push('matchmaking');
    if (createdRoomCode) openOverlays.push('room');
    if (outgoingChallenge) openOverlays.push('outgoing');
    if (incomingChallenge) openOverlays.push('incoming');
    if (resultModal.isOpen) openOverlays.push('result');
    if (localSetupOpen) openOverlays.push('localSetup');
    if (authModalOpen) openOverlays.push('auth');
    if (upgradeModalOpen) openOverlays.push('upgrade');
    if (adminModalOpen) openOverlays.push('admin');
    if (vpnBlockState.isOpen) openOverlays.push('vpn');
    const prevSet = new Set(prevOverlayKeysRef.current ? prevOverlayKeysRef.current.split('|') : []);
    const openedNew = openOverlays.some((k) => !prevSet.has(k));
    prevOverlayKeysRef.current = openOverlays.join('|');

    if (openedNew && !isHandlingPopRef.current) {
      pushHistoryEntry(`overlay:${openOverlays[openOverlays.length - 1]}`);
    }

    isHandlingPopRef.current = false;
  }, [
    activeTab,
    adminModalOpen,
    upgradeModalOpen,
    authModalOpen,
    localSetupOpen,
    vpnBlockState.isOpen,
    confirmDialog,
    resultModal.isOpen,
    incomingChallenge,
    outgoingChallenge,
    createdRoomCode,
    isMatchmaking,
    gameMode,
    activeCommunityOpponent,
    pushHistoryEntry
  ]);

  // Android hardware / gesture Back button handler via History API
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!window.history.state || !window.history.state.xoArenaGuard) {
      pushHistoryEntry('root');
    }

    const cleanupCommunityArena = () => {
      if (aiMoveTimerRef.current) {
        clearTimeout(aiMoveTimerRef.current);
        aiMoveTimerRef.current = null;
      }
      if (communityChatTimerRef.current) {
        clearTimeout(communityChatTimerRef.current);
        communityChatTimerRef.current = null;
      }
      if (communityTypingTimerRef.current) {
        clearTimeout(communityTypingTimerRef.current);
        communityTypingTimerRef.current = null;
      }
      pendingUserMessagesRef.current = [];
      setOpponentTypingName(null);
      setActiveCommunityOpponent(null);
      setChatMessages([]);
    };

    const handlePopState = () => {
      if (exitGuardBypassRef.current) return;

      const s = backStateRef.current;
      isHandlingPopRef.current = true;

      // 1) Close open confirmation dialog first (including exit dialog)
      if (s.confirmDialogOpen) {
        setConfirmDialog(null);
        pushHistoryEntry('guard');
        return;
      }

      // 2) Close active modals / popups / rooms / matchmaking one step at a time
      if (s.vpnBlockOpen) {
        pendingBlockedActionRef.current = null;
        setVpnBlockState({ isOpen: false, reason: '' });
        pushHistoryEntry('guard');
        return;
      }
      if (s.adminModalOpen) {
        setAdminModalOpen(false);
        pushHistoryEntry('guard');
        return;
      }
      if (s.upgradeModalOpen) {
        setUpgradeModalOpen(false);
        pushHistoryEntry('guard');
        return;
      }
      if (s.authModalOpen) {
        setAuthModalOpen(false);
        pushHistoryEntry('guard');
        return;
      }
      if (s.localSetupOpen) {
        setLocalSetupOpen(false);
        pushHistoryEntry('guard');
        return;
      }
      if (s.resultModalOpen) {
        setResultModal((prev) => ({ ...prev, isOpen: false }));
        pushHistoryEntry('guard');
        return;
      }
      if (s.incomingChallenge) {
        backActionsRef.current.handleDeclineChallenge(s.incomingChallenge);
        pushHistoryEntry('guard');
        return;
      }
      if (s.outgoingChallengeOpen) {
        backActionsRef.current.clearOutgoingChallenge(true);
        pushHistoryEntry('guard');
        return;
      }
      if (s.createdRoomCodeOpen) {
        backActionsRef.current.clearPendingPrivateRoom(true);
        pushHistoryEntry('guard');
        return;
      }
      if (s.isMatchmaking) {
        backActionsRef.current.handleCancelMatchmaking();
        pushHistoryEntry('guard');
        return;
      }

      // 3) Return to previous tab / home screen
      if (s.activeTab !== 'home') {
        if (s.isOnlineMatch) {
          isHandlingPopRef.current = false;
          setConfirmDialog({
            title: 'Leave Online Match?',
            message: 'Leaving now will end this live match for both players.',
            cancelLabel: 'No',
            confirmLabel: 'Yes',
            onConfirm: () => {
              setConfirmDialog(null);
              handleExitOnlineRef.current(true);
              navStackRef.current = ['home'];
              setActiveTab('home');
            }
          });
          pushHistoryEntry('guard');
          return;
        }

        if (s.activeTab === 'arena' && s.hasCommunityOpp) {
          cleanupCommunityArena();
        }

        const stack = navStackRef.current;
        if (stack.length > 1) {
          stack.pop();
          const prevTab = stack[stack.length - 1] || 'home';
          setActiveTab(prevTab);
        } else {
          navStackRef.current = ['home'];
          setActiveTab('home');
        }
        pushHistoryEntry('guard');
        return;
      }

      // 4) On Home screen with no active modal/popup/room: show custom in-app exit confirmation
      isHandlingPopRef.current = false;
      setConfirmDialog({
        title: 'Leave App',
        message: 'Do you want to leave app?',
        cancelLabel: 'No',
        confirmLabel: 'Yes',
        onConfirm: () => {
          setConfirmDialog(null);
          exitGuardBypassRef.current = true;
          const bridge = (window as unknown as { AndroidSecurity?: { exitApp?: () => void } }).AndroidSecurity;
          if (bridge && typeof bridge.exitApp === 'function') {
            bridge.exitApp();
            return;
          }
          const navApp = (navigator as unknown as { app?: { exitApp?: () => void } }).app;
          if (navApp && typeof navApp.exitApp === 'function') {
            navApp.exitApp();
            return;
          }
          try {
            window.close();
          } catch {
            // ignore
          }
        }
      });

      pushHistoryEntry('guard');
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [pushHistoryEntry]);

  const handleCloseResultModal = useCallback(() => {
    setResultModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  /**
   * Simple 5-Match Unity Ads Rule (Online + Offline Combined):
   * - Ad-Free (Premium) users never see ads.
   * - Every 5 completed matches (bot, local 2P, or online), starting the 6th match calls the Unity Ad
   *   (Game ID: 800553499, Placement: Rewarded_Android, testMode: false).
   * - If internet is OFF, skip the ad cleanly and start the match immediately with zero errors.
   * - If internet is ON and VPN/Private DNS is active, show the blocker popup.
   */
  const runWithOnlineAdGate = (onProceed: () => void) => {
    if (isPremiumActiveNow(Boolean(profileRef.current.isPremium || profileRef.current.adFree), profileRef.current.premiumExpiry)) {
      onProceed();
      return;
    }

    if (!unityAdsService.isAdDue(false)) {
      onProceed();
      return;
    }

    // If device is offline, skip ad silently so offline play never breaks
    if (!unityAdsService.isDeviceOnline()) {
      unityAdsService.resetAdCounter();
      onProceed();
      return;
    }

    const security = unityAdsService.getSecurityBlockStatus();
    if (security.blocked) {
      pendingBlockedActionRef.current = () => runWithOnlineAdGate(onProceed);
      setVpnBlockState({ isOpen: true, reason: security.reason });
      return;
    }

    if (!unityAdsService.isBridgeAvailable()) {
      unityAdsService.resetAdCounter();
      onProceed();
      return;
    }

    if (unityAdsService.isInRetryCooldown()) {
      onProceed();
      return;
    }

    // Never block UI or open a blank container if an ad is not already pre-loaded
    try {
      if (!unityAdsService.isAdReady()) {
        unityAdsService.preloadAd();
        unityAdsService.resetAdCounter();
        onProceed();
        return;
      }
    } catch {
      unityAdsService.resetAdCounter();
      onProceed();
      return;
    }

    if (adInFlightRef.current) return;
    adInFlightRef.current = true;
    setResultModal((prev) => (prev.isOpen ? { isOpen: false, outcome: null, earnedXP: 0 } : prev));

    try {
      unityAdsService
        .showPreloadedAdIfReady()
        .then((outcome) => {
          if (outcome.blocked) {
            pendingBlockedActionRef.current = () => runWithOnlineAdGate(onProceed);
            setVpnBlockState({
              isOpen: true,
              reason: (outcome.reason as SecurityBlockReason) || 'vpn'
            });
            return;
          }
          unityAdsService.resetAdCounter();
          if (!outcome.shown && !outcome.skippedOffline) {
            unityAdsService.preloadAd();
          }
          onProceed();
        })
        .catch(() => {
          unityAdsService.resetAdCounter();
          unityAdsService.preloadAd();
          onProceed();
        })
        .finally(() => {
          adInFlightRef.current = false;
        });
    } catch {
      adInFlightRef.current = false;
      unityAdsService.resetAdCounter();
      onProceed();
    }
  };

  // Helper: Toast
  const addToast = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    const timerId = setTimeout(() => {
      toastTimersRef.current.delete(timerId);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
    toastTimersRef.current.add(timerId);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Sync theme, dark mode, and Android/iPhone system status & navigation bar colors automatically
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-dark', isDark ? 'true' : 'false');
    storage.set('theme', theme);
    storage.set('dark_mode', isDark);
    applySystemBarsTheme(theme, isDark);
  }, [theme, isDark]);

  useEffect(() => {
    sound.enabled = soundEnabled;
    storage.set('sound', soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    bgm.init();
  }, []);

  useEffect(() => {
    bgm.setEnabled(musicEnabled);
  }, [musicEnabled]);

  useEffect(() => {
    bgm.setVolume(musicVolume);
  }, [musicVolume]);

  useEffect(() => {
    haptics.enabled = hapticsEnabled;
    storage.set('haptics', hapticsEnabled);
  }, [hapticsEnabled]);

  // Cleanup active matchmaking / challenge / room waiters & timers on unmount
  useEffect(() => {
    return () => {
      if (matchmakingAbortRef.current) matchmakingAbortRef.current.cancelled = true;
      if (matchmakingTimerRef.current) clearInterval(matchmakingTimerRef.current);
      if (matchmakingCancelRef.current) matchmakingCancelRef.current().catch(() => {});
      if (outgoingChallengeUnsubRef.current) outgoingChallengeUnsubRef.current();
      if (outgoingChallengeTimerRef.current) clearTimeout(outgoingChallengeTimerRef.current);
      if (privateRoomWaiterRef.current) privateRoomWaiterRef.current();
      if (aiMoveTimerRef.current) clearTimeout(aiMoveTimerRef.current);
      if (communityChatTimerRef.current) clearTimeout(communityChatTimerRef.current);
      if (communityTypingTimerRef.current) clearTimeout(communityTypingTimerRef.current);
      if (pendingPostMatchTimerRef.current) clearTimeout(pendingPostMatchTimerRef.current);
      toastTimersRef.current.forEach((timerId) => clearTimeout(timerId));
      toastTimersRef.current.clear();
      unityAdsService.cancelActiveRequest();
    };
  }, []);

  // Refresh dynamic community stats & online rotation gently every 60s
  useEffect(() => {
    const id = setInterval(() => {
      setCommunityTick(Date.now());
    }, 60000);
    return () => clearInterval(id);
  }, []);

  // Mobile Soft Keyboard & Input Focus Manager:
  // Hides fixed BottomNav while typing and smoothly scrolls focused <main> inputs into view
  useEffect(() => {
    const isTextInputEl = (el: Element | null): el is HTMLElement => {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA') return true;
      if (tag === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        return !['file', 'checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color'].includes(type);
      }
      return false;
    };

    let blurTimer: any = null;
    let scrollTimer: any = null;
    let baselineHeight = typeof window !== 'undefined' ? window.innerHeight : 800;

    const scrollFocusedMainInput = () => {
      const active = document.activeElement;
      if (isTextInputEl(active) && active.closest('main')) {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          active.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 160);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (isTextInputEl(target)) {
        if (blurTimer) clearTimeout(blurTimer);
        setIsKeyboardOpen(true);
        if (target.closest('main')) {
          scrollFocusedMainInput();
        }
      }
    };

    const handleFocusOut = () => {
      if (blurTimer) clearTimeout(blurTimer);
      blurTimer = setTimeout(() => {
        if (!isTextInputEl(document.activeElement)) {
          setIsKeyboardOpen(false);
        }
      }, 120);
    };

    const handleNativeKeyboard = (e: Event) => {
      const detail = (e as CustomEvent<{ open?: boolean }>).detail;
      if (detail?.open) {
        setIsKeyboardOpen(true);
        scrollFocusedMainInput();
      } else {
        setIsKeyboardOpen(false);
      }
    };

    const handleViewportResize = () => {
      const vv = window.visualViewport;
      const currentH = vv ? vv.height : window.innerHeight;
      if (!isTextInputEl(document.activeElement) && currentH > baselineHeight) {
        baselineHeight = currentH;
      }
      const shrink = baselineHeight - currentH;
      if (shrink > 130) {
        setIsKeyboardOpen(true);
        scrollFocusedMainInput();
      } else if (shrink < 70 && !isTextInputEl(document.activeElement)) {
        setIsKeyboardOpen(false);
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('nativeKeyboard', handleNativeKeyboard);
    window.visualViewport?.addEventListener('resize', handleViewportResize);

    return () => {
      if (blurTimer) clearTimeout(blurTimer);
      if (scrollTimer) clearTimeout(scrollTimer);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('nativeKeyboard', handleNativeKeyboard);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
    };
  }, []);

  // Auth & Presence Initialization
  useEffect(() => {
    let presenceCleanup: any = null;
    const authTimeout = setTimeout(() => {
      setAuthReady(true);
      setIsRestoringSession(false);
    }, 4500);

    let unsubAuth: () => void = () => {};
    try {
      unsubAuth = initAuthListener(async (user) => {
        clearTimeout(authTimeout);
        setCurrentUser(user);
        setAuthReady(true);
        setIsRestoringSession(false);
        if (user) {
          if (!user.isAnonymous) {
            storage.set('signed_in_uid', user.uid);
            setHasChosenEntryMode(true);
          }
          try {
            // Lock permanent, immutable UIDs once and for all (PBX is permanently UID 1)
            await stabilizePermanentPlayerUids();

            // Load user profile & sync with Firestore
            const savedProf = storage.getProfile(user.uid);
            const synced = await syncUserProfile({
              ...savedProf,
              uid: user.uid,
              isGuest: Boolean(user.isAnonymous),
              displayName: user.displayName || savedProf.displayName
            });
            setProfile(synced);
            storage.saveProfile(synced);

            // Setup RTDB Presence
            presenceCleanup = setupPresence(user, synced);
          } catch (err) {
            console.warn('Auth profile sync notice:', err);
          }
        } else {
          // Confirmed signed-out state from Firebase
          storage.set('signed_in_uid', null);
          if (!profileRef.current.isGuest) {
            setHasChosenEntryMode(false);
          }
        }
      });
    } catch {
      clearTimeout(authTimeout);
      setAuthReady(true);
      setIsRestoringSession(false);
    }

    return () => {
      clearTimeout(authTimeout);
      unsubAuth();
      if (presenceCleanup) presenceCleanup();
    };
  }, []);

  // Enforce 30-day premiumExpiry on initial load (handles cached/offline expired or legacy accounts without expiry)
  useEffect(() => {
    if (profile.isPremium || profile.adFree) {
      if (!isPremiumActiveNow(true, profile.premiumExpiry)) {
        const expiredProf: UserProfile = {
          ...profileRef.current,
          isPremium: false,
          adFree: false
        };
        setProfile(expiredProf);
        storage.saveProfile(expiredProf);
      }
    }
  }, [profile.isPremium, profile.adFree, profile.premiumExpiry]);

  // Real-time Ad-Free / Upgrade Status Listener (30-day validity from approval)
  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous || profile.isGuest) {
      setUpgradeRequest(null);
      return;
    }

    const unsubUpgrade = listenToMyUpgradeStatus(currentUser.uid, ({ isPremium, premiumExpiry, request }) => {
      setUpgradeRequest(request);
      const wasActive = isPremiumActiveNow(Boolean(profileRef.current.isPremium || profileRef.current.adFree), profileRef.current.premiumExpiry);
      const nextExpiry = premiumExpiry ?? null;
      if (
        Boolean(profileRef.current.isPremium) !== isPremium ||
        (profileRef.current.premiumExpiry ?? null) !== nextExpiry
      ) {
        const updated: UserProfile = {
          ...profileRef.current,
          isPremium,
          adFree: isPremium,
          premiumExpiry: nextExpiry
        };
        setProfile(updated);
        storage.saveProfile(updated);
        if (isPremium && !wasActive) {
          unityAdsService.resetAdCounter();
          addToast('Ad-Free Pass Activated for 30 days!', 'success');
        } else if (!isPremium && wasActive) {
          addToast('Your 30-day Ad-Free pass has expired.', 'info');
        }
      }
    });

    return () => unsubUpgrade();
  }, [currentUser, profile.isGuest]);

  // Global Leaderboard Listener (Active for all users & guests)
  useEffect(() => {
    const unsubLeaderboard = listenToLeaderboard(
      (ranks) => {
        setLeaderboard(ranks);
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          setHasRulesPermissionNotice(true);
        }
      }
    );
    return () => unsubLeaderboard();
  }, []);

  // Listeners for Online Lobby (Registered Players Only)
  useEffect(() => {
    if (!currentUser || currentUser.isAnonymous || profile.isGuest) {
      setOnlinePlayers([]);
      setIncomingChallenge(null);
      return;
    }

    // Online players
    const unsubPlayers = listenToOnlinePlayers(currentUser.uid, (players) => {
      setOnlinePlayers(players);
    });

    // Incoming challenges
    const unsubChallenges = listenToIncomingChallenges(
      currentUser.uid,
      (challenge) => {
        if (challenge) {
          // Check if sender is blocked
          if ((profile.blockedUids || []).includes(challenge.senderUid)) {
            declineChallenge(currentUser.uid);
            return;
          }
          if (lastIncomingChallengeIdRef.current !== challenge.id) {
            lastIncomingChallengeIdRef.current = challenge.id;
            sound.playChallengeReceived();
            haptics.trigger([40, 60, 40]);
          }
          setIncomingChallenge(challenge);
        } else {
          lastIncomingChallengeIdRef.current = null;
          setIncomingChallenge(null);
        }
      },
      (err) => {
        if (err?.code === 'permission-denied') {
          setHasRulesPermissionNotice(true);
        }
      }
    );

    return () => {
      unsubPlayers();
      unsubChallenges();
    };
  }, [currentUser, profile.blockedUids, profile.isGuest]);

  const currentUserUid = currentUser?.uid as string | undefined;

  // Listen to Active Online Match (Dual-Channel: RTDB ~50ms WebSocket + Firestore + Resilient Watchdog)
  useEffect(() => {
    if (!activeOnlineMatchId) return;

    onlineMatchCutRef.current = false;
    onlineOpponentUidRef.current = null;

    const cleanupPresenceWatch = () => {
      if (onlinePresenceUnsubRef.current) {
        onlinePresenceUnsubRef.current();
        onlinePresenceUnsubRef.current = null;
      }
    };

    const cutMatchWithAlert = (message: string, notifyServerUid?: string, reason: 'left' | 'offline' = 'offline') => {
      if (onlineMatchCutRef.current) return;
      onlineMatchCutRef.current = true;
      cleanupPresenceWatch();
      sound.playDisconnect();
      haptics.trigger([70, 50, 110]);
      if (notifyServerUid) {
        exitOnlineMatch(activeOnlineMatchId, notifyServerUid, reason).catch(() => {});
      }
      addToast(message, 'error');
      handleExitOnlineRef.current(false);
    };

    const applyBoardAndRoundState = (params: {
      board: Board;
      currentTurn: Player;
      status: string;
      winner: Player | 'draw' | null;
      winningLine?: number[];
      round: number;
      exitedBy?: string;
      reason?: string;
      playerXUid?: string;
    }) => {
      if (onlineMatchCutRef.current) return;

      if (params.status === 'abandoned') {
        const leftByMe = params.exitedBy === currentUserUid;
        if (!leftByMe) {
          const effectiveSymbol: Player =
            myOnlineSymbol || (params.playerXUid === currentUserUid ? 'X' : 'O');
          const oppName = effectiveSymbol === 'X' ? onlineNamesRef.current.O : onlineNamesRef.current.X;
          const msg =
            params.reason === 'offline'
              ? `${oppName} went offline! Match ended.`
              : `${oppName} left the match! Match ended.`;
          cutMatchWithAlert(msg);
        } else {
          onlineMatchCutRef.current = true;
          cleanupPresenceWatch();
          addToast('You left the match.', 'info');
          handleExitOnlineRef.current(false);
        }
        return;
      }

      const incomingRound = Number(params.round || 1);
      const nextBoard = Array.isArray(params.board) ? params.board : Array(9).fill(null);
      const piecesCount = nextBoard.filter((c) => c !== null).length;

      // Monotonicity guard: ignore stale snapshots from an older round or fewer pieces in the same round
      if (incomingRound < onlineRoundRef.current) return;
      if (incomingRound === onlineRoundRef.current && piecesCount < prevOnlinePiecesRef.current && params.status !== 'completed') {
        return;
      }

      // If a brand new rematch round started, reset ALL per-round locks & UI cleanly
      if (incomingRound > onlineRoundRef.current) {
        onlineRoundRef.current = incomingRound;
        prevOnlinePiecesRef.current = 0;
        completedRoundKeyRef.current = null;
        moveInFlightRef.current = false;
        tapLockRef.current = false;
        isGameOverRef.current = false;
        setRestartRequestedByMe(false);
        setWinningLine([]);
        setIsGameOver(false);
        setResultModal((prev) => (prev.isOpen ? { isOpen: false, outcome: null, earnedXP: 0 } : prev));
      }

      // Play loud move sound when a new move arrives from the opponent (own move already played optimistically!)
      if (piecesCount > prevOnlinePiecesRef.current && piecesCount > 0) {
        const lastMovedSymbol: Player = params.currentTurn === 'X' ? 'O' : 'X';
        sound.playMove(lastMovedSymbol);
        haptics.trigger(25);
      }
      prevOnlinePiecesRef.current = piecesCount;

      // Update board & turn refs and state immediately
      boardRef.current = nextBoard;
      turnRef.current = params.currentTurn;
      setBoard(nextBoard);
      setCurrentTurn(params.currentTurn);
      setWinningLine(params.winningLine || []);

      // Match Completion or Active Rematch (guarded so dual RTDB+Firestore events NEVER double-count!)
      const roundKey = `${activeOnlineMatchId}_r${incomingRound}`;
      if (params.status === 'completed') {
        isGameOverRef.current = true;
        tapLockRef.current = true;
        setIsGameOver(true);
        if (completedRoundKeyRef.current !== roundKey) {
          completedRoundKeyRef.current = roundKey;
          const effectiveSymbol: Player =
            myOnlineSymbol || (params.playerXUid === currentUserUid ? 'X' : 'O');
          const won = params.winner === effectiveSymbol;
          const draw = params.winner === 'draw';
          const names = onlineNamesRef.current;
          const opponentName = effectiveSymbol === 'X' ? names.O : names.X;
          const winnerName =
            params.winner && params.winner !== 'draw' ? names[params.winner] : undefined;

          handleMatchEndedRef.current(
            draw ? 'draw' : won ? 'win' : 'loss',
            params.winner || 'draw',
            'Online Match',
            opponentName,
            winnerName,
            piecesCount
          );
        }
      } else if (params.status === 'active') {
        if (completedRoundKeyRef.current && completedRoundKeyRef.current !== roundKey) {
          completedRoundKeyRef.current = null;
        }
        isGameOverRef.current = false;
        tapLockRef.current = false;
        setIsGameOver(false);
        setWinningLine([]);
        setResultModal((prev) => (prev.isOpen ? { isOpen: false, outcome: null, earnedXP: 0 } : prev));
      }
    };

    // 1. Fast RTDB WebSocket Live Move Listener (~40-90ms latency!)
    const unsubLive = listenToLiveMatchMoves(activeOnlineMatchId, (live) => {
      applyBoardAndRoundState({
        board: live.board,
        currentTurn: live.currentTurn,
        status: live.status,
        winner: live.winner,
        winningLine: live.winningLine,
        round: live.round,
        exitedBy: live.exitedBy,
        reason: live.reason
      });
    });

    // 2. Authoritative Firestore Match Metadata + Fallback Sync Listener
    const unsubMatch = listenToMatch(activeOnlineMatchId, (matchData) => {
      if (!matchData) {
        if (!onlineMatchCutRef.current) {
          cutMatchWithAlert('Match is no longer available.');
        }
        return;
      }

      const nextNames = {
        X: matchData.playerXName || 'Player X',
        O: matchData.playerOName || 'Player O'
      };
      onlineNamesRef.current = nextNames;
      setPlayerNames(nextNames);

      if (matchData.roomCode) {
        setCurrentRoomCode(matchData.roomCode);
      }

      if (Array.isArray(matchData.restartRequests) && currentUserUid) {
        setRestartRequestedByMe(matchData.restartRequests.includes(currentUserUid));
      } else {
        setRestartRequestedByMe(false);
      }

      // Attach instant opponent offline / disconnect watcher once opponent UID is known
      if (currentUserUid && !onlineOpponentUidRef.current) {
        const oppUid =
          matchData.playerXUid === currentUserUid ? matchData.playerOUid : matchData.playerXUid;
        if (oppUid && oppUid !== currentUserUid) {
          onlineOpponentUidRef.current = oppUid;
          const oppName = matchData.playerXUid === currentUserUid ? nextNames.O : nextNames.X;
          cleanupPresenceWatch();
          onlinePresenceUnsubRef.current = setupMatchPresenceAndWatchOpponent(
            activeOnlineMatchId,
            currentUserUid,
            oppUid,
            () => {
              cutMatchWithAlert(`${oppName} went offline! Match ended.`, oppUid, 'offline');
            },
            () => adInFlightRef.current || isGameOverRef.current
          );
        }
      }

      applyBoardAndRoundState({
        board: Array.isArray(matchData.board) ? matchData.board : Array(9).fill(null),
        currentTurn: matchData.currentTurn,
        status: matchData.status,
        winner: matchData.winner,
        winningLine: matchData.winningLine,
        round: Number(matchData.round || 1),
        exitedBy: matchData.exitedBy,
        reason: (matchData as any).exitReason,
        playerXUid: matchData.playerXUid
      });
    });

    // 3. Detect if THIS device drops offline mid-match
    const handleMyOffline = () => {
      cutMatchWithAlert('You went offline! Match disconnected.');
    };
    window.addEventListener('offline', handleMyOffline);

    // 4. Chat listener + Real-time WhatsApp-style opponent typing listener
    const unsubChat = listenToChat(activeOnlineMatchId, (messages) => {
      setChatMessages(messages);
    });

    const unsubTyping = currentUserUid
      ? listenToOpponentTyping(activeOnlineMatchId, currentUserUid, (typerName) => {
          setOpponentTypingName(typerName);
        })
      : () => {};

    return () => {
      window.removeEventListener('offline', handleMyOffline);
      cleanupPresenceWatch();
      unsubLive();
      unsubMatch();
      unsubChat();
      unsubTyping();
      setOpponentTypingName(null);
      if (currentUserUid) {
        setMatchTypingStatus(activeOnlineMatchId, currentUserUid, false);
      }
    };
  }, [activeOnlineMatchId, myOnlineSymbol, currentUserUid]);

  // ==========================================
  // GAMEPLAY LOGIC
  // ==========================================

  const cancelPendingAIMove = () => {
    if (aiMoveTimerRef.current) {
      clearTimeout(aiMoveTimerRef.current);
      aiMoveTimerRef.current = null;
    }
  };

  const cancelPendingCommunityChat = () => {
    if (communityChatTimerRef.current) {
      clearTimeout(communityChatTimerRef.current);
      communityChatTimerRef.current = null;
    }
    if (communityTypingTimerRef.current) {
      clearTimeout(communityTypingTimerRef.current);
      communityTypingTimerRef.current = null;
    }
    pendingUserMessagesRef.current = [];
    setOpponentTypingName(null);
  };

  const clearAllMatchTimers = useCallback(() => {
    cancelPendingAIMove();
    if (pendingPostMatchTimerRef.current) {
      clearTimeout(pendingPostMatchTimerRef.current);
      pendingPostMatchTimerRef.current = null;
    }
    unityAdsService.cancelActiveRequest();
  }, []);

  const resetGame = useCallback(
    (options?: {
      clearCommunityChat?: boolean;
      clearScores?: boolean;
      nextMode?: GameMode;
      names?: { X: string; O: string };
      tab?: TabScreen;
    }) => {
      clearAllMatchTimers();
      if (options?.clearCommunityChat) {
        cancelPendingCommunityChat();
        setActiveCommunityOpponent(null);
        setChatMessages([]);
      }
      const emptyBoard: Board = Array(9).fill(null);
      boardRef.current = emptyBoard;
      turnRef.current = 'X';
      isGameOverRef.current = false;
      tapLockRef.current = false;
      moveInFlightRef.current = false;

      if (options?.nextMode) setGameMode(options.nextMode);
      setBoard(emptyBoard);
      setCurrentTurn('X');
      setWinningLine([]);
      setIsGameOver(false);
      setMoveHistory([]);
      setRestartRequestedByMe(false);
      setResultModal({ isOpen: false, outcome: null, earnedXP: 0 });
      if (options?.names) setPlayerNames(options.names);
      if (options?.clearScores) setScores({ X: 0, O: 0, draws: 0 });
      if (options?.tab) setActiveTab(options.tab);
    },
    [clearAllMatchTimers]
  );

  const startComputerMatch = () => {
    runWithOnlineAdGate(() => {
      resetGame({
        clearCommunityChat: true,
        clearScores: true,
        nextMode: 'computer',
        names: {
          X: profile.displayName || 'Player X',
          O: 'XO Bot'
        },
        tab: 'arena'
      });
    });
  };

  const startLocalMatch = (nameX: string, nameO: string) => {
    runWithOnlineAdGate(() => {
      resetGame({
        clearCommunityChat: true,
        clearScores: true,
        nextMode: 'local',
        names: {
          X: nameX,
          O: nameO
        },
        tab: 'arena'
      });
    });
  };

  const handleCellClick = (index: number) => {
    // Synchronous guard prevents double-taps and overlapping AI/player moves
    if (isGameOverRef.current || tapLockRef.current || isGameOver) return;
    const liveBoard = boardRef.current;
    const liveTurn = turnRef.current;
    if (liveBoard[index] !== null) return;

    if (gameMode === 'online') {
      if (!activeOnlineMatchId || !myOnlineSymbol || liveTurn !== myOnlineSymbol || moveInFlightRef.current) {
        return;
      }

      // Lock immediately so rapid double-taps cannot emit duplicate moves
      tapLockRef.current = true;
      moveInFlightRef.current = true;

      // 0ms Optimistic UI Update + Instant Loud Sound so tapping feels instantaneous!
      const prevBoard = [...liveBoard];
      const prevTurn = liveTurn;
      const optimisticBoard = [...liveBoard];
      optimisticBoard[index] = myOnlineSymbol;
      const nextPieces = optimisticBoard.filter((c) => c !== null).length;
      const nextTurn: Player = myOnlineSymbol === 'X' ? 'O' : 'X';
      const optimisticOutcome = checkWinner(optimisticBoard);

      sound.playMove(myOnlineSymbol);
      prevOnlinePiecesRef.current = nextPieces;
      boardRef.current = optimisticBoard;
      turnRef.current = nextTurn;
      setBoard(optimisticBoard);
      setCurrentTurn(nextTurn);
      if (optimisticOutcome) {
        isGameOverRef.current = true;
        setWinningLine(optimisticOutcome.line);
        setIsGameOver(true);
      }

      makeOnlineMove(activeOnlineMatchId, index, myOnlineSymbol, prevBoard, onlineRoundRef.current)
        .catch(() => {
          // Roll back cleanly if network write fails
          prevOnlinePiecesRef.current = prevBoard.filter((c) => c !== null).length;
          boardRef.current = prevBoard;
          turnRef.current = prevTurn;
          isGameOverRef.current = false;
          setBoard(prevBoard);
          setCurrentTurn(prevTurn);
          setWinningLine([]);
          setIsGameOver(false);
          addToast('Move failed. Check connection.', 'error');
        })
        .finally(() => {
          moveInFlightRef.current = false;
          if (!isGameOverRef.current) {
            tapLockRef.current = false;
          }
        });
      return;
    }

    // Prevent human tapping during AI's thinking turn
    if (gameMode === 'computer' && liveTurn !== 'X') return;

    tapLockRef.current = true;

    // Single Player or Local
    const newBoard = [...liveBoard];
    newBoard[index] = liveTurn;
    boardRef.current = newBoard;
    sound.playMove(liveTurn);
    setBoard(newBoard);
    setMoveHistory((prev) => [...prev, { index, player: liveTurn }]);

    const outcome = checkWinner(newBoard);
    if (outcome) {
      isGameOverRef.current = true;
      setIsGameOver(true);
      setWinningLine(outcome.line);
      const won = outcome.winner === 'X';
      const draw = outcome.winner === 'draw';

      if (gameMode === 'computer') {
        const res = draw ? 'draw' : won ? 'win' : 'loss';
        handleMatchEnded(
          res,
          outcome.winner,
          activeCommunityOpponent ? 'Online Challenge' : `AI (${aiDifficulty})`
        );
      } else {
        // Local 2-Player
        handleMatchEnded(
          draw ? 'draw' : 'win',
          outcome.winner,
          'Local 2P'
        );
      }
      return;
    }

    const nextTurn = liveTurn === 'X' ? 'O' : 'X';
    turnRef.current = nextTurn;
    setCurrentTurn(nextTurn);

    // Opponent / AI Response move (natural human cadence for challenged players, snappy 260ms for XO Bot)
    if (gameMode === 'computer' && nextTurn === 'O') {
      cancelPendingAIMove();
      const delayMs = activeCommunityOpponent ? 420 + Math.floor(Math.random() * 420) : 260;
      aiMoveTimerRef.current = setTimeout(() => {
        aiMoveTimerRef.current = null;
        executeAIMove(newBoard);
      }, delayMs);
    } else {
      tapLockRef.current = false;
    }
  };

  const executeAIMove = (currentBoard: Board) => {
    if (isGameOverRef.current || turnRef.current !== 'O') return;
    const aiMoveIndex = getAIMove(currentBoard, aiDifficulty, 'O', 'X');
    if (aiMoveIndex === -1 || currentBoard[aiMoveIndex] !== null) {
      tapLockRef.current = false;
      return;
    }

    const updatedBoard = [...currentBoard];
    updatedBoard[aiMoveIndex] = 'O';
    boardRef.current = updatedBoard;
    sound.playMove('O');
    setBoard(updatedBoard);
    setMoveHistory((prev) => [...prev, { index: aiMoveIndex, player: 'O' }]);

    const outcome = checkWinner(updatedBoard);
    if (outcome) {
      isGameOverRef.current = true;
      tapLockRef.current = true;
      setIsGameOver(true);
      setWinningLine(outcome.line);
      const draw = outcome.winner === 'draw';
      const res = draw ? 'draw' : outcome.winner === 'X' ? 'win' : 'loss';
      handleMatchEnded(
        res,
        outcome.winner,
        activeCommunityOpponent ? 'Online Challenge' : `AI (${aiDifficulty})`
      );
    } else {
      turnRef.current = 'X';
      tapLockRef.current = false;
      setCurrentTurn('X');
    }
  };

  const handleMatchEnded = (
    result: 'win' | 'loss' | 'draw',
    winner: Player | 'draw',
    modeDescription: string,
    opponentOverride?: string,
    winnerNameOverride?: string,
    movesOverride?: number
  ) => {
    isGameOverRef.current = true;
    tapLockRef.current = true;
    cancelPendingAIMove();

    // Award XP
    let earnedXP = 15;
    if (result === 'win') earnedXP += 45;
    if (result === 'draw') earnedXP += 15;
    if (modeDescription.includes('Hard') || modeDescription.includes('hard')) earnedXP += 20;

    // Show Result Modal SYNCHRONOUSLY (0ms delay, never blocked by ads, storage, or timers)
    const movesCount = movesOverride ?? moveHistoryLenRef.current + 1;
    setResultModal({
      isOpen: true,
      outcome: result,
      winnerName: winnerNameOverride ?? (winner !== 'draw' ? playerNames[winner] : undefined),
      earnedXP
    });

    // Update Scores in Arena
    if (winner !== 'draw') {
      setScores((prev) => ({
        ...prev,
        [winner]: prev[winner] + 1
      }));
    } else {
      setScores((prev) => ({
        ...prev,
        draws: prev.draws + 1
      }));
    }

    // Update Profile Stats using latest profileRef (consistent XP-based level everywhere)
    const updatedProf: UserProfile = { ...profileRef.current };
    updatedProf.matches = (updatedProf.matches || 0) + 1;
    updatedProf.xp = (updatedProf.xp || 0) + earnedXP;
    updatedProf.level = calculateLevelInfo(updatedProf.xp).level;

    if (result === 'win') {
      updatedProf.wins = (updatedProf.wins || 0) + 1;
      updatedProf.streak = (updatedProf.streak || 0) + 1;
      updatedProf.bestStreak = Math.max(updatedProf.streak, updatedProf.bestStreak || 0);

      if (gameMode === 'computer') {
        updatedProf.aiWins = (updatedProf.aiWins || 0) + 1;
      }
    } else if (result === 'loss') {
      updatedProf.losses = (updatedProf.losses || 0) + 1;
      updatedProf.streak = 0;
    } else {
      updatedProf.draws = (updatedProf.draws || 0) + 1;
      updatedProf.streak = 0;
    }

    setProfile(updatedProf);

    // Sound & Haptic
    if (result === 'win') {
      sound.playWinSound();
      haptics.trigger([50, 50, 100]);
    } else if (result === 'loss') {
      sound.playLoseSound();
      haptics.trigger([120, 80, 180]);
    } else if (result === 'draw') {
      sound.playDrawSound();
      haptics.trigger(60);
    }

    // Defer disk/network/ad counter work cleanly off the match-end paint frame (tracked for cleanup)
    const activeUserSnapshot = currentUser;
    const oppName = opponentOverride || playerNames.O;
    if (pendingPostMatchTimerRef.current) {
      clearTimeout(pendingPostMatchTimerRef.current);
    }
    pendingPostMatchTimerRef.current = setTimeout(() => {
      pendingPostMatchTimerRef.current = null;
      storage.saveProfile(updatedProf);
      if (activeUserSnapshot && !activeUserSnapshot.isAnonymous) {
        syncUserProfile(updatedProf);
      }

      // Simple 5-Match Rule: Only increment counter here — NEVER show an ad before Result Modal
      if (!isPremiumActiveNow(Boolean(updatedProf.isPremium || updatedProf.adFree), updatedProf.premiumExpiry)) {
        unityAdsService.recordMatchCompleted(false);
      }

      const record: MatchRecord = {
        id: 'M_' + Date.now().toString(36),
        date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        opponent: oppName,
        mode: modeDescription,
        result: result === 'win' ? 'Win' : result === 'loss' ? 'Loss' : 'Draw',
        moves: movesCount
      };
      storage.addHistory(record);
      setHistory(storage.getHistory());

      checkAchievements(updatedProf, result, modeDescription);
    }, 0);
  };

  const checkAchievements = (prof: UserProfile, result: string, mode: string) => {
    const newlyUnlocked: string[] = [];
    if (prof.wins >= 1 && storage.unlockAchievement('first_win')) {
      newlyUnlocked.push('First Blood');
    }
    if (prof.streak >= 3 && storage.unlockAchievement('win_streak_3')) {
      newlyUnlocked.push('Hot Streak');
    }
    if (prof.wins >= 5 && storage.unlockAchievement('five_wins')) {
      newlyUnlocked.push('Veteran Competitor');
    }
    if (prof.draws >= 1 && storage.unlockAchievement('first_draw')) {
      newlyUnlocked.push('Stalemate Master');
    }
    if (mode.toLowerCase().includes('hard') && result === 'win' && storage.unlockAchievement('beat_hard_ai')) {
      newlyUnlocked.push('Cyber Conqueror');
    }
    if (mode.toLowerCase().includes('online') && result === 'win' && storage.unlockAchievement('online_victor')) {
      newlyUnlocked.push('Global Dominator');
    }

    if (newlyUnlocked.length > 0) {
      setUnlockedAchievements(storage.getAchievements());
      newlyUnlocked.forEach((name) => addToast(`Achievement Unlocked: ${name}!`, 'success'));
    }
  };

  const handleUndoMove = () => {
    if (gameMode === 'online') {
      addToast('Undo is not permitted in online matches.', 'error');
      return;
    }
    if (moveHistory.length === 0 || isGameOverRef.current || isGameOver) return;
    cancelPendingAIMove();
    tapLockRef.current = false;

    if (gameMode === 'computer') {
      // Undo both AI move and Player move
      if (moveHistory.length >= 2) {
        const lastTwo = moveHistory.slice(-2);
        const newBoard = [...boardRef.current];
        newBoard[lastTwo[0].index] = null;
        newBoard[lastTwo[1].index] = null;
        boardRef.current = newBoard;
        turnRef.current = 'X';
        setBoard(newBoard);
        setMoveHistory((prev) => prev.slice(0, -2));
        setCurrentTurn('X');
      } else if (moveHistory.length === 1) {
        const last = moveHistory[0];
        const newBoard = [...boardRef.current];
        newBoard[last.index] = null;
        boardRef.current = newBoard;
        turnRef.current = 'X';
        setBoard(newBoard);
        setMoveHistory([]);
        setCurrentTurn('X');
      }
    } else {
      // Local
      const last = moveHistory[moveHistory.length - 1];
      const newBoard = [...boardRef.current];
      newBoard[last.index] = null;
      boardRef.current = newBoard;
      turnRef.current = last.player;
      setBoard(newBoard);
      setMoveHistory((prev) => prev.slice(0, -1));
      setCurrentTurn(last.player);
    }
  };

  const handleRestartGame = () => {
    if (gameMode === 'online' && restartRequestedByMe) {
      setResultModal({ isOpen: false, outcome: null, earnedXP: 0 });
      addToast('Already waiting for opponent to accept rematch...');
      return;
    }

    const executeRestart = () => {
      if (gameMode === 'online' && activeOnlineMatchId && currentUser) {
        clearAllMatchTimers();
        setResultModal({ isOpen: false, outcome: null, earnedXP: 0 });
        setRestartRequestedByMe(true);
        const matchIdSnapshot = activeOnlineMatchId;
        const roundSnapshot = onlineRoundRef.current;

        requestMatchRestart(matchIdSnapshot, currentUser.uid, roundSnapshot)
          .then((res) => {
            if (res.restarted) {
              setRestartRequestedByMe(false);
              addToast('New round started!', 'success');
            } else {
              addToast('Rematch requested. Waiting for opponent...');
            }
          })
          .catch((err: any) => {
            setRestartRequestedByMe(false);
            addToast(err?.message || 'Could not request rematch. Try again.', 'error');
          });
        return;
      }

      resetGame();
    };

    runWithOnlineAdGate(executeRestart);
  };

  const clearOutgoingChallenge = useCallback((cancelRemote: boolean = false) => {
    if (outgoingChallengeUnsubRef.current) {
      outgoingChallengeUnsubRef.current();
      outgoingChallengeUnsubRef.current = null;
    }
    if (outgoingChallengeTimerRef.current) {
      clearTimeout(outgoingChallengeTimerRef.current);
      outgoingChallengeTimerRef.current = null;
    }
    setOutgoingChallenge((prev) => {
      if (cancelRemote && prev && !isCommunityPlayerUid(prev.targetUid)) {
        cancelOutgoingChallenge(prev.targetUid, prev.id).catch(() => {});
      }
      return null;
    });
  }, []);

  const clearPendingPrivateRoom = useCallback((cancelRemote: boolean = false) => {
    if (privateRoomWaiterRef.current) {
      privateRoomWaiterRef.current();
      privateRoomWaiterRef.current = null;
    }
    if (cancelRemote && pendingRoomMatchIdRef.current && currentUser) {
      exitOnlineMatch(pendingRoomMatchIdRef.current, currentUser.uid).catch(() => {});
    }
    pendingRoomMatchIdRef.current = null;
    setCreatedRoomCode(null);
  }, [currentUser]);

  const enterOnlineArena = useCallback(
    (matchId: string, symbol: Player, roomCode?: string) => {
      completedRoundKeyRef.current = null;
      prevOnlinePiecesRef.current = 0;
      onlineRoundRef.current = 1;
      onlineOpponentUidRef.current = null;
      onlineMatchCutRef.current = false;
      setCurrentRoomCode(roomCode);
      setMyOnlineSymbol(symbol);
      setActiveOnlineMatchId(matchId);
      resetGame({
        clearCommunityChat: true,
        clearScores: true,
        nextMode: 'online',
        tab: 'arena'
      });
    },
    [resetGame]
  );

  const handleExitOnline = (notifyServer: boolean = true) => {
    if (onlinePresenceUnsubRef.current) {
      onlinePresenceUnsubRef.current();
      onlinePresenceUnsubRef.current = null;
    }
    if (notifyServer && activeOnlineMatchId && currentUser) {
      exitOnlineMatch(activeOnlineMatchId, currentUser.uid, 'left');
    }
    completedRoundKeyRef.current = null;
    prevOnlinePiecesRef.current = 0;
    onlineRoundRef.current = 1;
    onlineOpponentUidRef.current = null;
    onlineMatchCutRef.current = false;
    setActiveOnlineMatchId(null);
    setMyOnlineSymbol(undefined);
    setCurrentRoomCode(undefined);
    resetGame({
      clearCommunityChat: true,
      nextMode: 'computer',
      tab: 'online'
    });
  };

  // Keep latest handlers in refs so long-lived online match listeners never invoke stale closures
  handleMatchEndedRef.current = handleMatchEnded;
  handleExitOnlineRef.current = handleExitOnline;

  // ==========================================
  // ONLINE MULTIPLAYER ACTIONS
  // ==========================================

  const startMatchmakingFlow = async () => {
    if (isMatchmaking) return;

    // Cancel any other pending invite/room before entering Quick Match queue
    clearOutgoingChallenge(true);
    clearPendingPrivateRoom(true);

    const abortSignal = { cancelled: false };
    matchmakingAbortRef.current = abortSignal;

    haptics.trigger([30, 40, 30]);
    setIsMatchmaking(true);
    setMatchmakingTime(0);
    addToast('Quick Match started! Searching for opponent...');

    if (matchmakingTimerRef.current) {
      clearInterval(matchmakingTimerRef.current);
    }
    matchmakingTimerRef.current = setInterval(() => {
      setMatchmakingTime((t) => t + 1);
    }, 1000);

    try {
      const queueHandler = await joinMatchmakingQueue(
        profileRef.current,
        (matchId, role) => {
          if (abortSignal.cancelled) return;
          if (matchmakingTimerRef.current) {
            clearInterval(matchmakingTimerRef.current);
            matchmakingTimerRef.current = null;
          }
          matchmakingCancelRef.current = null;
          matchmakingAbortRef.current = null;
          setIsMatchmaking(false);
          sound.playJoin();
          haptics.trigger([40, 40, 80]);
          addToast('Match found! Entering arena...', 'success');
          enterOnlineArena(matchId, role);
        },
        () => {},
        abortSignal
      );

      // If user clicked Cancel while joinMatchmakingQueue was still in flight, clean up immediately!
      if (abortSignal.cancelled) {
        queueHandler.cancel().catch(() => {});
        return;
      }

      matchmakingCancelRef.current = queueHandler.cancel;
    } catch (err: any) {
      if (abortSignal.cancelled) return;
      if (matchmakingTimerRef.current) {
        clearInterval(matchmakingTimerRef.current);
        matchmakingTimerRef.current = null;
      }
      matchmakingAbortRef.current = null;
      setIsMatchmaking(false);
      addToast(`Matchmaking error: ${err.message}`, 'error');
    }
  };

  const handleStartMatchmaking = () => {
    if (isMatchmaking) return;
    runWithOnlineAdGate(() => {
      void startMatchmakingFlow();
    });
  };

  const handleCancelMatchmaking = () => {
    // 0ms INSTANT synchronous UI cancel (never hangs waiting for Firestore network cleanup!)
    if (matchmakingAbortRef.current) {
      matchmakingAbortRef.current.cancelled = true;
      matchmakingAbortRef.current = null;
    }
    if (matchmakingTimerRef.current) {
      clearInterval(matchmakingTimerRef.current);
      matchmakingTimerRef.current = null;
    }
    const cancelFn = matchmakingCancelRef.current;
    matchmakingCancelRef.current = null;

    setIsMatchmaking(false);
    setMatchmakingTime(0);
    addToast('Matchmaking cancelled.');

    // Fire-and-forget Firestore ticket cleanup in background
    if (cancelFn) {
      cancelFn().catch(() => {});
    }
  };

  const startCreatePrivateRoomFlow = async () => {
    try {
      clearPendingPrivateRoom(true);
      clearOutgoingChallenge(true);

      const { matchId, roomCode } = await createPrivateRoom(profileRef.current);
      pendingRoomMatchIdRef.current = matchId;
      setCreatedRoomCode(roomCode);
      addToast(`Room ${roomCode} created! Share with your friend.`);

      // Listen for friend joining and immediately unsubscribe once joined
      const unsubWaiter = listenToMatch(matchId, (matchData) => {
        if (!matchData || matchData.status === 'abandoned') {
          clearPendingPrivateRoom(false);
          return;
        }
        if (matchData.status === 'active' && matchData.playerOUid) {
          clearPendingPrivateRoom(false);
          sound.playJoin();
          haptics.trigger([40, 40, 80]);
          addToast(`${matchData.playerOName} joined your room!`, 'success');
          enterOnlineArena(matchId, 'X', roomCode);
        }
      });
      privateRoomWaiterRef.current = unsubWaiter;
    } catch (err: any) {
      addToast(`Failed to create room: ${err.message}`, 'error');
    }
  };

  const handleCreatePrivateRoom = () => {
    runWithOnlineAdGate(() => {
      void startCreatePrivateRoomFlow();
    });
  };

  const startJoinPrivateRoomFlow = async (code: string) => {
    try {
      clearPendingPrivateRoom(true);
      clearOutgoingChallenge(true);
      const matchId = await joinPrivateRoom(code, profileRef.current);
      sound.playJoin();
      haptics.trigger([40, 40, 80]);
      addToast('Joined private room!', 'success');
      enterOnlineArena(matchId, 'O', code.trim().toUpperCase());
    } catch (err: any) {
      addToast(err.message || 'Could not join room', 'error');
    }
  };

  const handleJoinPrivateRoom = (code: string) => {
    runWithOnlineAdGate(() => {
      void startJoinPrivateRoomFlow(code);
    });
  };

  const startSendChallengeFlow = async (targetUid: string, targetName: string) => {
    try {
      clearOutgoingChallenge(true);
      clearPendingPrivateRoom(true);
      if (isMatchmaking) {
        handleCancelMatchmaking();
      }

      sound.playChallengeSent();
      haptics.trigger(30);

      // Direct challenge to an active dynamic community competitor
      if (isCommunityPlayerUid(targetUid)) {
        const simChallengeId = `sim_ch_${Date.now()}`;
        setOutgoingChallenge({ id: simChallengeId, targetUid, targetName });
        addToast(`Challenge sent to ${targetName}! Waiting for acceptance...`);

        outgoingChallengeTimerRef.current = setTimeout(() => {
          clearOutgoingChallenge(false);
          sound.playJoin();
          haptics.trigger([40, 40, 80]);
          addToast(`${targetName} accepted! Entering match...`, 'success');
          cancelPendingAIMove();
          cancelPendingCommunityChat();
          setAiDifficulty(getCommunityPlayerSkill(targetUid));
          setActiveCommunityOpponent({ uid: targetUid, name: targetName });
          setChatMessages([]);
          setGameMode('computer');
          setBoard(Array(9).fill(null));
          setCurrentTurn('X');
          setWinningLine([]);
          setIsGameOver(false);
          setMoveHistory([]);
          setPlayerNames({
            X: profileRef.current.displayName || 'Player X',
            O: targetName
          });
          setScores({ X: 0, O: 0, draws: 0 });
          setActiveTab('arena');
        }, 1600);
        return;
      }

      const challengeId = await sendDirectChallenge(targetUid, profileRef.current);
      setOutgoingChallenge({ id: challengeId, targetUid, targetName });
      addToast(`Challenge sent to ${targetName}! Waiting for acceptance...`);

      // Listen on target's challenge doc so CHALLENGER ALSO enters the match immediately when accepted!
      const unsubOut = listenToOutgoingChallenge(
        targetUid,
        challengeId,
        (matchId) => {
          clearOutgoingChallenge(false);
          sound.playJoin();
          haptics.trigger([40, 40, 80]);
          addToast(`${targetName} accepted! Entering match...`, 'success');
          enterOnlineArena(matchId, 'X');
        },
        () => {
          clearOutgoingChallenge(false);
          addToast(`${targetName} declined your challenge.`, 'info');
        }
      );
      outgoingChallengeUnsubRef.current = unsubOut;

      // Auto-expire unanswered challenge after 60 seconds
      outgoingChallengeTimerRef.current = setTimeout(() => {
        clearOutgoingChallenge(true);
        addToast(`Challenge to ${targetName} expired.`, 'info');
      }, 60000);
    } catch (err: any) {
      addToast(`Challenge failed: ${err.message}`, 'error');
    }
  };

  const handleSendChallenge = (targetUid: string, targetName: string) => {
    runWithOnlineAdGate(() => {
      void startSendChallengeFlow(targetUid, targetName);
    });
  };

  const startAcceptChallengeFlow = async (challenge: DirectChallenge) => {
    try {
      clearOutgoingChallenge(true);
      clearPendingPrivateRoom(true);
      if (isMatchmaking) {
        handleCancelMatchmaking();
      }

      const matchId = await acceptChallenge(challenge, profileRef.current);
      sound.playJoin();
      haptics.trigger([40, 40, 80]);
      setIncomingChallenge(null);
      addToast('Challenge accepted! Entering match...', 'success');
      enterOnlineArena(matchId, 'O');
    } catch (err: any) {
      setIncomingChallenge(null);
      addToast(`Error: ${err.message}`, 'error');
    }
  };

  const handleAcceptChallenge = (challenge: DirectChallenge) => {
    runWithOnlineAdGate(() => {
      void startAcceptChallengeFlow(challenge);
    });
  };

  const handleDeclineChallenge = async (_challenge: DirectChallenge) => {
    if (currentUser) {
      await declineChallenge(currentUser.uid);
    }
    setIncomingChallenge(null);
    addToast('Challenge declined.');
  };

  backActionsRef.current = {
    clearOutgoingChallenge,
    clearPendingPrivateRoom,
    handleCancelMatchmaking,
    handleDeclineChallenge
  };

  const handleSendChatMessage = (text: string) => {
    if (activeOnlineMatchId && currentUser) {
      setMatchTypingStatus(activeOnlineMatchId, currentUser.uid, false);
      sendChatMessage(activeOnlineMatchId, text, currentUser.uid, profile.displayName || 'Player');
      return;
    }

    if (activeCommunityOpponent) {
      const opp = activeCommunityOpponent;
      const mySenderUid = currentUser?.uid || profile.uid || 'me';
      const myMsg: ChatMessage = {
        id: 'local_msg_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        senderUid: mySenderUid,
        senderName: profile.displayName || 'Player',
        text,
        timestamp: Date.now()
      };
      setChatMessages((prev) => [...prev, myMsg]);

      // Combine rapid consecutive messages cleanly & reply with realistic human reading + typing dots
      if (communityChatTimerRef.current) {
        clearTimeout(communityChatTimerRef.current);
        communityChatTimerRef.current = null;
      }
      if (communityTypingTimerRef.current) {
        clearTimeout(communityTypingTimerRef.current);
        communityTypingTimerRef.current = null;
      }

      pendingUserMessagesRef.current = [...pendingUserMessagesRef.current, text].slice(-3);
      const combinedUserText = pendingUserMessagesRef.current.join(' ');
      const myPlayerName = profileRef.current.displayName || 'Player';
      const recentBotTexts = chatMessagesRef.current
        .filter((m) => m.senderUid === opp.uid)
        .map((m) => m.text);

      const replyText = getCommunityChatReply(
        combinedUserText,
        opp.uid,
        opp.name,
        myPlayerName,
        recentBotTexts,
        {
          scoreX: scoresRef.current.X,
          scoreO: scoresRef.current.O,
          movesCount: moveHistoryLenRef.current,
          isGameOver
        }
      );

      const { readDelayMs, typingDurationMs } = getRealisticChatTimings(replyText);

      // Phase 1: Natural reading pause before opponent starts typing
      communityTypingTimerRef.current = setTimeout(() => {
        communityTypingTimerRef.current = null;
        setOpponentTypingName(opp.name);

        // Phase 2: Realistic mobile typing duration with live WhatsApp-style dots
        communityChatTimerRef.current = setTimeout(() => {
          communityChatTimerRef.current = null;
          pendingUserMessagesRef.current = [];
          setOpponentTypingName(null);
          sound.playClick();
          setChatMessages((prev) => [
            ...prev,
            {
              id: 'sim_reply_' + Date.now().toString(36),
              senderUid: opp.uid,
              senderName: opp.name,
              text: replyText,
              timestamp: Date.now()
            }
          ]);
        }, typingDurationMs);
      }, readDelayMs);
    }
  };

  const handleChatTypingChange = useCallback(
    (isTyping: boolean) => {
      if (gameMode === 'online' && activeOnlineMatchId && currentUser) {
        setMatchTypingStatus(
          activeOnlineMatchId,
          currentUser.uid,
          isTyping,
          profileRef.current.displayName || 'Opponent'
        );
      }
    },
    [gameMode, activeOnlineMatchId, currentUser]
  );

  // Theme Cycling
  const handleThemeCycle = () => {
    const themes: AppTheme[] = ['crimson', 'ocean', 'emerald', 'light', 'neon', 'black'];
    const labels: Record<AppTheme, string> = {
      crimson: 'Arcade Berry',
      ocean: 'Sky Kingdom',
      emerald: 'Jungle Quest',
      light: 'Playroom',
      neon: 'Cyber Arcade',
      black: 'Obsidian Pro'
    };
    const nextIdx = (themes.indexOf(theme) + 1) % themes.length;
    const nextTheme = themes[nextIdx];
    setTheme(nextTheme);
    addToast(`Theme: ${labels[nextTheme]}`);
  };

  // Highest real player level so Top 20 community veterans always stay adaptively ahead (Level 100+)
  const highestRealLevel = useMemo(() => {
    let maxLvl = profile.level || 1;
    leaderboard.forEach((p) => {
      if (p.uid && !isCommunityPlayerUid(p.uid)) {
        maxLvl = Math.max(maxLvl, p.level || 1);
      }
    });
    return maxLvl;
  }, [leaderboard, profile.level]);

  // Merge real Firebase leaderboard with Level 100+ daily-growing community players (Strictly Top 20: #1 Anmol, #2 Joban)
  const mergedLeaderboard = useMemo(() => {
    const byUid = new Map<string, UserProfile>();
    const communityProfiles = getDynamicCommunityProfiles(communityTick, highestRealLevel);
    communityProfiles.forEach((p) => {
      if (p.uid) byUid.set(p.uid, p);
    });
    leaderboard.forEach((p) => {
      if (p.uid) byUid.set(p.uid, p);
    });
    const all = Array.from(byUid.values());
    const top1 = all.find((p) => p.uid === 'sim_anmol');
    const top2 = all.find((p) => p.uid === 'sim_joban');
    const rest = all
      .filter((p) => p.uid !== 'sim_anmol' && p.uid !== 'sim_joban')
      .sort((a, b) => (b.level || 1) - (a.level || 1) || (b.xp || 0) - (a.xp || 0));
    return [...(top1 ? [top1] : []), ...(top2 ? [top2] : []), ...rest].slice(0, 20);
  }, [leaderboard, communityTick, highestRealLevel]);

  // Merge real online Firebase players (always listed first!) with dynamically varying active players (4-18)
  const mergedOnlinePlayers = useMemo(() => {
    const result: OnlinePlayer[] = [];
    const seen = new Set<string>();
    onlinePlayers.forEach((p) => {
      if (p.uid && p.uid !== currentUser?.uid && !seen.has(p.uid)) {
        seen.add(p.uid);
        result.push(p);
      }
    });
    getDynamicCommunityOnlinePlayers(communityTick, highestRealLevel, sessionRosterSeed).forEach((p) => {
      if (p.uid && !seen.has(p.uid)) {
        seen.add(p.uid);
        result.push(p);
      }
    });
    return result;
  }, [onlinePlayers, communityTick, highestRealLevel, sessionRosterSeed, currentUser?.uid]);

  const handleSplashComplete = useCallback(() => {
    setIsAppLoading(false);
  }, []);

  if (isAppLoading || !authReady) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  const isSignedInAccount = Boolean(
    (currentUser && !currentUser.isAnonymous) || (isRestoringSession && !profile.isGuest)
  );
  const isGuestSession = !isSignedInAccount;
  const showEntryGate = !isSignedInAccount && !hasChosenEntryMode;

  const navigateToTab = (tab: TabScreen) => {
    if (activeTab === 'arena' && gameMode === 'online' && tab !== 'arena') {
      setConfirmDialog({
        title: 'Leave Online Match?',
        message: 'Leaving now will end this live match for both players.',
        confirmLabel: 'Leave Match',
        onConfirm: () => {
          setConfirmDialog(null);
          handleExitOnline(true);
          setActiveTab(tab);
        }
      });
      return;
    }
    if (activeTab === 'arena' && activeCommunityOpponent && tab !== 'arena') {
      cancelPendingAIMove();
      cancelPendingCommunityChat();
      setActiveCommunityOpponent(null);
      setChatMessages([]);
    }
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen flex flex-col max-w-lg mx-auto relative select-none">
      {/* Toast notifications */}
      <ToastContainer toasts={toasts} onDismiss={removeToast} />

      {/* Top Header */}
      <Header
        currentTheme={theme}
        isDark={isDark}
        onThemeCycle={handleThemeCycle}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        musicEnabled={musicEnabled}
        onToggleMusic={() => setMusicEnabled((prev) => !prev)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onGoHome={() => navigateToTab('home')}
        onOpenSettings={() => navigateToTab(activeTab === 'settings' ? 'home' : 'settings')}
        onOpenTutorial={() => setOnboardingOpen(true)}
        activeTab={activeTab}
        isLoggedIn={isSignedInAccount}
        userDisplayName={profile.displayName}
      />



      {/* Main Content Area */}
      <main className={`flex-1 px-4 py-4 overflow-x-hidden ${isKeyboardOpen ? 'pb-6' : 'pb-28'}`}>
        {activeTab === 'home' && (
          <HomeScreen
            profile={profile}
            onLaunchComputer={startComputerMatch}
            onLaunchLocal={() => setLocalSetupOpen(true)}
            onLaunchOnline={() => setActiveTab('online')}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'arena' && (
          <GameArena
            mode={gameMode}
            aiDifficulty={aiDifficulty}
            onChangeAIDifficulty={(diff) => {
              setAiDifficulty(diff);
              handleRestartGame();
              addToast(`AI Difficulty: ${diff.toUpperCase()}`);
            }}
            playerXName={playerNames.X}
            playerOName={playerNames.O}
            scoreX={scores.X}
            scoreO={scores.O}
            currentTurn={currentTurn}
            mySymbol={myOnlineSymbol}
            board={board}
            winningLine={winningLine}
            isGameOver={isGameOver}
            onCellClick={handleCellClick}
            onUndo={handleUndoMove}
            onRestart={handleRestartGame}
            onExit={() => {
              if (gameMode === 'online') {
                handleExitOnline();
              } else if (activeCommunityOpponent) {
                cancelPendingAIMove();
                cancelPendingCommunityChat();
                setActiveCommunityOpponent(null);
                setChatMessages([]);
                setActiveTab('online');
              } else {
                setActiveTab('home');
              }
            }}
            roomCode={currentRoomCode}
            chatMessages={chatMessages}
            onSendMessage={handleSendChatMessage}
            myUid={currentUser?.uid || profile.uid}
            restartRequestedByMe={restartRequestedByMe}
            isCommunityMatch={Boolean(activeCommunityOpponent)}
            opponentTypingName={opponentTypingName}
            onTypingChange={handleChatTypingChange}
          />
        )}

        {activeTab === 'online' && (
          <OnlineLobby
            profile={profile}
            onlinePlayers={mergedOnlinePlayers}
            isMatchmaking={isMatchmaking}
            matchmakingTime={matchmakingTime}
            onStartMatchmaking={handleStartMatchmaking}
            onCancelMatchmaking={handleCancelMatchmaking}
            onCreatePrivateRoom={handleCreatePrivateRoom}
            onJoinPrivateRoom={handleJoinPrivateRoom}
            onSendChallenge={handleSendChallenge}
            outgoingChallenge={outgoingChallenge}
            onCancelOutgoingChallenge={() => {
              clearOutgoingChallenge(true);
              addToast('Challenge cancelled.');
            }}
            createdRoomCode={createdRoomCode}
            onCancelRoom={() => {
              clearPendingPrivateRoom(true);
              addToast('Room cancelled.');
            }}
            onRefreshPlayers={async () => {
              const latest = await fetchOnlinePlayersOnce();
              setOnlinePlayers(latest);
              setCommunityTick(Date.now());
              setSessionRosterSeed((s) => s + 1 + Math.floor(Math.random() * 97));
              addToast('Refreshed active players list.');
            }}
            myUid={currentUser?.uid}
            isGuest={isGuestSession}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryScreen
            history={history}
            onClearHistory={() => {
              storage.clearHistory();
              setHistory([]);
              addToast('Local history cleared.');
            }}
          />
        )}

        {activeTab === 'ranks' && (
          <LeaderboardScreen
            players={mergedLeaderboard}
            currentUid={currentUser?.uid || profile.uid}
            isGuest={isGuestSession}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileScreen
            profile={profile}
            unlockedAchievements={unlockedAchievements}
            history={history}
            onClearHistory={() => {
              storage.clearHistory();
              setHistory([]);
              addToast('Match history cleared.');
            }}
            onSaveProfile={async (displayName, avatarUrl, avatarEmoji) => {
              const isRealUser = Boolean(currentUser && !currentUser.isAnonymous);
              const updated = {
                ...profile,
                displayName,
                avatarUrl,
                avatarEmoji,
                isGuest: !isRealUser
              };
              setProfile(updated);
              storage.saveProfile(updated);
              if (currentUser) {
                const synced = await syncUserProfile(updated, true);
                setProfile(synced);
                storage.saveProfile(synced);
                setupPresence(currentUser, synced);
              }
              // Immediately update leaderboard state so new avatar emoji shows right away!
              setLeaderboard((prev) =>
                prev.map((p) =>
                  p.uid === currentUser?.uid
                    ? { ...p, displayName, avatarUrl, avatarEmoji }
                    : p
                )
              );
              addToast('Profile updated successfully!', 'success');
            }}
            onOpenAuth={() => setAuthModalOpen(true)}
            isLoggedIn={isSignedInAccount}
            email={currentUser?.email}
            upgradeStatus={upgradeRequest?.status ?? null}
            onOpenUpgrade={() => setUpgradeModalOpen(true)}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            currentTheme={theme}
            onThemeChange={setTheme}
            isDark={isDark}
            onToggleDark={setIsDark}
            soundEnabled={soundEnabled}
            onToggleSound={setSoundEnabled}
            musicEnabled={musicEnabled}
            onToggleMusic={setMusicEnabled}
            musicVolume={musicVolume}
            onMusicVolumeChange={setMusicVolume}
            hapticsEnabled={hapticsEnabled}
            onToggleHaptics={setHapticsEnabled}
            onResetData={() => {
              setConfirmDialog({
                title: 'Reset Local Data?',
                message: 'This will reset all your local game stats, achievements, and match history.',
                confirmLabel: 'Reset All',
                onConfirm: () => {
                  setConfirmDialog(null);
                  storage.clearAll();
                  window.location.reload();
                }
              });
            }}
            onSignOut={async () => {
              clearOutgoingChallenge(true);
              clearPendingPrivateRoom(true);
              if (isMatchmaking) {
                await handleCancelMatchmaking();
              }
              const wasGuest = Boolean(profile.isGuest || currentUser?.isAnonymous);
              storage.set('signed_in_uid', null);
              setIsRestoringSession(false);
              await logOut(wasGuest);
              const freshProf = storage.getProfile();
              setProfile(freshProf);
              setHasChosenEntryMode(false);
              addToast(wasGuest ? 'Guest session erased permanently.' : 'Signed out successfully.');
            }}
            isLoggedIn={isSignedInAccount}
            isGuest={isGuestSession}
            isPremium={isPremiumActiveNow(Boolean(profile.isPremium || profile.adFree), profile.premiumExpiry)}
            premiumExpiry={profile.premiumExpiry}
            premiumPrice={premiumPrice}
            upgradeStatus={upgradeRequest?.status ?? null}
            onOpenUpgrade={() => setUpgradeModalOpen(true)}
            isAdmin={isAuthorizedAdminUser(currentUser)}
            onOpenAdmin={() => {
              setAdminInitialUnlocked(true);
              setAdminModalOpen(true);
            }}
          />
        )}
      </main>

      {/* Bottom Navigation (Automatically hidden while mobile soft keyboard is open so inputs never get squished) */}
      {!isKeyboardOpen && (
        <BottomNav
          activeTab={activeTab}
          onTabChange={navigateToTab}
          onlinePlayerCount={mergedOnlinePlayers.length}
        />
      )}

      {/* In-App Confirmation Dialog */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
        >
          <div className="card-3d w-full max-w-xs p-6 flex flex-col items-center text-center">
            <h3 className="font-display font-bold text-xl" style={{ color: 'var(--text-main)' }}>
              {confirmDialog.title}
            </h3>
            <p className="text-xs font-medium mt-2 mb-5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {confirmDialog.message}
            </p>
            <div className="flex w-full gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setConfirmDialog(null);
                }}
                className="btn-3d-surface flex-1 py-2.5 text-xs font-bold"
              >
                {confirmDialog.cancelLabel || 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  confirmDialog.onConfirm();
                }}
                className="btn-3d flex-1 py-2.5 text-xs font-display font-bold"
                style={{
                  background: 'linear-gradient(180deg, #f43f5e, #e11d48)',
                  borderBottom: '4px solid #9f1239'
                }}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Result Modal */}
      <ResultModal
        isOpen={resultModal.isOpen}
        outcome={resultModal.outcome}
        winnerName={resultModal.winnerName}
        earnedXP={resultModal.earnedXP}
        onPlayAgain={handleRestartGame}
        onClose={handleCloseResultModal}
      />

      {/* Challenge Invitation Modal */}
      <ChallengeModal
        challenge={incomingChallenge}
        onAccept={handleAcceptChallenge}
        onDecline={handleDeclineChallenge}
      />

      {/* Local 2-Player Name Setup Modal */}
      <LocalSetupModal
        isOpen={localSetupOpen}
        defaultNameX={profile.displayName || 'Player 1'}
        onStart={(nameX, nameO) => {
          setLocalSetupOpen(false);
          startLocalMatch(nameX, nameO);
        }}
        onCancel={() => setLocalSetupOpen(false)}
      />

      {/* Authentication Modal (Startup Entry Gate or On-Demand Sign In) */}
      <AuthModal
        isOpen={showEntryGate || authModalOpen}
        isEntryGate={showEntryGate}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={async (email, pass) => {
          const res: any = await loginWithEmail(email, pass);
          const uid = res?.user?.uid || res?.uid;
          if (uid) storage.set('signed_in_uid', uid);
          setSessionRosterSeed((s) => s + 1 + Math.floor(Math.random() * 97));
          setHasChosenEntryMode(true);
          addToast('Signed in successfully!', 'success');
        }}
        onRegister={async (email, pass, fullName, avatarEmoji) => {
          const res: any = await registerWithEmail(email, pass, fullName, avatarEmoji);
          const uid = res?.user?.uid || res?.uid;
          if (uid) storage.set('signed_in_uid', uid);
          setSessionRosterSeed((s) => s + 1 + Math.floor(Math.random() * 97));
          setHasChosenEntryMode(true);
          addToast('Account created and verified!', 'success');
        }}
        onContinueGuest={() => {
          storage.set('signed_in_uid', null);
          setIsRestoringSession(false);
          const guestProf = storage.getProfile();
          guestProf.isGuest = true;
          delete guestProf.numericUid;
          storage.saveProfile(guestProf);
          setProfile({ ...guestProf });
          setSessionRosterSeed((s) => s + 1 + Math.floor(Math.random() * 97));
          setHasChosenEntryMode(true);
          addToast('Playing as Guest (No ID).');
        }}
      />

      {/* OS-Level VPN & Private DNS Blocker Modal */}
      <VpnDnsBlockerModal
        isOpen={vpnBlockState.isOpen}
        reason={vpnBlockState.reason}
        onRetry={() => {
          const sec = unityAdsService.getSecurityBlockStatus();
          if (sec.blocked) {
            setVpnBlockState({ isOpen: true, reason: sec.reason });
            addToast('Please turn off VPN / Private DNS first.', 'error');
            return;
          }
          setVpnBlockState({ isOpen: false, reason: '' });
          unityAdsService.preloadAd();
          const pending = pendingBlockedActionRef.current;
          pendingBlockedActionRef.current = null;
          if (pending) pending();
        }}
        onClose={() => {
          pendingBlockedActionRef.current = null;
          setVpnBlockState({ isOpen: false, reason: '' });
        }}
      />

      {/* Ad-Free Upgrade Modal (Live Synced QR + UPI + Proof Verification) */}
      <UpgradeModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        profile={profile}
        isLoggedIn={isSignedInAccount}
        premiumPrice={premiumPrice}
        upiId={liveUpiId}
        qrImageUrl={liveQrImageUrl}
        upgradeRequest={upgradeRequest}
        onOpenAuth={() => setAuthModalOpen(true)}
        onToast={addToast}
      />

      {/* Full-Screen Admin Center (Authorized Admin Only — Auto-Unlocked) */}
      <AdminPanelModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        currentUser={currentUser}
        initialUnlocked={Boolean(adminInitialUnlocked || isAuthorizedAdminUser(currentUser))}
        premiumPrice={premiumPrice}
        upiId={liveUpiId}
        qrImageUrl={liveQrImageUrl}
        onPriceUpdated={(newPrice) => setPremiumPrice(newPrice)}
        onUpiUpdated={(newUpi) => setLiveUpiId(newUpi)}
        onQrUpdated={(newQr) => setLiveQrImageUrl(newQr)}
        onOpenAuth={() => setAuthModalOpen(true)}
        onToast={addToast}
      />

      {/* Interactive First-Time Onboarding Tutorial */}
      <OnboardingModal
        isOpen={onboardingOpen}
        onClose={() => {
          storage.set('xo_seen_onboarding', true);
          setOnboardingOpen(false);
        }}
      />
    </div>
  );
}
