import { AppMain } from "@/components/shell/app-main";
import { todayIn } from "@/lib/dates";
import { TransactionLauncher } from "@/modules/expenses/components/transaction-launcher";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { MobileTabBar } from "@/components/shell/mobile-tab-bar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { enabledModules } from "@/config/modules";
import { TodosProvider } from "@/modules/todos/components/todos-provider";
import { getInbox, listLists } from "@/server/data/lists";
import { listRules } from "@/server/data/finance-rules";
import { getUserSettings } from "@/server/data/settings";
import { maybePurgeTrash } from "@/server/data/trash";
import { loadMoneyPeriods } from "@/modules/expenses/money-period";
import { requireUser } from "@/server/session";
import { voiceAvailable } from "@/server/voice";
import { pushConfigured } from "@/server/push";
import { parseReminderDefault } from "@/modules/reminders/schema";
import { VoiceRoot } from "@/modules/voice/components/voice-sheet";
import { JournalAutoLock } from "@/modules/journal/components/journal-lock";
import { journalLock } from "@/server/journal-lock";
import { PlansNavProvider } from "@/modules/planner/components/plans/plans-nav";
import { listActivePlanLinks } from "@/server/data/plans";
import { plannerAvailable } from "@/server/planner";
import { planBadge, planBadgeText } from "@/server/entitlements";
import { shortDate } from "@/modules/account/settings-data";

/**
 * The signed-in shell (docs/design/new-design.md §3): the sidebar from tablet width up, the bottom tab bar
 * on phones, and each module's always-mounted UI (the round + button, shortcuts, palette).
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Real auth check (the proxy only looks for a cookie).
  const { userId, user } = await requireUser();
  const [inbox, lists, [settings, money], voice, journal, activePlans, rules, badge] =
    await Promise.all([
      // Erases items that have been in Trash for 30 days (at most once an hour per user).
      maybePurgeTrash(userId).then(() => getInbox(userId)),
      listLists(userId),
      // Salary cycle view only: the launcher's "View" offer needs the cycle's dates (month view
      // makes no extra query).
      getUserSettings(userId).then(
        async (s) => [s, s.moneyView === "cycle" ? await loadMoneyPeriods(userId) : null] as const,
      ),
      voiceAvailable(userId),
      journalLock(userId),
      listActivePlanLinks(userId),
      // Rules learnt from saved entries fill the sheet's category and Need/Want (money-first sprint).
      listRules(userId),
      // The Premium label beside your name (going-public follow-up, O 2026-12-08).
      planBadge(userId, user.email),
    ]);
  const defaultReminder = parseReminderDefault(settings.reminderDefault);
  const account = { name: user.name, email: user.email, image: user.image };
  const planLabel = planBadgeText(
    badge,
    badge.premium ? shortDate(badge.until, settings.locale, settings.timezone) : null,
  );

  return (
    <TodosProvider
      value={{
        lists,
        inboxId: inbox.id,
        timeZone: settings.timezone,
        locale: settings.locale,
        weekStartsOn: settings.weekStartsOn,
        planner: plannerAvailable(),
        reminders: {
          available: pushConfigured(),
          morningTime: settings.reminderMorningTime.slice(0, 5),
          dayNudges: settings.dayNudgesOn,
          defaultChoice: defaultReminder.kind === "none" ? null : defaultReminder,
        },
      }}
    >
      {/* Voice capture (docs/specs/voice.md): hold + to speak. Off without a Groq key. */}
      <VoiceRoot available={voice} currency={settings.currency} locale={settings.locale}>
        <PlansNavProvider plans={activePlans}>
          <SidebarProvider>
            <AppSidebar
              user={account}
              planLabel={planLabel}
              journalLocked={journal.state === "locked" || journal.state === "paused"}
            />
            <SidebarInset className="min-w-0 bg-background">
              {/* One transaction sheet for every page (Home's button, quick add's type row). The
              Expense Tracker adds its own launcher with the round button. */}
              <TransactionLauncher
                currency={settings.currency}
                today={todayIn(settings.timezone)}
                cycle={money?.view === "cycle" ? money.cycle : null}
                rules={rules.map(({ kind, matchKey, category, spendLabel }) => ({
                  kind,
                  matchKey,
                  category,
                  spendLabel,
                }))}
                button={false}
                listen
              >
                <AppMain>{children}</AppMain>
              </TransactionLauncher>
            </SidebarInset>
            <MobileTabBar />
            {/* Locks the journal whenever the app or tab is hidden (docs/specs/journal.md). */}
            <JournalAutoLock
              on={journal.state !== "off"}
              relock={journal.state === "off" ? "leave" : journal.relock}
            />
            {enabledModules().map((m) => (m.Global ? <m.Global key={m.id} /> : null))}
          </SidebarProvider>
        </PlansNavProvider>
      </VoiceRoot>
    </TodosProvider>
  );
}
