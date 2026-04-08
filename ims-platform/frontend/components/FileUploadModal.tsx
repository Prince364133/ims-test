'use client';

import { useCallback, useState, useRef, useEffect } from 'react';
import { Upload, X, FileIcon, ImageIcon, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import api from '../lib/api';
import clsx from 'clsx';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface Props {
    relatedId: string;
    relatedModel: string;
    onClose: () => void;
    onSuccess: (file: any) => void;
}

interface FileItem {
    file: File;
    preview?: string;
    status: 'pending' | 'uploading' | 'done' | 'error';
    progress: number;
    error?: string;
    result?: any;
}

const MAX_SIZE_MB = 10;
const ACCEPTED = ['image/*', '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.zip'];

function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function FileUploadModal({ relatedId, relatedModel, onClose, onSuccess }: Props) {
    const [items, setItems] = useState<FileItem[]>([]);
    const [activeTab, setActiveTab] = useState<'upload' | 'link'>('upload');
    const [linkName, setLinkName] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [linkCategory, setLinkCategory] = useState('General');
    const [linkDescription, setLinkDescription] = useState('');
    const [isSavingLink, setIsSavingLink] = useState(false);
    const [dragging, setDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const [settingsLoading, setSettingsLoading] = useState(true);
    const [driveConfigured, setDriveConfigured] = useState(false);

    useEffect(() => {
        api.get('/api/settings').then(({ data }) => {
            const settings = data?.settings;
            if (settings) {
                const isDrive = settings.storageMode === 'google_drive';
                const hasKeys = !!settings.googleDriveServiceAccount && !!settings.googleDriveFolderId;
                const configured = isDrive && hasKeys;
                setDriveConfigured(configured);
                
                // Root Cause Fix: Automatically switch to link tab if drive is not configured
                if (!configured) {
                    setActiveTab('link');
                }
            }
        }).catch(() => { }).finally(() => setSettingsLoading(false));
    }, []);

    const addFiles = useCallback((files: File[]) => {
        const newItems: FileItem[] = files
            .filter(f => f.size <= MAX_SIZE_MB * 1024 * 1024)
            .map((file) => ({
                file,
                preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
                status: 'pending',
                progress: 0,
            }));
        setItems((prev) => [...prev, ...newItems]);
    }, []);

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(false);
        addFiles(Array.from(e.dataTransfer.files));
    };

    const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) addFiles(Array.from(e.target.files));
    };

    const removeItem = (idx: number) => {
        setItems((prev) => {
            const next = [...prev];
            if (next[idx].preview) URL.revokeObjectURL(next[idx].preview!);
            next.splice(idx, 1);
            return next;
        });
    };

    const uploadAll = async () => {
        const pending = items.filter(i => i.status === 'pending');
        for (const item of pending) {
            const idx = items.indexOf(item);
            setItems(prev => prev.map((it, i) => i === idx ? { ...it, status: 'uploading' } : it));
            try {
                const form = new FormData();
                form.append('file', item.file);
                form.append('relatedId', relatedId);
                form.append('relatedModel', relatedModel);
                const { data } = await api.post('/api/files/upload', form, {
                    onUploadProgress: (e) => {
                        const pct = Math.round((e.loaded / (e.total || 1)) * 100);
                        setItems(prev => prev.map((it, i) => i === idx ? { ...it, progress: pct } : it));
                    },
                });
                setItems(prev => prev.map((it, i) => i === idx ? { ...it, status: 'done', progress: 100, result: data.document } : it));
                onSuccess(data.document);
            } catch (err: any) {
                setItems(prev => prev.map((it, i) => i === idx ? { ...it, status: 'error', error: err?.response?.data?.error || 'Upload failed' } : it));
            }
        }
    };

    const handleAddLink = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!linkUrl) return;
        setIsSavingLink(true);
        try {
            const { data } = await api.post('/api/files/link', {
                name: linkName || linkUrl.split('/').pop() || 'Untitled Link',
                fileUrl: linkUrl,
                category: linkCategory,
                description: linkDescription,
                relatedId,
                relatedModel
            });
            onSuccess(data.document);
            onClose();
        } catch (err: any) {
            toast.error(err?.response?.data?.error || 'Failed to add link');
        } finally {
            setIsSavingLink(false);
        }
    };

    const allDone = items.length > 0 && items.every(i => i.status === 'done' || i.status === 'error');
    const hasPending = items.some(i => i.status === 'pending');
    const isUploading = items.some(i => i.status === 'uploading');

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 z-10 overflow-hidden">
                <div className="flex items-center justify-between mb-5">
                    <h2 className="text-lg font-bold text-gray-900">Manage Documents</h2>
                    <button onClick={onClose} aria-label="Close modal" className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">
                        <X className="w-4 h-4 text-gray-500" />
                    </button>
                </div>

                {settingsLoading ? (
                    <div className="flex flex-col items-center justify-center py-16">
                        <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-3" />
                        <p className="text-sm text-gray-500">Checking configuration...</p>
                    </div>
                ) : (
                    <>
                        {/* Tabs */}
                        <div className="flex p-1 bg-gray-100 rounded-xl mb-5">
                            <button
                                onClick={() => setActiveTab('upload')}
                                className={clsx(
                                    "flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all",
                                    activeTab === 'upload' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                                )}
                            >
                                Upload Files
                            </button>
                            <button
                                onClick={() => setActiveTab('link')}
                                className={clsx(
                                    "flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all",
                                    activeTab === 'link' ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
                                )}
                            >
                                Add via Link
                            </button>
                        </div>

                        {activeTab === 'upload' ? (
                            <>
                                {/* Optional: Subtle warning if not configured instead of a blocking screen */}
                                {!driveConfigured && !settingsLoading && (
                                    <div className="flex items-center gap-2 p-2.5 bg-amber-50 border border-amber-100 rounded-xl mb-4">
                                        <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                                        <p className="text-[10px] text-amber-700 leading-tight">
                                            Cloud storage is not configured. Uploads may fail. Use <b>Add via Link</b> for external documents.
                                        </p>
                                    </div>
                                )}

                                {/* Drop zone */}
                                <div
                                    onDrop={onDrop}
                                    onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                                    onDragLeave={() => setDragging(false)}
                                    onClick={() => inputRef.current?.click()}
                                    className={clsx(
                                        'border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all',
                                        dragging
                                            ? 'border-indigo-500 bg-indigo-50'
                                            : 'border-gray-200 hover:border-indigo-400 hover:bg-gray-50'
                                    )}
                                >
                                    <Upload className={clsx('w-8 h-8 mx-auto mb-2', dragging ? 'text-indigo-500' : 'text-gray-300')} />
                                    <p className="text-sm font-medium text-gray-700">
                                        {dragging ? 'Drop files here' : 'Drag & drop or click to browse'}
                                    </p>
                                    <p className="text-xs text-gray-400 mt-1">PDF, Word, Excel, Images, ZIP · Max {MAX_SIZE_MB}MB each</p>
                                    <input
                                        ref={inputRef}
                                        type="file"
                                        multiple
                                        title="Select files to upload"
                                        accept={ACCEPTED.join(',')}
                                        onChange={onInputChange}
                                        className="hidden"
                                    />
                                </div>

                                {/* File list */}
                                {items.length > 0 && (
                                    <div className="mt-4 space-y-2 max-h-52 overflow-y-auto scrollbar-thin pr-1">
                                        {items.map((item, idx) => (
                                            <div key={idx} className="flex items-center gap-3 p-2.5 bg-gray-50 rounded-xl">
                                                <div className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100 flex items-center justify-center">
                                                    {item.preview
                                                        ? <img src={item.preview} alt="" className="w-full h-full object-cover" />
                                                        : <FileIcon className="w-4 h-4 text-gray-400" />
                                                    }
                                                </div>

                                                <div className="flex-1 min-w-0">
                                                    <p className="text-xs font-medium text-gray-800 truncate">{item.file.name}</p>
                                                    <p className="text-[10px] text-gray-400">{formatBytes(item.file.size)}</p>
                                                    {item.status === 'uploading' && (
                                                        <div 
                                                            className="h-1 bg-gray-200 rounded-full mt-1 overflow-hidden" 
                                                            {...{
                                                                role: "progressbar",
                                                                "aria-valuenow": Math.round(item.progress || 0),
                                                                "aria-valuemin": 0,
                                                                "aria-valuemax": 100,
                                                                "aria-label": `Upload progress: ${Math.round(item.progress || 0)}%`
                                                            }}
                                                        >
                                                            <div 
                                                                className="h-full bg-indigo-500 rounded-full transition-all" 
                                                                {...{ style: { width: `${item.progress}%` } as React.CSSProperties }} 
                                                            />
                                                        </div>
                                                    )}
                                                    {item.status === 'error' && (
                                                        <p className="text-[10px] text-red-500 mt-0.5">{item.error}</p>
                                                    )}
                                                </div>

                                                <div className="flex-shrink-0">
                                                    {item.status === 'pending' && (
                                                        <button onClick={() => removeItem(idx)} aria-label="Remove file" className="text-gray-300 hover:text-red-400 transition-colors">
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                    {item.status === 'uploading' && <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />}
                                                    {item.status === 'done' && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                                                    {item.status === 'error' && <AlertCircle className="w-4 h-4 text-red-400" />}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="flex gap-3 mt-5">
                                    <button onClick={onClose} className="btn-secondary flex-1">
                                        {allDone ? 'Close' : 'Cancel'}
                                    </button>
                                    {!allDone && (
                                        <button
                                            onClick={uploadAll}
                                            disabled={!hasPending || isUploading}
                                            className="btn-primary flex-1"
                                        >
                                            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                                            {isUploading ? 'Uploading...' : `Upload ${items.filter(i => i.status === 'pending').length} file${items.filter(i => i.status === 'pending').length !== 1 ? 's' : ''}`}
                                        </button>
                                    )}
                                </div>
                            </>
                        ) : (
                            <form onSubmit={handleAddLink} className="space-y-4">
                                <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl mb-2">
                                    <p className="text-xs text-blue-700 leading-relaxed">
                                        Use this option if your file is already on <b>Google Drive</b> or <b>OneDrive</b> and you want to keep it there.
                                    </p>
                                </div>
                                <div>
                                    <label htmlFor="linkName" className="label">Display Name</label>
                                    <input
                                        id="linkName"
                                        value={linkName}
                                        onChange={e => setLinkName(e.target.value)}
                                        placeholder="e.g. Project Proposal"
                                        className="input"
                                        required
                                    />
                                </div>
                                <div>
                                    <label htmlFor="linkUrl" className="label">File URL</label>
                                    <input
                                        id="linkUrl"
                                        value={linkUrl}
                                        onChange={e => setLinkUrl(e.target.value)}
                                        placeholder="https://drive.google.com/..."
                                        className="input"
                                        type="url"
                                        required
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="linkCategory" className="label">Category</label>
                                        <select 
                                            id="linkCategory"
                                            value={linkCategory} 
                                            onChange={e => setLinkCategory(e.target.value)}
                                            className="input"
                                        >
                                            <option value="General">General</option>
                                            <option value="Project">Project File</option>
                                            <option value="Contract">Contract/Agreement</option>
                                            <option value="Finance">Financial/Receipt</option>
                                            <option value="Asset">Brand Asset</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="linkConfidential" className="label">Confidential</label>
                                        <div className="flex items-center h-[42px]">
                                            <input id="linkConfidential" type="checkbox" className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
                                            <span className="ml-2 text-xs text-gray-500">Admin Only</span>
                                        </div>
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="linkDescription" className="label">Description</label>
                                    <textarea
                                        id="linkDescription"
                                        value={linkDescription}
                                        onChange={e => setLinkDescription(e.target.value)}
                                        placeholder="Add some context about this link..."
                                        className="input min-h-[80px] py-2"
                                    />
                                </div>
                                <div className="flex gap-3 pt-2">
                                    <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
                                    <button
                                        type="submit"
                                        disabled={isSavingLink || !linkUrl}
                                        className="btn-primary flex-1"
                                    >
                                        {isSavingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                                        {isSavingLink ? 'Saving...' : 'Add Link'}
                                    </button>
                                </div>
                            </form>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
