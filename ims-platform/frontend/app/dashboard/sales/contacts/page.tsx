'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../../lib/auth-context';
import api from '../../../../lib/api';
import {
    Users, Search, Mail, Phone, Building2, ChevronRight
} from 'lucide-react';
import Skeleton from '../../../../components/Skeleton';
import Link from 'next/link';

export default function ContactsPage() {
    const { user } = useAuth();
    const [contacts, setContacts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        api.get('/api/sales/contacts')
            .then(({ data }) => setContacts(data.contacts || data))
            .catch(() => setError('Failed to load contacts'))
            .finally(() => setLoading(false));
    }, []);

    const filteredContacts = contacts.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.accountId?.companyName?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div>
            <div className="page-header flex justify-between items-start">
                <div>
                    <h1 className="page-title text-indigo-900 flex items-center gap-2">
                        <Users className="w-6 h-6 text-indigo-600" />
                        Contacts Directory
                    </h1>
                    <p className="page-subtitle mt-1">Manage people, track communication history, and manage relationships.</p>
                </div>
            </div>

            {error && (
                <div className="text-red-600 bg-red-50 p-4 rounded-xl mb-6">
                    {error}
                </div>
            )}

            <div className="card overflow-hidden mt-4">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-4">
                    <div className="relative max-w-sm w-full">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search by name, email, or company..."
                            className="input pl-10 w-full"
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 text-xs uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-100">
                                <th className="p-4">Contact Name</th>
                                <th className="p-4">Account</th>
                                <th className="p-4">Contact Info</th>
                                <th className="p-4">Last Contacted</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="p-4"><Skeleton variant="text" width="180px" /></td>
                                        <td className="p-4"><Skeleton variant="text" width="140px" /></td>
                                        <td className="p-4"><Skeleton variant="text" width="160px" /></td>
                                        <td className="p-4"><Skeleton variant="text" width="100px" /></td>
                                        <td className="p-4"></td>
                                    </tr>
                                ))
                            ) : filteredContacts.length > 0 ? (
                                filteredContacts.map(contact => (
                                    <tr key={contact._id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-100 to-indigo-200 flex items-center justify-center text-indigo-700 font-bold flex-shrink-0">
                                                    {contact.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-gray-900">{contact.name}</div>
                                                    {contact.role && <div className="text-xs text-gray-500">{contact.role}</div>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                                                <Building2 className="w-4 h-4 text-gray-400" />
                                                {contact.accountId?.companyName || '—'}
                                            </div>
                                        </td>
                                        <td className="p-4 space-y-1">
                                            {contact.email && (
                                                <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                                    <Mail className="w-3.5 h-3.5 text-gray-400" />
                                                    <a href={`mailto:${contact.email}`} className="hover:text-indigo-600 hover:underline">{contact.email}</a>
                                                </div>
                                            )}
                                            {contact.phone && (
                                                <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                                    <Phone className="w-3.5 h-3.5 text-gray-400" />
                                                    <a href={`tel:${contact.phone}`} className="hover:text-indigo-600 hover:underline">{contact.phone}</a>
                                                </div>
                                            )}
                                            {!contact.email && !contact.phone && <span className="text-sm text-gray-400">—</span>}
                                        </td>
                                        <td className="p-4 text-sm text-gray-600">
                                            {contact.lastContacted ? new Date(contact.lastContacted).toLocaleDateString() : 'Never'}
                                        </td>
                                        <td className="p-4 text-right">
                                            <Link href={`/dashboard/sales/contacts/${contact._id}`} className="text-indigo-600 hover:text-indigo-800 text-sm font-medium flex items-center justify-end gap-1 px-2 w-full">
                                                <span>View Profile</span>
                                                <ChevronRight className="w-4 h-4 opacity-0 -ml-2 group-hover:opacity-100 group-hover:ml-0 transition-all" />
                                            </Link>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={5} className="p-8 text-center text-gray-500">
                                        <Users className="w-8 h-8 opacity-20 mx-auto mb-3" />
                                        No contacts found matching your criteria.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
