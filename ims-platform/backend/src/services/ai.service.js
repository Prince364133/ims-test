'use strict';

/**
 * AI Service for dynamic provider management
 * Supports multi-tenancy by accepting tenant-specific settings
 */
class AIService {
    /**
     * Gets a configured AI client
     * @param {Object} settings - Tenant-specific settings (optional)
     */
    async getClient(settings) {
        // If no settings provided, it won't be able to fetch them globally in a multi-tenant way safely
        // unless we have a clear system-wide default. For this platform, we prefer passed settings.
        if (!settings) {
            const GlobalSettings = require('../models/Settings');
            settings = await GlobalSettings.findOne().lean();
        }

        if (!settings || !settings.aiProvider || settings.aiProvider === 'none') {
            return null;
        }

        const provider = settings.aiProvider;

        try {
            if (provider === 'gemini') {
                if (!settings.geminiKey) return null;
                const { GoogleGenerativeAI } = require('@google/generative-ai');
                const genAI = new GoogleGenerativeAI(settings.geminiKey);
                return {
                    provider: 'gemini',
                    client: genAI.getGenerativeModel({ model: "gemini-1.5-flash" }),
                    generate: async (prompt) => {
                        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
                        const result = await model.generateContent(prompt);
                        return result.response.text();
                    }
                };
            }

            if (provider === 'openai') {
                if (!settings.openaiKey) return null;
                const OpenAI = require('openai');
                const openai = new OpenAI({ apiKey: settings.openaiKey });
                return {
                    provider: 'openai',
                    client: openai,
                    generate: async (prompt) => {
                        const completion = await openai.chat.completions.create({
                            messages: [{ role: "user", content: prompt }],
                            model: "gpt-3.5-turbo",
                        });
                        return completion.choices[0].message.content;
                    }
                };
            }

            if (provider === 'groq') {
                if (!settings.groqKey) return null;
                const Groq = require('groq-sdk');
                const groq = new Groq({ apiKey: settings.groqKey });
                return {
                    provider: 'groq',
                    client: groq,
                    generate: async (prompt) => {
                        const completion = await groq.chat.completions.create({
                            messages: [{ role: "user", content: prompt }],
                            model: "llama3-8b-8192",
                        });
                        return completion.choices[0].message.content;
                    }
                };
            }
        } catch (err) {
            console.error(`[AI Service] Initialization failed for ${provider}:`, err.message);
            return null;
        }

        return null;
    }

    /**
     * Generates insights using the configured provider
     * @param {string} prompt 
     * @param {Object} settings - Tenant-specific settings
     */
    async getInsights(prompt, settings) {
        const client = await this.getClient(settings);
        if (!client) {
            return "AI Insights currently unavailable. Please configure your AI provider in Settings.";
        }

        try {
            return await client.generate(prompt);
        } catch (err) {
            console.error(`[AI Service] Insight generation failed (${client.provider}):`, err.message);
            return "Failed to generate AI insights. Please check your API key and connection settings.";
        }
    }
}

module.exports = new AIService();
