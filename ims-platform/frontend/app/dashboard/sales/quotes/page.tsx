'use client';

import { useState, useEffect } from 'react';
import {
    FileText, Plus, Search, Filter, ArrowRight, DollarSign,
    Calendar, Download, CheckCircle, Clock, X, Trash2
} from 'lucide-react';
import api from '../../../../lib/api';
import toast from 'react-hot-toast';
import moment from 'moment';
import clsx from 'clsx';
import { useAuth } from '../../../../lib/auth-context';

export default function QuotesPage() {
    const { user } = useAuth();
    const [quotes, setQuotes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        validUntil: moment().add(30, 'days').format('YYYY-MM-DD'),
        notes: '',
        clientName: '',
        items: [{ description: '', quantity: 1, unitPrice: 0, tax: 0, total: 0 }],
        discount: 0
    });
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetchQuotes();
    }, []);

    const fetchQuotes = async () => {
        try {
            setLoading(true);
            const res = await api.get('/api/sales/quotes');
            setQuotes(res.data.quotes || []);
        } catch (error) {
            toast.error('Failed to load quotes');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateQuote = async () => {
        if (formData.items.length === 0 || !formData.items[0].description) {
            return toast.error('Add at least one item');
        }

        try {
            setSaving(true);

            // Recalculate totals
            let subtotal = 0;
            let taxTotal = 0;
            const processedItems = formData.items.map(item => {
                const total = item.quantity * item.unitPrice;
                const taxAmount = total * (item.tax / 100);
                subtotal += total;
                taxTotal += taxAmount;
                return { ...item, total: total + taxAmount };
            });

            const grandTotal = subtotal + taxTotal - Number(formData.discount);

            await api.post('/api/sales/quotes', {
                validUntil: formData.validUntil,
                notes: formData.notes,
                items: processedItems,
                subtotal,
                taxTotal,
                discount: Number(formData.discount),
                grandTotal
            });

            toast.success('Quote created successfully');
            setIsModalOpen(false);
            fetchQuotes();
        } catch (error: any) {
            toast.error(error.response?.data?.error || 'Failed to create quote');
        } finally {
            setSaving(false);
        }
    };

    const updateItem = (index: number, field: string, value: any) => {
        const newItems = [...formData.items];
        newItems[index] = { ...newItems[index], [field]: value };
        // auto-calc line total for visual feedback
        const total = Number(newItems[index].quantity) * Number(newItems[index].unitPrice);
        const withTax = total + (total * (Number(newItems[index].tax) / 100));
        newItems[index].total = withTax;

        setFormData({ ...formData, items: newItems });
    };

    const addItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { description: '', quantity: 1, unitPrice: 0, tax: 0, total: 0 }]
        });
    };

    const removeItem = (index: number) => {
        const newItems = [...formData.items];
        newItems.splice(index, 1);
        setFormData({ ...formData, items: newItems });
    };

    const filteredQuotes = quotes.filter(q =>
        q.quoteNumber?.toLowerCase().includes(search.toLowerCase()) ||
        q.createdBy?.name?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="space-y-6">
            <div className="page-header flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 text-white rounded-xl flex items-center justify-center shadow-lg shadow-indigo-100">
                        <FileText className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="page-title">Quotations</h1>
                        <p className="page-subtitle">Manage and generate sales quotes</p>
                    </div>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="btn btn-primary flex items-center gap-2 px-4 py-2"
                >
                    <Plus className="w-4 h-4" /> New Quote
                </button>
            </div>

            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-4 flex flex-wrap gap-4 items-center justify-between">
                <div className="relative flex-1 min-w-[250px] max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search quote number, creator..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input pl-10 w-full bg-white border-gray-200"
                    />
                </div>
                <button className="btn bg-gray-50 text-gray-700 hover:bg-gray-100 flex items-center gap-2 border border-gray-200">
                    <Filter className="w-4 h-4" /> Filter
                </button>
            </div>

            {/* Table */}
            <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Quote Number</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Date / Valid Until</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Creator</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Value</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-center">Status</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-gray-500">
                                        <div className="flex justify-center"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div></div>
                                    </td>
                                </tr>
                            ) : filteredQuotes.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="p-8 text-center text-gray-500">
                                        No quotes found matching your search.
                                    </td>
                                </tr>
                            ) : (
                                filteredQuotes.map((quote) => (
                                    <tr key={quote._id} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="p-4">
                                            <div className="font-semibold text-gray-900">{quote.quoteNumber}</div>
                                            {quote.clientId && <div className="text-xs text-gray-500">{quote.clientId?.company || quote.clientId?.name}</div>}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2 text-sm text-gray-900">
                                                <Calendar className="w-4 h-4 text-gray-400" />
                                                {moment(quote.createdAt).format('MMM D, YYYY')}
                                            </div>
                                            <div className="text-xs text-gray-500 mt-1">
                                                Valid until: {moment(quote.validUntil).format('MMM D, YYYY')}
                                            </div>
                                        </td>
                                        <td className="p-4 text-sm text-gray-700">
                                            {quote.createdBy?.name || 'Unknown'}
                                        </td>
                                        <td className="p-4">
                                            <div className="font-bold text-gray-900">${quote.grandTotal?.toLocaleString()}</div>
                                            <div className="text-xs text-gray-500">{quote.items?.length || 0} items</div>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={clsx(
                                                "px-2.5 py-1 text-xs font-semibold rounded-full border",
                                                quote.status === 'Draft' ? "bg-gray-100 text-gray-700 border-gray-200" :
                                                    quote.status === 'Sent' ? "bg-blue-100 text-blue-700 border-blue-200" :
                                                        quote.status === 'Accepted' ? "bg-emerald-100 text-emerald-700 border-emerald-200" :
                                                            "bg-red-100 text-red-700 border-red-200"
                                            )}>
                                                {quote.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg" title="View PDF">
                                                <Download className="w-4 h-4" />
                                            </button>
                                            <button className="p-1.5 text-gray-400 hover:text-gray-900 hover:bg-gray-100 rounded-lg" title="View Details">
                                                <ArrowRight className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Quote Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col pt-6 pb-0 animate-in fade-in zoom-in-95 duration-200">
                        <div className="px-6 flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-gray-900">Create New Quote</h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full p-2 transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-6 custom-scrollbar">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Valid Until *</label>
                                    <input
                                        type="date"
                                        value={formData.validUntil}
                                        onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                                        className="input w-full bg-white border-gray-200"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Discount Amount ($)</label>
                                    <input
                                        type="number" min="0"
                                        value={formData.discount}
                                        onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) })}
                                        className="input w-full bg-white border-gray-200"
                                    />
                                </div>
                            </div>

                            <div className="border border-gray-200 rounded-xl overflow-hidden mt-6 shadow-sm">
                                <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 flex justify-between items-center">
                                    <h3 className="font-semibold text-gray-700">Line Items</h3>
                                    <button onClick={addItem} className="text-sm font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                                        <Plus className="w-4 h-4" /> Add Item
                                    </button>
                                </div>
                                <div className="p-4 space-y-4">
                                    {formData.items.map((item, index) => (
                                        <div key={index} className="flex gap-4 items-start relative group">
                                            <div className="flex-1">
                                                <input
                                                    type="text" placeholder="Item description"
                                                    value={item.description}
                                                    onChange={e => updateItem(index, 'description', e.target.value)}
                                                    className="input w-full border-gray-200"
                                                />
                                            </div>
                                            <div className="w-24">
                                                <input
                                                    type="number" placeholder="Qty" min="1"
                                                    title="Quantity"
                                                    value={item.quantity}
                                                    onChange={e => updateItem(index, 'quantity', Number(e.target.value))}
                                                    className="input w-full border-gray-200"
                                                />
                                            </div>
                                            <div className="w-32">
                                                <div className="relative">
                                                    <DollarSign className="w-3 h-3 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                                    <input
                                                        type="number" placeholder="Price" min="0" step="0.01"
                                                        value={item.unitPrice} title="Unit Price"
                                                        onChange={e => updateItem(index, 'unitPrice', Number(e.target.value))}
                                                        className="input w-full pl-7 border-gray-200"
                                                    />
                                                </div>
                                            </div>
                                            <div className="w-24">
                                                <div className="relative">
                                                    <input
                                                        type="number" placeholder="Tax" min="0" max="100"
                                                        value={item.tax} title="Tax %"
                                                        onChange={e => updateItem(index, 'tax', Number(e.target.value))}
                                                        className="input w-full pr-7 border-gray-200"
                                                    />
                                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">%</span>
                                                </div>
                                            </div>
                                            <div className="w-24 flex items-center h-10 text-gray-900 font-semibold justify-end">
                                                ${item.total.toFixed(2)}
                                            </div>
                                            <button
                                                onClick={() => removeItem(index)}
                                                className="mt-2 text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-red-50"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Additional Notes</label>
                                <textarea
                                    rows={3}
                                    value={formData.notes}
                                    placeholder="Terms, conditions, or extra information..."
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    className="input w-full py-3 resize-none border-gray-200"
                                />
                            </div>
                        </div>

                        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between mt-auto">
                            <div className="text-lg text-gray-700">
                                Estimated Total: <span className="font-bold text-gray-900">${(formData.items.reduce((sum, item) => sum + item.total, 0) - formData.discount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex gap-3">
                                <button onClick={() => setIsModalOpen(false)} className="btn bg-white border border-gray-200 text-gray-700 hover:bg-gray-50">Cancel</button>
                                <button onClick={handleCreateQuote} disabled={saving} className="btn bg-indigo-600 text-white rounded-xl shadow-lg border-2 border-transparent px-6 hover:bg-indigo-700 transition-colors">
                                    {saving ? 'Creating...' : 'Generate Quote'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <style jsx>{`
                .custom-scrollbar::-webkit-scrollbar { width: 6px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #e5e7eb; border-radius: 10px; }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #d1d5db; }
            `}</style>
        </div>
    );
}
