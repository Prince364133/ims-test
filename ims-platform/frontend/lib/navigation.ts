import {
    LayoutDashboard, FolderKanban, CheckSquare, Users, Building2, LayoutGrid,
    Calendar, MessageSquare, BarChart3, Briefcase, Target, Star,
    Settings, LogOut, Loader2, ChevronDown, ChevronRight, DollarSign, FileText, BookOpen, Sparkles,
    CalendarDays, Clock, Receipt, FilePlus2, HelpCircle, Monitor, Globe, LifeBuoy, CreditCard,
    TrendingUp, Magnet, Landmark, PieChart, Activity, FileSignature, Bot, Lightbulb, UserSquare,
    ClipboardList, Palmtree, Wallet, Banknote, Package, PlusCircle,
    ChevronLeft, Menu, Mail, FolderOpen, Video, Database,
} from 'lucide-react';

export const navigation = [
    {
        name: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['admin', 'manager', 'hr', 'employee', 'client']
    },
    {
        name: 'CEO Insights',
        href: '/dashboard/admin',
        id: 'ceo-insights',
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
        roles: ['admin', 'hr'],
        items: [
            { id: 'employees', name: 'Employee Directory', href: '/dashboard/employees', icon: Users, roles: ['admin', 'hr'] },
            { id: 'attendance', name: 'Attendance', href: '/dashboard/attendance', icon: Calendar, roles: ['admin', 'hr'] },
            { id: 'leaves', name: 'Leaves', href: '/dashboard/leaves', icon: Palmtree, roles: ['admin', 'hr', 'employee'] },
            { id: 'holidays', name: 'Holidays', href: '/dashboard/holidays', icon: CalendarDays, roles: ['admin', 'hr', 'employee'] },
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
        ]
    },

    {
        group: 'More',
        icon: PlusCircle,
        roles: ['admin', 'manager', 'hr'],
        items: [
            { name: 'Apps', href: '/dashboard/settings/apps', icon: LayoutGrid, roles: ['admin'] },
            { name: 'Global Configs', href: '/dashboard/settings/global-configs', icon: Globe, roles: ['admin'] },
        ]
    },
];
