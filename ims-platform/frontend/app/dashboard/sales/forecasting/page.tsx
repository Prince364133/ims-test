'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../../../../lib/auth-context';
import api from '../../../../lib/api';
import { TrendingUp, Calendar, AlertCircle } from 'lucide-react';
import Skeleton, { SkeletonStatsCard } from '../../../../components/Skeleton';
import clsx from 'clsx';

export default function ForecastingPage() {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<any>(null);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                const res = await api.get('/api/sales/forecasting');
                setData(res.data);
            } catch (err: any) {
                console.error('Error fetching forecasting data', err);
                setError(err.response?.data?.message || 'Failed to load forecasting data');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    if (error) {
        return (
            <div className="p-6">
                <div className="bg-red-50 text-red-600 p-4 rounded-lg flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    {error}
                </div>
            </div>
        );
    }

    return (
        <div className="p-6 max-w-7xl mx-auto">
            <div className="mb-8 border-b pb-4">
                <h1 className="text-2xl font-bold font-heading text-gray-900 flex items-center">
                    <TrendingUp className="w-6 h-6 mr-3 text-indigo-600" />
                    Sales Forecasting
                </h1>
                <p className="text-gray-500 mt-1">Quarterly and Yearly Pipeline Expectations vs Probability Weighted Values.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Quarterly View */}
                <div className="card p-6 border-t-4 border-indigo-500">
                    <div className="flex items-center space-x-3 mb-6">
                        <div className="bg-indigo-100 p-3 rounded-full text-indigo-600">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">Current Quarter</h2>
                    </div>

                    {loading ? (
                        <div className="space-y-4">
                            <Skeleton height="80px" />
                            <Skeleton height="80px" />
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="bg-gray-50 p-5 rounded-lg border border-gray-100">
                                <p className="text-sm font-medium text-gray-500 mb-1">Total Pipeline (Expected)</p>
                                <p className="text-3xl font-bold text-gray-900">
                                    ${(data?.quarterly?.expected || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="bg-indigo-50 p-5 rounded-lg border border-indigo-100">
                                <p className="text-sm font-medium text-indigo-600 mb-1">Weighted Forecast</p>
                                <p className="text-3xl font-bold text-indigo-700">
                                    ${(data?.quarterly?.weighted || 0).toLocaleString()}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Yearly View */}
                <div className="card p-6 border-t-4 border-emerald-500">
                    <div className="flex items-center space-x-3 mb-6">
                        <div className="bg-emerald-100 p-3 rounded-full text-emerald-600">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">Current Year</h2>
                    </div>

                    {loading ? (
                        <div className="space-y-4">
                            <Skeleton height="80px" />
                            <Skeleton height="80px" />
                        </div>
                    ) : (
                        <div className="space-y-6">
                            <div className="bg-gray-50 p-5 rounded-lg border border-gray-100">
                                <p className="text-sm font-medium text-gray-500 mb-1">Total Pipeline (Expected)</p>
                                <p className="text-3xl font-bold text-gray-900">
                                    ${(data?.yearly?.expected || 0).toLocaleString()}
                                </p>
                            </div>
                            <div className="bg-emerald-50 p-5 rounded-lg border border-emerald-100">
                                <p className="text-sm font-medium text-emerald-600 mb-1">Weighted Forecast</p>
                                <p className="text-3xl font-bold text-emerald-700">
                                    ${(data?.yearly?.weighted || 0).toLocaleString()}
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="mt-8 bg-blue-50 p-4 rounded-lg flex items-start text-blue-800 text-sm">
                <AlertCircle className="w-5 h-5 mr-3 mt-0.5 flex-shrink-0" />
                <p>
                    <strong>How this works:</strong> The Expected Pipeline is the combined total value of all active deals closing within the specified period. The Weighted Forecast takes this a step further by multiplying each deal's value by its probabilistic Win Likelihood (from the Stage Weight and Engagement Score algorithm) to provide a more realistic expectation of actual incoming revenue.
                </p>
            </div>
        </div>
    );
}
