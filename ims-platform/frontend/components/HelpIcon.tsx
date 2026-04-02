'use client';

import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';

interface HelpIconProps {
    slug: string;
    className?: string;
    helpText?: string;
}

export default function HelpIcon({ slug, className, helpText = "Need help with this module? View the documentation." }: HelpIconProps) {
    const [showTooltip, setShowTooltip] = useState(false);

    return (
        <div className="relative inline-flex items-center">
            <Link 
                href={`/dashboard/docs?slug=${slug}`}
                onMouseEnter={() => setShowTooltip(true)}
                onMouseLeave={() => setShowTooltip(false)}
                className={clsx(
                    "inline-flex items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-indigo-600 transition-all duration-300 group",
                    className
                )}
            >
                <HelpCircle className="w-5 h-5 group-hover:scale-110 transition-transform" />
            </Link>

            <AnimatePresence>
                {showTooltip && (
                    <motion.div
                        initial={{ opacity: 0, y: -10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -5, scale: 0.95 }}
                        className="absolute top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-1.5 bg-gray-900 text-white text-[10px] font-bold rounded-lg shadow-xl whitespace-nowrap z-50 pointer-events-none"
                    >
                        {helpText}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-gray-900" />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
