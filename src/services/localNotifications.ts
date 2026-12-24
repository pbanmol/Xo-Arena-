import { LocalNotifications } from '@capacitor/local-notifications';

const NOTIFICATION_MESSAGES = [
  "Can you finish a match without a single mistake?",
  "Your opponent is waiting in XO Arena!",
  "Time to beat the Hard Bot and climb the leaderboard!",
  "Ready for a quick 3-in-a-row showdown?",
  "Your friends are challenging you in XO Arena!",
  "Keep your winning streak alive today!",
  "Show your tactical brilliance in the arena now."
];

export const localNotificationsService = {
  async initAndSchedule(): Promise<void> {
    try {
      if (typeof window === 'undefined') return;

      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') {
        const req = await LocalNotifications.requestPermissions();
        if (req.display !== 'granted') return;
      }

      try {
        const pending = await LocalNotifications.getPending();
        if (pending && pending.notifications && pending.notifications.length > 0) {
          const ids = pending.notifications.map((n: { id: number }) => ({ id: n.id }));
          await LocalNotifications.cancel({ notifications: ids });
        }
      } catch {
        // ignore if getPending is unsupported on platform
      }

      const notificationsToSchedule: any[] = [];
      let idCounter = 1001;

      for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
        const baseDate = new Date();
        baseDate.setDate(baseDate.getDate() + dayOffset);

        const morningHour = 9 + Math.floor(Math.random() * 3);
        const morningMinute = Math.floor(Math.random() * 60);
        const morningDate = new Date(baseDate);
        morningDate.setHours(morningHour, morningMinute, 0, 0);

        if (morningDate.getTime() > Date.now()) {
          const msg = NOTIFICATION_MESSAGES[Math.floor(Math.random() * NOTIFICATION_MESSAGES.length)];
          notificationsToSchedule.push({
            id: idCounter++,
            title: 'XO Arena Battle Awaits! ⚔️',
            body: msg,
            schedule: { at: morningDate },
            sound: 'default'
          });
        }

        const ev1Hour = 18 + Math.floor(Math.random() * 2);
        const ev1Minute = Math.floor(Math.random() * 60);
        const ev1Date = new Date(baseDate);
        ev1Date.setHours(ev1Hour, ev1Minute, 0, 0);

        if (ev1Date.getTime() > Date.now()) {
          const msg = NOTIFICATION_MESSAGES[Math.floor(Math.random() * NOTIFICATION_MESSAGES.length)];
          notificationsToSchedule.push({
            id: idCounter++,
            title: 'Time to Play XO Arena! 🎮',
            body: msg,
            schedule: { at: ev1Date },
            sound: 'default'
          });
        }

        const ev2Hour = 20 + Math.floor(Math.random() * 2);
        const ev2Minute = 15 + Math.floor(Math.random() * 45);
        const ev2Date = new Date(baseDate);
        ev2Date.setHours(ev2Hour, ev2Minute > 59 ? 59 : ev2Minute, 0, 0);

        if (ev2Date.getTime() > Date.now()) {
          const msg = NOTIFICATION_MESSAGES[Math.floor(Math.random() * NOTIFICATION_MESSAGES.length)];
          notificationsToSchedule.push({
            id: idCounter++,
            title: 'Climb the Leaderboard! 🏆',
            body: msg,
            schedule: { at: ev2Date },
            sound: 'default'
          });
        }
      }

      if (notificationsToSchedule.length > 0) {
        await LocalNotifications.schedule({
          notifications: notificationsToSchedule
        });
      }
    } catch {
      // Offline local notifications fallback
    }
  }
};
