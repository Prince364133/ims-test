'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { AuthProvider, useAuth } from '../../lib/auth-context';
import { useSettings } from '../../lib/settings-context';
import {
    LayoutDashboard, FolderKanban, CheckSquare, Users, Building2, LayoutGrid,
    Calendar, MessageSquare, BarChart3, Briefcase, Target, Star,
    Settings, LogOut, Loader2, ChevronDown, ChevronRight, DollarSign, FileText, BookOpen, Sparkles,
    CalendarDays, Clock, Receipt, FilePlus2, HelpCircle, Monitor, Globe, LifeBuoy, CreditCard,
    TrendingUp, Magnet, Landmark, PieChart, Activity, FileSignature, Bot, Lightbulb, UserSquare,
    ClipboardList, Palmtree, Wallet, Banknote, Package, PlusCircle,
    ChevronLeft, Menu, Mail, FolderOpen, Video, Database,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import GlobalSearch from '@/components/GlobalSearch';
import PinnedItem from '@/components/dashboard/PinnedItem';
import RecentItem from '@/components/dashboard/RecentItem';
import TrialBanner from '../../components/TrialBanner';
import SubscriptionExpiredWall from '../../components/SubscriptionExpiredWall';
import { useSubscription } from '../../lib/useSubscription';
import clsx from 'clsx';
import NotificationsPanel from '../../components/NotificationsPanel';
import HelpIcon from '@/components/HelpIcon';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';
import { MODULE_MAP, APP_DEPENDENCIES } from '../../lib/module-map';

const navigation = [
    {
        name: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['admin', 'manager', 'hr', 'employee', 'client']
    },
    {
        name: 'CEO Insights',
        href: '/dashboard/admin',
        id: 'ceo-insights', // Added ID for infrastructure checks
        icon: Briefcase,
        roles: ['admin']
    },

    {
        group: 'CRM & Sales',
        appId: 'crm',
        icon: TrendingUp,
        roles: ['admin', 'manager', 'sales', 'employee'],
        items: [
            { id: 'sales', name: 'Sales Overview', href: '/dashboard/sales', icon: TrendingUp, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'leads', name: 'Leads', href: '/dashboard/sales/leads', icon: Magnet, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'pipeline', name: 'Pipeline', href: '/dashboard/sales/pipeline', icon: PieChart, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'accounts', name: 'Accounts', href: '/dashboard/sales/accounts', icon: Landmark, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'contacts', name: 'Contacts', href: '/dashboard/sales/contacts', icon: UserSquare, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'opportunities', name: 'Opportunities', href: '/dashboard/sales/opportunities', icon: Target, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'quotes', name: 'Quotations', href: '/dashboard/sales/quotes', icon: FileText, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'activities', name: 'Activities', href: '/dashboard/sales/activities', icon: Activity, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'contracts', name: 'Contracts', href: '/dashboard/sales/contracts', icon: FileSignature, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'revenue', name: 'Revenue', href: '/dashboard/sales/revenue', icon: DollarSign, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'forecasting', name: 'Forecasting', href: '/dashboard/sales/forecasting', icon: BarChart3, roles: ['admin', 'manager', 'sales', 'employee'] },
            { id: 'clients', name: 'Clients', href: '/dashboard/clients', icon: Building2, roles: ['admin', 'manager', 'hr'] },
        ]
    },

    {
        group: 'Projects & Tasks',
        appId: 'projects',
        icon: FolderKanban,
        roles: ['admin', 'manager', 'hr', 'employee', 'client'],
        items: [
            { id: 'projects', name: 'Active Projects', href: '/dashboard/projects', icon: FolderKanban, roles: ['admin', 'manager', 'hr', 'employee', 'client'] },
            { id: 'tasks', name: 'Task Board', href: '/dashboard/tasks', icon: CheckSquare, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'goals', name: 'Milestone Goals', href: '/dashboard/goals', icon: Target, roles: ['admin', 'manager', 'hr', 'employee'] },
        ]
    },

    {
        group: 'HR Management',
        id: 'hr-group',
        appId: 'hr',
        icon: Users,
        roles: ['admin', 'hr'], // Removed 'employee'
        items: [
            { id: 'employees', name: 'Employee Directory', href: '/dashboard/employees', icon: Users, roles: ['admin', 'hr'] },
            { id: 'attendance', name: 'Attendance', href: '/dashboard/attendance', icon: Calendar, roles: ['admin', 'hr'] },
            { id: 'hrms', name: 'HR Operations', href: '/dashboard/hr', icon: DollarSign, roles: ['admin', 'hr'] },
            { id: 'recruitment', name: 'Recruitment', href: '/dashboard/recruitment', icon: Briefcase, roles: ['admin', 'hr'] },
            { id: 'reviews', name: 'Performance', href: '/dashboard/reviews', icon: Star, roles: ['admin', 'hr', 'manager'] },
        ]
    },

    {
        group: 'Finance',
        appId: 'finance',
        icon: Landmark,
        roles: ['admin', 'finance', 'manager'],
        items: [
            { id: 'finance-overview', name: 'Finance Overview', href: '/dashboard/finance', icon: BarChart3, roles: ['admin', 'finance'] },
            { id: 'invoices', name: 'Invoices', href: '/dashboard/invoices', icon: Receipt, roles: ['admin', 'finance'] },
            { id: 'expenses', name: 'Expenses', href: '/dashboard/expenses', icon: Wallet, roles: ['admin', 'finance'] },
            { id: 'salary', name: 'Salary Ledger', href: '/dashboard/salary', icon: Banknote, roles: ['admin', 'finance'] },
        ]
    },

    {
        group: 'Assets',
        appId: 'assets',
        icon: Package,
        roles: ['admin', 'manager'],
        items: [
            { id: 'assets', name: 'Assets', href: '/dashboard/assets', icon: Monitor, roles: ['admin', 'manager'] },
        ]
    },

    {
        group: 'Insights',
        appId: 'insights',
        icon: BarChart3,
        roles: ['admin', 'manager', 'hr'],
        items: [
            { id: 'analytics', name: 'Analytics', href: '/dashboard/analytics', icon: BarChart3, roles: ['admin', 'manager', 'hr'] },
            { id: 'reports', name: 'Reports', href: '/dashboard/reports', icon: BarChart3, roles: ['admin', 'manager', 'hr'] },
        ]
    },

    {
        group: 'Productivity',
        appId: 'tools',
        icon: Sparkles,
        roles: ['admin', 'manager', 'hr', 'employee'],
        items: [
            { id: 'chat', name: 'Chat', href: '/dashboard/chat', icon: MessageSquare, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'calendar', name: 'Calendar', href: '/dashboard/calendar', icon: Calendar, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'content-calendar', name: 'Content Calendar', href: '/dashboard/content-calendar', icon: CalendarDays, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'meeting', name: 'Meetings', href: '/dashboard/meeting', icon: Video, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'emails', name: 'Emails', href: '/dashboard/emails', icon: Mail, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'documents', name: 'Documents', href: '/dashboard/documents', icon: FolderOpen, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'ai-assistant', name: 'AI Assistant', href: '/dashboard/ai', icon: Bot, roles: ['admin', 'manager', 'hr', 'employee'] },
            { id: 'docs', name: 'Help Center', href: '/dashboard/docs', icon: BookOpen, roles: ['admin', 'manager', 'hr', 'employee'] },
        ]
    },

    {
        group: 'More',
        icon: PlusCircle,
        roles: ['admin', 'manager', 'hr'],
        items: [
            { name: 'Apps', href: '/dashboard/settings/apps', icon: LayoutGrid, roles: ['admin'] },
            { name: 'Global Configs', href: '/dashboard/settings/global-configs', icon: Globe, roles: ['admin'] },
            { name: 'Help & Support', href: '/dashboard/settings/help-support', icon: LifeBuoy, roles: ['admin', 'manager', 'hr'] },
        ]
    },
];


interface SidebarProps {
    isCollapsed: boolean;
    setIsCollapsed: (v: boolean) => void;
    isHovered: boolean;
    setIsHovered: (v: boolean) => void;
}

function Sidebar({ isCollapsed, setIsCollapsed, isHovered, setIsHovered }: SidebarProps) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const currentTab = searchParams.get('tab');
    const router = useRouter();

    // Handle active detection for both plain paths and ?tab= query-param hrefs
    function isHrefActive(href: string): boolean {
        if (href.includes('?')) {
            const [hrefPath, hrefQuery] = href.split('?');
            const hrefParams = new URLSearchParams(hrefQuery);
            return pathname === hrefPath && currentTab === hrefParams.get('tab');
        }
        return pathname === href || pathname.startsWith(href + '/');
    }
    const { user, logout } = useAuth();
    const { company, settings, platform, refreshSettings } = useSettings();
    const { isExpired, isTrialing, daysLeft } = useSubscription();

    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
    const [favorites, setFavorites] = useState<any[]>([]);
    const [recentItems, setRecentItems] = useState<any[]>([]);
    const [isLoadingFavs, setIsLoadingFavs] = useState(true);

    // Redirect to onboarding if first login for admin
    useEffect(() => {
        if (user && user.isFirstLogin && user.role === 'admin' && !pathname.startsWith('/workspace-setup')) {
            router.replace('/workspace-setup');
        }
    }, [user, pathname, router]);

    const fetchPreferences = async () => {
        if (!user) return;
        try {
            const res = await api.get('/api/user-preferences');
            setFavorites(res.data.favorites || []);
            setRecentItems(res.data.recentItems || []);
        } catch (error) {
            console.error('Fetch preferences error:', error);
        } finally {
            setIsLoadingFavs(false);
        }
    };

    const handleUnpin = async (recordId: string, type: string) => {
        try {
            await api.post('/api/user-preferences/favorites/toggle', { recordId, type });
            setFavorites(prev => prev.filter(f => !(f.recordId === recordId && f.type === type)));
            toast.success('Unpinned from sidebar');
        } catch (error) {
            toast.error('Failed to unpin');
        }
    };

    useEffect(() => {
        fetchPreferences();
        const handleUpdate = () => fetchPreferences();
        window.addEventListener('favoritesUpdated', handleUpdate);
        window.addEventListener('recentItemsUpdated', handleUpdate);
        return () => {
            window.removeEventListener('favoritesUpdated', handleUpdate);
            window.removeEventListener('recentItemsUpdated', handleUpdate);
        };
    }, [user]);

    const userRoles = user?.roles || [user?.role];

    const filteredNav = navigation.map(item => {
        if ('group' in item) {
            // 1. App Level Toggling
            const isAppEnabled = item.appId ? company?.enabledApps?.includes(item.appId) : true;
            
            // 2. Filter individual modules within the group
            const filteredItems = item.items.filter(subItem => {
                // Role check
                const roleMatch = userRoles.some(r => subItem.roles.includes(r as string));
                if (!roleMatch) return false;

                // Module check (only if app is enabled)
                if (isAppEnabled && subItem.id && company?.enabledModules) {
                    return company.enabledModules.includes(subItem.id);
                }

                // If app is disabled, we hide all children from the sidebar
                // (Dependency-based background activation is handled at the route level)
                return isAppEnabled;
            });

            if (filteredItems.length === 0) return null;
            return { ...item, items: filteredItems };
        } else {
            // Handle single items (Dashboard, CEO Insights)
            if (userRoles.some(r => item.roles.includes(r as string))) {
                return item;
            }
            return null;
        }
    }).filter(Boolean) as any[];

    useEffect(() => {
        const activeGroup = filteredNav.find(n =>
            'group' in n && n.items.some((i: any) => pathname === i.href || pathname.startsWith(i.href + '/'))
        );
        if (activeGroup && 'group' in activeGroup) {
            setOpenGroups(prev => ({ ...prev, [activeGroup.group]: true }));
        }
    }, [pathname]);

    const toggleGroup = (groupName: string) => {
        setOpenGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
    };

    const isExpanded = !isCollapsed || isHovered;

    return (
        <aside
            onMouseEnter={() => isCollapsed && setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className={clsx(
                "h-full flex flex-col bg-white/80 backdrop-blur-xl border-r border-gray-200/50 overflow-y-auto fixed top-0 left-0 z-30 transition-all duration-300 ease-in-out shadow-sm overflow-x-hidden",
                isExpanded ? "w-[280px]" : "w-[80px]"
            )}
        >
            {/* Brand */}
            <div className="p-5 border-b border-gray-200/50 bg-gray-50/30">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                        {(company?.companyLogo || settings?.logoUrl) ? (
                            <img src={company?.companyLogo || settings.logoUrl} alt="Company Logo" className="w-10 h-10 rounded-xl min-w-[40px] object-contain bg-white shadow-sm border border-gray-100" />
                        ) : (
                            <div className="w-10 h-10 rounded-xl min-w-[40px] bg-gradient-to-br from-indigo-600 to-violet-700 flex items-center justify-center shadow-md">
                                <span className="text-white font-black text-lg">{(company?.companyName || settings?.companyName)?.[0]?.toUpperCase() || platform?.platformName?.[0]?.toUpperCase() || 'P'}</span>
                            </div>
                        )}
                        {isExpanded && (
                            <div className="min-w-0 animate-in fade-in duration-300">
                                <p className="font-bold text-gray-900 text-sm truncate leading-tight">{company?.companyName || settings?.companyName || platform?.platformName || 'Enterprise'}</p>
                                <p className="text-[10px] font-medium text-indigo-500 uppercase tracking-wider truncate">{company?.tagline || 'Business OS'}</p>
                            </div>
                        )}
                    </div>
                    {isExpanded && (
                        <button
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-indigo-600 transition-colors"
                            aria-label={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                        >
                            <ChevronLeft className={clsx("w-4 h-4 transition-transform", isCollapsed && "rotate-180")} />
                        </button>
                    )}
                    {!isExpanded && (
                        <button
                            onClick={() => setIsCollapsed(false)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-indigo-600 transition-colors absolute right-4"
                            aria-label="Expand Sidebar"
                            title="Expand Sidebar"
                        >
                            <Menu className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Nav Area */}
            <nav className="flex-1 p-4 space-y-1.5 custom-scrollbar overflow-x-hidden">
                {/* Favorites Section */}
                {favorites.length > 0 && (
                    <div className="mb-6 space-y-2">
                        {isExpanded && (
                            <div className="flex items-center justify-between px-1 mb-2">
                                <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                    Favorites
                                </h3>
                            </div>
                        )}
                        {!isExpanded && (
                            <div className="h-px bg-gray-100/50 mx-2 mb-2" />
                        )}
                        <div className="space-y-1 animate-in fade-in slide-in-from-left-2 duration-500">
                            {favorites.map((fav) => (
                                <PinnedItem
                                    key={`${fav.recordId}-${fav.type}`}
                                    {...fav}
                                    isExpanded={isExpanded}
                                    onRemove={handleUnpin}
                                />
                            ))}
                        </div>
                        {isExpanded && <div className="h-px bg-gray-50/50 mx-1" />}
                    </div>
                )}

                {/* Recent Section */}
                {recentItems.length > 0 && (
                    <div className="mb-6 space-y-2">
                        {isExpanded && (
                            <div className="flex items-center justify-between px-1 mb-2">
                                <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                                    <Clock className="w-3 h-3" />
                                    Recent
                                </h3>
                            </div>
                        )}
                        {!isExpanded && (
                            <div className="h-px bg-gray-100/50 mx-2 mb-2" />
                        )}
                        <div className="space-y-0.5 animate-in fade-in slide-in-from-left-2 duration-700">
                            {recentItems.slice(0, 7).map((item) => (
                                <RecentItem
                                    key={`${item.recordId}-${item.type}`}
                                    {...item}
                                    isExpanded={isExpanded}
                                />
                            ))}
                        </div>
                        {isExpanded && <div className="h-px bg-gray-50/50 mx-1" />}
                    </div>
                )}

                {filteredNav.map((item, idx) => {
                    if ('group' in item) {
                        const isOpen = openGroups[item.group];
                        const GroupIcon = item.icon;
                        const isAnyChildActive = item.items.some((i: any) => isHrefActive(i.href));

                        return (
                            <div key={item.group} className="space-y-1">
                                <button
                                    onClick={() => toggleGroup(item.group)}
                                    className={clsx(
                                        "w-full flex items-center justify-between p-2.5 rounded-xl text-sm font-semibold transition-all group",
                                        isAnyChildActive ? "text-indigo-600" : "text-gray-500 hover:text-gray-900 hover:bg-gray-50/50 hover:backdrop-blur-sm"
                                    )}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <div className={clsx(
                                            "w-8 h-8 rounded-lg flex items-center justify-center transition-colors flex-shrink-0",
                                            isAnyChildActive ? "bg-indigo-50 text-indigo-600" : "bg-gray-50 text-gray-400 group-hover:bg-gray-100 group-hover:text-gray-600"
                                        )}>
                                            <GroupIcon className="w-4 h-4" />
                                        </div>
                                        {isExpanded && <span>{item.group}</span>}
                                    </div>
                                    {isExpanded && (
                                        <ChevronDown className={clsx(
                                            "w-3.5 h-3.5 transition-transform duration-200",
                                            isOpen ? "rotate-180" : "opacity-40"
                                        )} />
                                    )}
                                </button>

                                <div className={clsx(
                                    "space-y-1 overflow-hidden transition-all duration-300",
                                    (isOpen && isExpanded) ? "max-h-[1000px] opacity-100 mt-1" : "max-h-0 opacity-0"
                                )}>
                                    {item.items.map((subItem: any) => {
                                        const SubIcon = subItem.icon;
                                        const isActive = isHrefActive(subItem.href);
                                        return (
                                            <Link
                                                key={subItem.name}
                                                href={subItem.href}
                                                className={clsx(
                                                    'flex items-center gap-3 py-2.5 px-3 rounded-xl text-xs font-semibold transition-all relative overflow-hidden group/sub hover:bg-white/50',
                                                    isExpanded ? 'ml-12' : 'ml-0 justify-center',
                                                    isActive
                                                        ? 'bg-indigo-50/50 text-indigo-700 shadow-sm border border-indigo-100/50'
                                                        : 'text-gray-500 hover:text-gray-900 hover:backdrop-blur-sm'
                                                )}
                                                title={!isExpanded ? subItem.name : undefined}
                                            >
                                                {isActive && (
                                                    <div className="absolute left-0 top-2 bottom-2 w-1 bg-indigo-500 rounded-full" />
                                                )}
                                                {isExpanded ? (
                                                    <span className={clsx(
                                                        "transition-transform duration-200",
                                                        !isActive && "group-hover/sub:translate-x-1"
                                                    )}>
                                                        {subItem.name}
                                                    </span>
                                                ) : (
                                                    <SubIcon className="w-4 h-4" />
                                                )}
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    }

                    const Icon = item.icon;
                    const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                    return (
                        <Link key={item.name} href={item.href}
                            className={clsx(
                                'flex items-center gap-2.5 p-2.5 rounded-xl text-sm font-semibold transition-all group border border-transparent',
                                isActive
                                    ? 'bg-indigo-600/90 backdrop-blur-md text-white shadow-md shadow-indigo-200 border-indigo-500/50'
                                    : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50/50 hover:backdrop-blur-sm hover:border-gray-200/50',
                                !isExpanded && 'justify-center'
                            )}
                            title={!isExpanded ? item.name : undefined}
                        >
                            <div className={clsx(
                                "w-8 h-8 rounded-lg flex items-center justify-center transition-colors flex-shrink-0",
                                isActive ? "bg-white/20 text-white" : "bg-gray-50 text-gray-400 group-hover:bg-gray-100 group-hover:text-gray-600"
                            )}>
                                <Icon className="w-4 h-4" />
                            </div>
                            {isExpanded && item.name}
                        </Link>
                    );
                })}
            </nav>

            {/* User section */}
            <div className="p-4 border-t border-gray-200/50 bg-gray-50/30">
                <Link href="/dashboard/profile/me" className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-white/60 hover:backdrop-blur-md hover:shadow-sm transition-all cursor-pointer group border border-transparent hover:border-gray-200/50">
                    <div className="relative">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform shadow-md">
                            {user?.photoUrl ? (
                                <img src={user.photoUrl} alt={user.name} className="w-full h-full rounded-xl object-cover" />
                            ) : (
                                <span className="text-white text-sm font-black">{user?.name?.[0]?.toUpperCase()}</span>
                            )}
                        </div>
                        <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
                    </div>
                    {isExpanded && (
                        <div className="flex-1 min-w-0 animate-in fade-in duration-300">
                            <p className="text-sm font-bold text-gray-900 truncate group-hover:text-indigo-600 transition-colors leading-none mb-1">{user?.name}</p>
                            <p className="text-[10px] font-medium text-gray-400 truncate uppercase tracking-tighter">{user?.role}</p>
                        </div>
                    )}
                    {isExpanded && (
                        <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); logout(); }} title="Logout"
                            className="text-gray-300 hover:text-red-500 transition-colors p-1.5 hover:bg-red-50 rounded-lg"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    )}
                </Link>
            </div>
        </aside>
    );
}

function DashboardInner({ children }: { children: React.ReactNode }) {
    const { user, company, isLoading: authLoading } = useAuth();
    const { isLoading: settingsLoading } = useSettings();
    const { isExpired, status, mandateStatus, paymentsEnabled, loading: subLoading } = useSubscription();
    const router = useRouter();
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(true);
    const [isHovered, setIsHovered] = useState(false);

    // Contextual Help Slug Determination
    const getHelpSlug = () => {
        if (pathname === '/dashboard') return 'dashboard';
        if (pathname.includes('/projects')) return 'projects';
        if (pathname.includes('/tasks')) return 'tasks';
        if (pathname.includes('/sales/leads')) return 'crm-leads';
        if (pathname.includes('/sales/contacts')) return 'crm-contacts';
        if (pathname.includes('/sales/accounts')) return 'crm-accounts';
        if (pathname.includes('/sales/opportunities')) return 'crm-opportunities';
        if (pathname.includes('/attendance')) return 'attendance';
        if (pathname.includes('/leaves')) return 'leaves';
        if (pathname.includes('/invoices')) return 'finance-invoices';
        if (pathname.includes('/expenses')) return 'finance-expenses';
        if (pathname.includes('/ai')) return 'ai-tools';
        return 'dashboard';
    };

    // Initialize state from localStorage (or default to collapsed)
    useEffect(() => {
        const saved = localStorage.getItem('sidebar-collapsed');
        if (saved !== null) {
            // Respect saved preference but if never set, stay collapsed as requested
            setIsCollapsed(saved === 'true');
        } else {
            setIsCollapsed(true);
        }
    }, []);

    // Persist state
    useEffect(() => {
        localStorage.setItem('sidebar-collapsed', String(isCollapsed));
    }, [isCollapsed]);

    const isAdmin = user?.role === 'admin' || user?.roles?.includes('admin');
    const isBillingPath = pathname.startsWith('/dashboard/billing');
    const showWall = isExpired && !(isAdmin && isBillingPath);

    useEffect(() => {
        if (!authLoading && !user) {
            router.push('/login');
            return;
        }

        if (!authLoading && user && company) {
            // Gate 1: Database config required
            if (!(company as any).databaseConfigured && pathname !== '/setup/configure') {
                router.push('/setup/configure');
                return;
            }

            // Gate 3: Mandate setup required for admins
            if (isAdmin && paymentsEnabled && !subLoading) {
                if (status === 'mandate_pending' && mandateStatus === 'pending' && !isBillingPath) {
                    router.push('/dashboard/billing');
                }
            }
        }
    }, [user, authLoading, company, pathname, router, status, mandateStatus, isAdmin, paymentsEnabled, subLoading, isBillingPath]);

    if (authLoading || settingsLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-3" />
                    <p className="text-gray-500 text-sm">Initializing {authLoading ? 'Profile' : 'Workspace'}...</p>
                </div>
            </div>
        );
    }

    if (!user) return null;

    // Force collapse on Apps & Settings screen as requested for "only show icon" look
    const isAppsScreen = pathname === '/dashboard/settings/apps';
    const effectiveIsCollapsed = isAppsScreen ? true : isCollapsed;

    return (
        <div className="min-h-screen bg-gray-50">
            <Sidebar
                isCollapsed={effectiveIsCollapsed}
                setIsCollapsed={setIsCollapsed}
                isHovered={isHovered}
                setIsHovered={setIsHovered}
            />
            <main
                className={clsx(
                    "flex flex-col min-h-screen transition-all duration-300 ease-in-out",
                    effectiveIsCollapsed ? "ml-[80px]" : "ml-[280px]"
                )}
            >
                {/* Top bar */}
                <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6 sticky top-0 z-20">
                    <GlobalSearch />
                    <div className="flex items-center gap-3">
                        <HelpIcon slug={getHelpSlug()} className="w-9 h-9" />
                        <NotificationsPanel />
                        <Link href="/dashboard/profile/me" className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer group">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                                {user.photoUrl ? (
                                    <img src={user.photoUrl} alt={user.name} className="w-full h-full rounded-full object-cover" />
                                ) : (
                                    <span className="text-white text-xs font-bold">{user.name?.[0]?.toUpperCase()}</span>
                                )}
                            </div>
                            <span className="text-sm font-medium text-gray-700 group-hover:text-indigo-600 transition-colors">{user.name?.split(' ')[0]}</span>
                            <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                        </Link>
                    </div>
                </header>

                <TrialBanner />
                {showWall && <SubscriptionExpiredWall />}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={pathname}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -15 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        className="flex-1 p-6"
                    >
                        {children}
                    </motion.div>
                </AnimatePresence>
            </main>
        </div>
    );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    return (
        <AuthProvider>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gray-50"><Loader2 className="w-8 h-8 animate-spin text-indigo-600" /></div>}>
                <DashboardInner>{children}</DashboardInner>
            </Suspense>
        </AuthProvider>
    );
}
