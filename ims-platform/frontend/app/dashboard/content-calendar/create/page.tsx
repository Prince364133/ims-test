'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { contentCalendarService, CalendarConfig } from '../../../../lib/services/content-calendar.service';
import toast from 'react-hot-toast';
import { Sparkles, ChevronRight, ChevronLeft, Calendar as CalendarIcon, Target, Users, Megaphone, Hash, BarChart3, Settings2 } from 'lucide-react';
import clsx from 'clsx';

const STEPS = [
    { id: 1, title: 'Basic Info', icon: Settings2 },
    { id: 2, title: 'Audience', icon: Users },
    { id: 3, title: 'Platforms & Time', icon: CalendarIcon },
    { id: 4, title: 'Content Strategy', icon: Target },
    { id: 5, title: 'Brand Voice', icon: Megaphone },
    { id: 6, title: 'Goals', icon: BarChart3 },
    { id: 7, title: 'Hashtags & Competitors', icon: Hash },
];

export default function CreateCalendarPage() {
    const router = useRouter();
    const [currentStep, setCurrentStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [config, setConfig] = useState<CalendarConfig>({
        brand_name: '',
        industry: '',
        subdomain: '',
        target_audience: '',
        platforms: ['Instagram', 'LinkedIn'],
        durationWords: '1 month',
        frequency: '3x a week',
        startDate: new Date().toISOString().split('T')[0],
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        contentPillars: ['Educational', 'Promotional', 'Behind the Scenes'],
        brandVoice: 'Professional yet approachable',
        engagementGoal: 'Increase brand awareness and website traffic',
        hashtagStrategy: 'Mix of broad and niche industry tags',
        competitors: [],
    });

    const handleNext = () => {
        if (currentStep < 7) setCurrentStep(c => c + 1);
    };

    const handlePrev = () => {
        if (currentStep > 1) setCurrentStep(c => c - 1);
    };

    const handleChange = (field: keyof CalendarConfig, value: any) => {
        setConfig(prev => ({ ...prev, [field]: value }));
    };

    const handleArrayInput = (field: 'contentPillars' | 'competitors', value: string) => {
        const arr = value.split(',').map(s => s.trim()).filter(Boolean);
        handleChange(field, arr);
    };

    const handlePlatformToggle = (platform: string) => {
        setConfig(prev => {
            const temp = [...prev.platforms];
            if (temp.includes(platform)) {
                return { ...prev, platforms: temp.filter(p => p !== platform) };
            } else {
                return { ...prev, platforms: [...temp, platform] };
            }
        });
    };

    const handleSubmit = async () => {
        setIsGenerating(true);
        try {
            const res = await contentCalendarService.createCalendar(config);
            toast.success('Calendar generated successfully!');
            router.push(`/dashboard/content-calendar/${res.calendar_id}`);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to generate calendar');
        } finally {
            setIsGenerating(false);
        }
    };

    const isStepValid = () => {
        switch (currentStep) {
            case 1: return !!config.brand_name && !!config.industry;
            case 2: return !!config.target_audience;
            case 3: return config.platforms.length > 0 && !!config.startDate;
            case 4: return config.contentPillars.length > 0;
            case 5: return !!config.brandVoice;
            case 6: return !!config.engagementGoal;
            case 7: return true; // Optional fields
            default: return true;
        }
    };

    return (
        <div className="max-w-4xl mx-auto">
            <div className="mb-8">
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-indigo-600" />
                    AI Content Calendar Creator
                </h1>
                <p className="text-gray-500 mt-2">Configure your brand details and let AI generate a complete content strategy.</p>
            </div>

            {/* Stepper */}
            <div className="mb-8 flex justify-between items-center relative">
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-gray-100 rounded-full -z-10"></div>
                <div 
                    className={`absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-indigo-600 rounded-full -z-10 transition-all duration-300 w-[${Math.round(((currentStep - 1) / (STEPS.length - 1)) * 100)}%]`}
                    aria-hidden="true"
                    data-progress={`${Math.round(((currentStep - 1) / (STEPS.length - 1)) * 100)}`}
                    ref={(el) => { if (el) el.style.width = `${((currentStep - 1) / (STEPS.length - 1)) * 100}%`; }}
                ></div>
                
                {STEPS.map((step, idx) => {
                    const Icon = step.icon;
                    const isActive = currentStep === step.id;
                    const isCompleted = currentStep > step.id;
                    return (
                        <div key={step.id} className="flex flex-col items-center gap-2 bg-white px-2">
                            <div className={clsx(
                                "w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors",
                                isActive ? "border-indigo-600 bg-indigo-50 text-indigo-600" :
                                isCompleted ? "border-indigo-600 bg-indigo-600 text-white" :
                                "border-gray-200 bg-white text-gray-400"
                            )}>
                                <Icon className="w-5 h-5" />
                            </div>
                            <span className={clsx(
                                "text-xs font-medium hidden md:block",
                                isActive || isCompleted ? "text-gray-900" : "text-gray-400"
                            )}>{step.title}</span>
                        </div>
                    );
                })}
            </div>

            <div className="card p-8 min-h-[400px]">
                {/* Step 1: Basic Info */}
                {currentStep === 1 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">1. Basic Information</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Brand/Company Name <span className="text-red-500">*</span></label>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.brand_name} 
                                onChange={(e) => handleChange('brand_name', e.target.value)}
                                placeholder="e.g. Acme Corp" 
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Industry / Niche <span className="text-red-500">*</span></label>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.industry} 
                                onChange={(e) => handleChange('industry', e.target.value)}
                                placeholder="e.g. B2B SaaS, Fitness Apparel" 
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Subdomain (Optional)</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.subdomain} 
                                onChange={(e) => handleChange('subdomain', e.target.value)}
                                placeholder="Specific product or service line" 
                            />
                        </div>
                    </div>
                )}

                {/* Step 2: Target Audience */}
                {currentStep === 2 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">2. Target Audience</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Describe Your Ideal Audience <span className="text-red-500">*</span></label>
                            <p className="text-xs text-gray-500 mb-2">Include demographics, psychographics, and key pain points.</p>
                            <textarea 
                                className="input min-h-[150px]" 
                                value={config.target_audience} 
                                onChange={(e) => handleChange('target_audience', e.target.value)}
                                placeholder="e.g. Marketing managers at mid-sized tech companies struggling to prove ROI on social spend..." 
                            />
                        </div>
                    </div>
                )}

                {/* Step 3: Platforms & Time */}
                {currentStep === 3 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">3. Platforms & Schedule</h2>
                        
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Target Platforms <span className="text-red-500">*</span></label>
                            <div className="flex flex-wrap gap-3">
                                {['Instagram', 'LinkedIn', 'Twitter/X', 'Facebook', 'TikTok', 'YouTube Shorts'].map(platform => (
                                    <button
                                        key={platform}
                                        onClick={() => handlePlatformToggle(platform)}
                                        className={clsx(
                                            "px-4 py-2 rounded-lg border text-sm font-medium transition-all",
                                            config.platforms.includes(platform) 
                                                ? "border-indigo-600 bg-indigo-50 text-indigo-700" 
                                                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                                        )}
                                    >
                                        {platform}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Duration <span className="text-red-500">*</span></label>
                                <select className="select" title="Calendar duration" value={config.durationWords} onChange={(e) => handleChange('durationWords', e.target.value)}>
                                    <option value="1 week">1 week</option>
                                    <option value="2 weeks">2 weeks</option>
                                    <option value="1 month">1 month</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Posting Frequency <span className="text-red-500">*</span></label>
                                <select className="select" title="Posting frequency" value={config.frequency} onChange={(e) => handleChange('frequency', e.target.value)}>
                                    <option value="1x a week">1x a week</option>
                                    <option value="3x a week">3x a week</option>
                                    <option value="5x a week">5x a week</option>
                                    <option value="Daily">Daily</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date <span className="text-red-500">*</span></label>
                                <input 
                                    type="date" 
                                    className="input" 
                                    title="Calendar start date"
                                    placeholder="YYYY-MM-DD"
                                    value={config.startDate} 
                                    onChange={(e) => handleChange('startDate', e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
                                <input 
                                    type="text" 
                                    className="input bg-gray-50" 
                                    title="Detected timezone"
                                    placeholder="Timezone"
                                    value={config.timezone} 
                                    readOnly
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Step 4: Content Strategy */}
                {currentStep === 4 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">4. Content Strategy</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Content Pillars <span className="text-red-500">*</span></label>
                            <p className="text-xs text-gray-500 mb-2">Comma separated themes your brand talks about.</p>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.contentPillars.join(', ')} 
                                onChange={(e) => handleArrayInput('contentPillars', e.target.value)}
                                placeholder="e.g. Educational, Culture, Product Updates" 
                            />
                        </div>
                    </div>
                )}

                {/* Step 5: Brand Voice */}
                {currentStep === 5 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">5. Brand Voice</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Tone of Voice <span className="text-red-500">*</span></label>
                            <textarea 
                                className="input min-h-[100px]" 
                                value={config.brandVoice} 
                                onChange={(e) => handleChange('brandVoice', e.target.value)}
                                placeholder="e.g. Witty and conversational, or Professional and authoritative" 
                            />
                        </div>
                    </div>
                )}

                {/* Step 6: Goals */}
                {currentStep === 6 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">6. Primary Goals</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Engagement Goal <span className="text-red-500">*</span></label>
                            <textarea 
                                className="input min-h-[100px]" 
                                value={config.engagementGoal} 
                                onChange={(e) => handleChange('engagementGoal', e.target.value)}
                                placeholder="e.g. Drive webinar signups, Increase comments, Build thought leadership" 
                            />
                        </div>
                    </div>
                )}

                {/* Step 7: Hashtags & Competitors */}
                {currentStep === 7 && (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                        <h2 className="text-xl font-semibold mb-4">7. Hashtags & Competitors (Optional)</h2>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Hashtag Strategy</label>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.hashtagStrategy} 
                                onChange={(e) => handleChange('hashtagStrategy', e.target.value)}
                                placeholder="e.g. Focus on niche B2B tags, or Broad lifestyle tags" 
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Competitors to Analyze</label>
                            <p className="text-xs text-gray-500 mb-2">Comma separated list of competitors.</p>
                            <input 
                                type="text" 
                                className="input" 
                                value={config.competitors.join(', ')} 
                                onChange={(e) => handleArrayInput('competitors', e.target.value)}
                                placeholder="e.g. CompetitorA, CompetitorB" 
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <div className="flex justify-between mt-8 border-t border-gray-200 pt-6">
                <button 
                    className="btn px-6" 
                    onClick={handlePrev}
                    disabled={currentStep === 1 || isGenerating}
                >
                    <ChevronLeft className="w-4 h-4 mr-1" /> Back
                </button>
                
                {currentStep < STEPS.length ? (
                    <button 
                        className="btn-primary px-6" 
                        onClick={handleNext}
                        disabled={!isStepValid()}
                    >
                        Next <ChevronRight className="w-4 h-4 ml-1" />
                    </button>
                ) : (
                    <button 
                        className="btn-primary px-8 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 shadow-md shadow-indigo-200" 
                        onClick={handleSubmit}
                        disabled={!isStepValid() || isGenerating}
                    >
                        {isGenerating ? (
                            <>
                                <Sparkles className="w-4 h-4 mr-2 animate-spin" />
                                Generating AI Calendar...
                            </>
                        ) : (
                            <>
                                <Sparkles className="w-4 h-4 mr-2" />
                                Generate Calendar
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    );
}
