import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Menu,
  X,
  LogOut,
  CheckCheck,
  MailOpen,
  Circle,
  User as UserIcon,
  KeyRound,
  FileText,
  Scale,
} from 'lucide-react';
import { ChangePasswordModal } from './ChangePasswordModal';
import { useAuth } from '../../context/AuthContext';
import { useLegalNavigation } from '../../context/LegalContext';
import {
  ComplaintHistoryItem,
  ComplaintStatus,
  NotificationRecord,
  UserRoleType,
  formatTimestamp,
  roleLabel,
} from '../../types/sjnex';

const ASSET_BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;
export const COLLEGE_LOGO_PATH = `${ASSET_BASE}assets/aistudio/Screenshot_20261212-123639.Google_0e4a39b7.png`;
export const COLLEGE_CAMPUS_PATH = `${ASSET_BASE}assets/aistudio/Screenshot_20261212-123622.Google_f644b4c0.png`;

export const CollegeLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const dims = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';

  if (failed) {
    return (
      <div
        className={`${dims} rounded-xl bg-gradient-to-br from-[#356AE6] to-[#32A9D6] border border-[#D4E0F0]/70 text-[#F2C94C] flex items-center justify-center font-extrabold text-xs shadow-xs shrink-0 ${className}`}
      >
        SJ
      </div>
    );
  }

  return (
    <div
      className={`${dims} rounded-xl bg-white p-0.5 border border-[#D4E0F0]/90 shadow-xs overflow-hidden flex items-center justify-center shrink-0 ${className}`}
    >
      <img
        src={COLLEGE_LOGO_PATH}
        alt="St. John's College of Engineering and Technology Emblem"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
};

export const CollegeCampusImage: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-[linear-gradient(135deg,rgba(53,106,230,0.92)_0%,rgba(50,169,214,0.88)_55%,rgba(232,62,140,0.82)_100%)] text-white flex flex-col items-center justify-center p-8 text-center ${className}`}
      >
        <ShieldCheck className="w-10 h-10 text-[#F2C94C] mb-3" />
        <p className="font-bold text-base">St. John&apos;s College of Engineering and Technology</p>
        <p className="text-xs text-white/90 mt-1">Yemmiganur, Andhra Pradesh, India</p>
      </div>
    );
  }

  return (
    <img
      src={COLLEGE_CAMPUS_PATH}
      alt="St. John's College of Engineering and Technology Campus, Yemmiganur"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export const StatusBadge: React.FC<{ status: ComplaintStatus | 'Pending' | 'Approved' | 'Rejected' }> = ({
  status,
}) => {
  switch (status) {
    case 'Student Confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#16A765]/15 text-[#0E6F43] border border-[#16A765]/40 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A765] shrink-0" />
          Student Confirmed
        </span>
      );
    case 'Solved':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#16A765]/15 text-[#0E6F43] border border-[#16A765]/40 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A765] shrink-0" />
          Solved
        </span>
      );
    case 'Resolved':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#16A765]/15 text-[#0E6F43] border border-[#16A765]/40 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#16A765] shrink-0" />
          Resolved
        </span>
      );
    case 'Reopened / Pending':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F2C94C]/30 text-[#664D00] border border-[#E6B800]/65 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 text-[#C49A00] shrink-0" />
          Reopened / Pending
        </span>
      );
    case 'In Process':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ED8533]/18 text-[#9A4A0B] border border-[#ED8533]/45 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 text-[#ED8533] shrink-0" />
          In Process
        </span>
      );
    case 'Pending':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F2C94C]/30 text-[#664D00] border border-[#E6B800]/65 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#C49A00] shrink-0" />
          Pending
        </span>
      );
    case 'Approved':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#16A765]/15 text-[#0E6F43] border border-[#16A765]/40 whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-[#16A765] shrink-0" />
          Approved
        </span>
      );
    case 'Rejected':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E53950]/15 text-[#B32438] border border-[#E53950]/40 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 text-[#E53950] shrink-0" />
          Rejected
        </span>
      );
    case 'Removed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E53950]/15 text-[#B32438] border border-[#E53950]/40 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 text-[#E53950] shrink-0" />
          Removed
        </span>
      );
    case 'Forwarded to Principal':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E83E8C]/15 text-[#A31C5A] border border-[#E83E8C]/40 whitespace-nowrap">
          <Send className="w-3.5 h-3.5 text-[#E83E8C] shrink-0" />
          Forwarded to Principal
        </span>
      );
    case 'Forwarded to Admin 2':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#E83E8C]/15 text-[#A31C5A] border border-[#E83E8C]/40 whitespace-nowrap">
          <Send className="w-3.5 h-3.5 text-[#E83E8C] shrink-0" />
          Forwarded to Principal
        </span>
      );
    case 'Pending Management Approval':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F2C94C]/30 text-[#664D00] border border-[#E6B800]/65 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#C49A00] shrink-0" />
          Pending Management
        </span>
      );
    case 'Assigned to HOD':
    case 'Assigned to Admin 1':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#32A9D6]/16 text-[#186A8B] border border-[#32A9D6]/45 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#32A9D6] shrink-0" />
          Assigned to HOD
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F2C94C]/30 text-[#664D00] border border-[#E6B800]/65 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-[#C49A00] shrink-0" />
          {status}
        </span>
      );
  }
};

/**
 * Vertical timeline displaying ONLY actual workflow events recorded in Firestore
 * (never fabricating skipped stages).
 */
export const WorkflowTimeline: React.FC<{
  events: ComplaintHistoryItem[];
  loading?: boolean;
}> = ({ events, loading = false }) => {
  if (loading) {
    return (
      <div className="space-y-4 py-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3 animate-pulse">
            <div className="w-3.5 h-3.5 rounded-full bg-[#D4E0F0] mt-1.5 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-44 bg-[#D4E0F0] rounded-md" />
              <div className="h-3 w-full bg-[#EBF1F9] rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <p className="text-sm text-[#475569] py-4">
        No workflow events recorded yet for this ticket.
      </p>
    );
  }

  return (
    <ol className="relative border-l-2 border-[#D4E0F0] ml-3 space-y-6 py-1">
      {events.map((ev, index) => {
        const isLast = index === events.length - 1;
        const dotColor =
          ev.stage === 'Resolved' ||
          ev.stage === 'Solved' ||
          ev.stage === 'Student Confirmed Resolution'
            ? 'bg-[#16A765] ring-[#16A765]/25'
            : ev.stage === 'Removed' || ev.stage === 'Management Rejected'
              ? 'bg-[#E53950] ring-[#E53950]/25'
              : ev.stage === 'Automatic Escalation' ||
                  ev.stage === 'Complaint Reopened by Student' ||
                  ev.stage === 'Status Changed to Pending'
                ? 'bg-[#E6B800] ring-[#F2C94C]/45'
                : ev.stage === 'In Process'
                  ? 'bg-[#ED8533] ring-[#ED8533]/30'
                  : ev.stage === 'Forwarded to Principal' ||
                      ev.stage === 'Principal Acknowledged' ||
                      ev.stage === 'Principal Reply to HOD' ||
                      ev.stage === 'Forwarded to Admin 2' ||
                      ev.stage === 'Admin 2 Review' ||
                      ev.stage === 'Admin 2 Acknowledged'
                    ? 'bg-[#E83E8C] ring-[#E83E8C]/25'
                    : ev.stage === 'Forwarded to Management' ||
                        ev.stage === 'Management Approved' ||
                        ev.stage === 'Management Reply to Principal'
                      ? 'bg-[#356AE6] ring-[#356AE6]/25'
                      : 'bg-[#32A9D6] ring-[#32A9D6]/25';

        return (
          <li key={ev.historyId} className="ml-6">
            <span
              className={`absolute -left-[8px] mt-1.5 w-3.5 h-3.5 rounded-full ring-4 ${dotColor} ${
                isLast ? 'scale-110' : ''
              }`}
            />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h4 className="text-sm font-bold text-[#1E293B]">{ev.stage}</h4>
              <span className="text-xs font-mono tabular-nums text-[#475569]">
                {formatTimestamp(ev.createdAt)}
              </span>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Action by <span className="font-semibold text-[#1E293B]">{roleLabel(ev.actorRole)}</span>
            </p>
            {(ev.previousValue || ev.newValue) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                {ev.previousValue && (
                  <span className="px-2 py-0.5 rounded-md bg-[#D4E0F0] text-[#334155] border border-[#D4E0F0]">
                    {ev.previousValue}
                  </span>
                )}
                {ev.previousValue && ev.newValue && (
                  <span className="text-[#64748B]" aria-hidden="true">
                    →
                  </span>
                )}
                {ev.newValue && (
                  <span className="px-2 py-0.5 rounded-md bg-[#356AE6]/8 text-[#356AE6] border border-[#356AE6]/20">
                    {ev.newValue}
                  </span>
                )}
              </div>
            )}
            {ev.note && (
              <p className="text-sm text-[#1E293B] mt-2 bg-[#32A9D6]/8 border border-[#32A9D6]/22 rounded-xl px-4 py-2.5 leading-relaxed">
                {ev.note}
              </p>
            )}
            {ev.remarks && ev.remarks !== ev.note && !ev.note.includes(ev.remarks) && (
              <p className="text-xs text-[#1E293B] mt-1.5 px-3 py-2 rounded-lg bg-[#F2C94C]/16 border border-[#E6B800]/45">
                <strong className="text-[#1E293B]">Remarks:</strong> {ev.remarks}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export const NotificationsView: React.FC<{
  notifications: NotificationRecord[];
  onToggleRead: (id: string, isRead: boolean) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onSelectComplaintId?: (complaintId: string) => void;
}> = ({ notifications, onToggleRead, onMarkAllRead, onSelectComplaintId }) => {
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="bg-white border border-[#32A9D6]/25 rounded-2xl shadow-sm overflow-hidden">
      <div className="h-1 w-full bg-[linear-gradient(to_right,#356AE6,#32A9D6,#16A765,#E6B800,#ED8533,#E53950,#E83E8C)]" />
      <div className="px-6 py-5 border-b border-[#D4E0F0]/85 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#32A9D6]/10 via-white to-[#356AE6]/6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#F2C94C]/28 border border-[#E6B800]/65 text-[#C22B72] flex items-center justify-center shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#356AE6]">Notifications</h2>
            <p className="text-xs text-[#334155] mt-0.5 tabular-nums">
              {unreadCount} unread · {notifications.length} total real-time workflow alerts
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void onMarkAllRead()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-[#356AE6]/25 bg-white text-[#16A765] hover:bg-[#356AE6]/6 transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="p-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#32A9D6]/14 text-[#16A765] flex items-center justify-center mx-auto mb-3">
            <Bell className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-[#1E293B]">No notifications yet</p>
          <p className="text-xs text-[#475569] mt-1">
            Real-time workflow updates for your role will appear here automatically.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/80">
          {notifications.map((n) => (
            <li
              key={n.notificationId}
              className={`px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-white hover:bg-[#EBF1F9]' : 'bg-[#F2C94C]/10 hover:bg-[#F2C94C]/16'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!n.isRead ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F2C94C] ring-2 ring-[#ED8533]/30 shrink-0" aria-label="Unread" />
                  ) : (
                    <Circle className="w-2 h-2 text-[#B8CCE6] shrink-0" aria-hidden="true" />
                  )}
                  <h3 className={`text-sm ${n.isRead ? 'font-medium text-[#1E293B]' : 'font-bold text-[#1E293B]'}`}>
                    {n.title}
                  </h3>
                </div>
                <p className="text-sm text-[#334155] mt-1 leading-relaxed">{n.message}</p>
                <div className="flex flex-wrap items-center gap-2.5 mt-2 text-xs text-[#475569]">
                  {n.ticketNumber && (
                    <span className="font-mono font-semibold text-[#16A765]">{n.ticketNumber}</span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatTimestamp(n.createdAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onSelectComplaintId && n.complaintId && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.isRead) void onToggleRead(n.notificationId, true);
                      onSelectComplaintId(n.complaintId);
                    }}
                    className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#356AE6]/90 text-white hover:bg-[#16A765] shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Open Ticket
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onToggleRead(n.notificationId, !n.isRead)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#D4E0F0] bg-white text-[#1E293B] hover:bg-[#EBF1F9] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MailOpen className="w-3.5 h-3.5" />
                  {n.isRead ? 'Mark Unread' : 'Mark Read'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface DashboardShellProps {
  role: UserRoleType;
  portalTitle: string;
  welcomeSubtitle: string;
  userName: string;
  userAvatarUrl?: string | null;
  navItems: SidebarNavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenProfile?: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

interface RoleTheme {
  sidebarGradient: string;
  portalSubtitle: string;
  activeNav: string;
  activeIcon: string;
  inactiveIcon: string;
  badgeBg: string;
  headerBorder: string;
  welcomeText: string;
  avatarBox: string;
  keyIconColor: string;
}

const HOD_THEME: RoleTheme = {
  sidebarGradient: 'bg-[linear-gradient(180deg,#2485AB_0%,#32A9D6_52%,#16A765_100%)]',
  portalSubtitle: 'text-[#E3F7FD]',
  activeNav: 'bg-white/24 text-white shadow-sm ring-1 ring-white/40',
  activeIcon: 'text-[#F2C94C]',
  inactiveIcon: 'text-white/85',
  badgeBg: 'bg-[#F2C94C] text-[#3B2B00]',
  headerBorder: 'border-b-2 border-[#32A9D6]/55',
  welcomeText: 'text-[#1B7CA0]',
  avatarBox: 'bg-[linear-gradient(135deg,#32A9D6,#16A765)] text-white',
  keyIconColor: 'text-[#F2C94C]',
};

const PRINCIPAL_THEME: RoleTheme = {
  sidebarGradient: 'bg-[linear-gradient(180deg,#C22B72_0%,#E83E8C_50%,#356AE6_100%)]',
  portalSubtitle: 'text-[#FDE4F0]',
  activeNav: 'bg-white/24 text-white shadow-sm ring-1 ring-white/40',
  activeIcon: 'text-[#F2C94C]',
  inactiveIcon: 'text-white/85',
  badgeBg: 'bg-[#F2C94C] text-[#3B2B00]',
  headerBorder: 'border-b-2 border-[#E83E8C]/45',
  welcomeText: 'text-[#C22B72]',
  avatarBox: 'bg-[linear-gradient(135deg,#E83E8C,#356AE6)] text-white',
  keyIconColor: 'text-[#F2C94C]',
};

const ROLE_THEMES: Record<UserRoleType, RoleTheme> = {
  student: {
    sidebarGradient: 'bg-[linear-gradient(180deg,#356AE6_0%,#356AE6_52%,#32A9D6_100%)]',
    portalSubtitle: 'text-[#E3F1FD]',
    activeNav: 'bg-white/24 text-white shadow-sm ring-1 ring-white/40',
    activeIcon: 'text-[#F2C94C]',
    inactiveIcon: 'text-white/85',
    badgeBg: 'bg-[#F2C94C] text-[#3B2B00]',
    headerBorder: 'border-b-2 border-[#356AE6]/40',
    welcomeText: 'text-[#356AE6]',
    avatarBox: 'bg-[linear-gradient(135deg,#356AE6,#E83E8C)] text-white',
    keyIconColor: 'text-[#F2C94C]',
  },
  hod_civil: HOD_THEME,
  hod_cai: HOD_THEME,
  hod_cse: HOD_THEME,
  hod_ece: HOD_THEME,
  hod_cse_ds: HOD_THEME,
  hod_eee: HOD_THEME,
  hod_mechanical: HOD_THEME,
  coordinator_others: HOD_THEME,
  principal: PRINCIPAL_THEME,
  admin1: HOD_THEME,
  admin2: PRINCIPAL_THEME,
  management: {
    sidebarGradient: 'bg-[linear-gradient(180deg,#C9641B_0%,#ED8533_44%,#E53950_100%)]',
    portalSubtitle: 'text-[#FFF0E2]',
    activeNav: 'bg-white/24 text-white shadow-sm ring-1 ring-white/40',
    activeIcon: 'text-[#F2C94C]',
    inactiveIcon: 'text-white/85',
    badgeBg: 'bg-[#F2C94C] text-[#3B2B00]',
    headerBorder: 'border-b-2 border-[#ED8533]/45',
    welcomeText: 'text-[#B85914]',
    avatarBox: 'bg-[linear-gradient(135deg,#ED8533,#E53950)] text-white',
    keyIconColor: 'text-[#F2C94C]',
  },
};

export const DashboardShell: React.FC<DashboardShellProps> = ({
  role,
  portalTitle,
  welcomeSubtitle,
  userName,
  userAvatarUrl,
  navItems,
  activeTab,
  onTabChange,
  unreadNotifications,
  onOpenNotifications,
  onOpenProfile,
  onLogout,
  children,
}) => {
  const { hasPasswordProvider } = useAuth();
  const { openLegalPage } = useLegalNavigation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const dashboardReturnLabel = `Back to ${portalTitle}`;
  const theme = ROLE_THEMES[role];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-white/15 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <CollegeLogo size="sm" className="ring-1 ring-white/30" />
          <div className="min-w-0">
            <div className="text-base font-extrabold tracking-tight leading-tight truncate">
              <span className="text-white">Bright</span>
              <span className="text-[#F2C94C]">Move</span>
            </div>
            <div className={`text-[11px] font-semibold truncate ${theme.portalSubtitle}`}>{portalTitle}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-white/80 hover:bg-white/12 hover:text-white cursor-pointer shrink-0"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer text-left ${
                isActive
                  ? theme.activeNav
                  : 'text-white/85 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className={isActive ? `${theme.activeIcon} shrink-0` : `${theme.inactiveIcon} shrink-0`}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span
                  className={`px-2 py-0.5 text-[11px] font-mono font-bold tabular-nums rounded-md shrink-0 ${theme.badgeBg}`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/12 space-y-1">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setPasswordModalOpen(true);
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-white/90 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
        >
          <KeyRound className={`w-4 h-4 shrink-0 ${theme.keyIconColor}`} />
          <span>Change Password</span>
        </button>
        <div className="grid grid-cols-2 gap-1 pt-0.5">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openLegalPage('privacy', dashboardReturnLabel);
            }}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium text-white/80 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Privacy</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openLegalPage('terms', dashboardReturnLabel);
            }}
            className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-medium text-white/80 hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Terms</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-[#FDE8EC] hover:bg-[#E53950]/30 hover:text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
        <p className="px-3.5 pt-1.5 text-[10px] text-white/70 leading-snug">
          BrightMove · SJCET Yemmiganur
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EBF1F9] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 ${theme.sidebarGradient} shadow-lg z-30`}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1E293B]/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className={`relative w-72 max-w-[85vw] ${theme.sidebarGradient} shadow-2xl z-10`}>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-20 bg-white/95 backdrop-blur-sm ${theme.headerBorder} px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 shadow-2xs`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-xl text-[#1E293B] hover:bg-[#32A9D6]/12 cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className={`text-xs font-bold truncate ${theme.welcomeText}`}>{welcomeSubtitle}</p>
              <h1 className="text-sm sm:text-base font-extrabold text-[#1E293B] truncate">{userName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPasswordModalOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
                hasPasswordProvider
                  ? 'p-2.5 border-[#D4E0F0] bg-white text-[#1E293B] hover:bg-[#32A9D6]/10 hover:border-[#32A9D6]/40'
                  : 'px-3 py-2 border-[#356AE6]/35 bg-[#356AE6]/6 text-[#16A765] hover:bg-[#356AE6] hover:text-white text-xs font-bold'
              }`}
              aria-label={hasPasswordProvider ? 'Change Password' : 'Set Portal Password'}
              title={hasPasswordProvider ? 'Change Password' : 'Set Email & Password Login'}
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              {!hasPasswordProvider && <span>Set Password</span>}
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative p-2.5 rounded-xl border border-[#D4E0F0] bg-white text-[#1E293B] hover:bg-[#F2C94C]/16 hover:border-[#E6B800]/65 transition-colors cursor-pointer"
              aria-label={`Notifications (${unreadNotifications} unread)`}
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E53950] text-white text-[10px] font-mono font-bold tabular-nums flex items-center justify-center shadow-xs">
                  {unreadNotifications > 99 ? '99+' : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfile ?? onOpenNotifications}
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border border-[#32A9D6]/30 bg-[#32A9D6]/8 hover:bg-[#32A9D6]/15 transition-colors cursor-pointer"
            >
              {userAvatarUrl ? (
                <img
                  src={userAvatarUrl}
                  alt={userName}
                  className="w-7 h-7 rounded-lg object-cover ring-1 ring-[#32A9D6]/40 shadow-xs shrink-0"
                />
              ) : (
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shadow-xs ${theme.avatarBox}`}>
                  <UserIcon className="w-3.5 h-3.5" />
                </span>
              )}
              <span className="hidden sm:block text-left">
                <span className="block text-xs font-bold text-[#1E293B] leading-none max-w-[140px] truncate">
                  {userName}
                </span>
                <span className="block text-[11px] font-medium text-[#334155] leading-tight mt-0.5">
                  {roleLabel(role)}
                </span>
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-[#32A9D6]/25 bg-white/95 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#334155]">
            <span>BrightMove · St. John&apos;s College of Engineering and Technology, Yemmiganur</span>
            <div className="flex flex-wrap items-center gap-3 font-semibold">
              <button
                type="button"
                onClick={() => openLegalPage('privacy', dashboardReturnLabel)}
                className="text-[#16A765] hover:text-[#356AE6] hover:underline cursor-pointer transition-colors"
              >
                Privacy Policy
              </button>
              <span className="text-[#F2C94C]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={() => openLegalPage('terms', dashboardReturnLabel)}
                className="text-[#16A765] hover:text-[#356AE6] hover:underline cursor-pointer transition-colors"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        </footer>
      </div>

      <ChangePasswordModal open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} />
    </div>
  );
};
