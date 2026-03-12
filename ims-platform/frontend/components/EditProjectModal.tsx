'use client';

import { useState, FormEvent } from 'react';
import api from '../lib/api';
import {
    X, FolderKanban, Loader2, Calendar, Flag,
    AlignLeft
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';

interface Props {
    project: any;
    onClose: () => void;
    onSuccess: (project: any) => void;
}

const STATUS_OPTS = ['planning', 'in_progress', 'on_hold', 'completed', 'cancelled'];
const PRIORITY_OPTS = [
    { value: 'low', label: 'Low', dot: 'bg-gray-400' },
    { value: 'medium', label: 'Medium', dot: 'bg-blue-500' },
    { value: 'high', label: 'High', dot: 'bg-orange-500' },
    { value: 'critical', label: 'Critical', dot: 'bg-red-500' },
];

export default function EditProjectModal({ project, onClose, onSuccess }: Props) {
    const [submitting, setSubmitting] = useState(false);

    const [name, setName] = useState(project.name || '');
    const [description, setDescription] = useState(project.description || '');
    const [status, setStatus] = useState(project.status || 'planning');
    const [priority, setPriority] = useState(project.priority || 'medium');
    const [startDate, setStartDate] = useState(project.startDate ? project.startDate.split('T')[0] : '');
    const [deadline, setDeadline] = useState(project.deadline ? project.deadline.split('T')[0] : '');

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return toast.error('Project name is required');
        setSubmitting(true);
        try {
            const { data } = await api.put(`/api/projects/${project._id}`, {
                name: name.trim(),
                description: description.trim(),
                status,
                priority,
                startDate: startDate || undefined,
                deadline: deadline || undefined,
            });
            toast.success('Project updated!');
            onSuccess(data.project);
            onClose();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to update project');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg z-10 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                            <FolderKanban className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="font-bold text-gray-900">Edit Project</h2>
                            <p className="text-xs text-gray-400">Update project details</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>

                <form onSubmit={submit} className="flex-1 overflow-y-auto p-6 space-y-4">
                    {/* Name */}
                    <div>
                        <label className="label">Project Name <span className="text-red-400">*</span></label>
                        <input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="e.g. Acme Website Redesign"
                            className="input"
                            required
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="label flex items-center gap-1.5"><AlignLeft className="w-3.5 h-3.5" />Description</label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            placeholder="What's this project about?"
                            rows={3}
                            className="input resize-none"
                        />
                    </div>

                    {/* Status + Priority */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="label">Status</label>
                            <select value={status} onChange={e => setStatus(e.target.value)} className="select">
                                {STATUS_OPTS.map(s => (
                                    <option key={s} value={s}>{s.replace('_', ' ')}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="label flex items-center gap-1.5"><Flag className="w-3.5 h-3.5" />Priority</label>
                            <div className="flex gap-1 flex-wrap mt-1">
                                {PRIORITY_OPTS.map(p => (
                                    <button
                                        key={p.value}
                                        type="button"
                                        onClick={() => setPriority(p.value)}
                                        className={clsx(
                                            'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all',
                                            priority === p.value
                                                ? 'border-indigo-400 bg-indigo-50 text-indigo-700 ring-2 ring-indigo-200'
                                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                        )}
                                    >
                                        <span className={clsx('w-1.5 h-1.5 rounded-full', p.dot)} />
                                        {p.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Dates */}
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="label flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />Start Date</label>
                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input" />
                        </div>
                        <div>
                            <label className="label flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" />Deadline</label>
                            <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} className="input" />
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 pt-6 border-t border-gray-100 mt-6">
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn-secondary"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting}
                            className="btn-primary"
                        >
                            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderKanban className="w-4 h-4" />}
                            {submitting ? 'Updating...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
