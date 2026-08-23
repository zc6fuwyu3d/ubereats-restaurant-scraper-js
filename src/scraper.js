// src/scraper.js
require('dotenv').config();
const axios = require('axios');
const cheerio = require('cheerio');

/**
 * Scraper class for Uber Eats Restaurant Scraper
 * Uses ScraperAPI to handle proxies, CAPTCHAs, and browser automation
 * @see {@link https://scraperapi.enricho.io}
 */
class Scraper {
    constructor(options = {}) {
        this.apiKey = process.env.SCRAPERAPI_KEY;
        this.baseUrl = 'https://api.scraperapi.com';
        this.timeout = options.timeout || 30000;
        this.retries = options.retries || 3;
        this.country = options.country || 'US';
        this.render = options.render || false;
        this.premium = options.premium || false;
        this.ultraPremium = options.ultraPremium || false;
        this.sessionNumber = options.sessionNumber || null;

        if (!this.apiKey) {
            throw new Error('SCRAPERAPI_KEY is required. Get one at https://scraperapi.enricho.io');
        }
    }

    async fetch(url, retryCount = 0) {
        try {
            const params = {
                api_key: this.apiKey,
                url: url,
                country_code: this.country
            };

            if (this.render) params.render = 'true';
            if (this.premium) params.premium = 'true';
            if (this.ultraPremium) params.ultra_premium = 'true';
            if (this.sessionNumber) params.session_number = this.sessionNumber;

            const response = await axios.get(this.baseUrl, {
                params: params,
                timeout: this.timeout
            });

            // ScraperAPI may return a JSON error object even with a 200 status
            if (typeof response.data === 'object' && response.data.error) {
                throw new Error(response.data.error);
            }

            return this.parseData(response.data, url);
        } catch (error) {
            if (retryCount < this.retries) {
                console.log(`Retrying request... (${retryCount + 1}/${this.retries})`);
                await this.delay(1000 * (retryCount + 1));
                return this.fetch(url, retryCount + 1);
            }
            throw new Error(`Failed to fetch ubereats data: ${error.message}`);
        }
    }

    parseData(html, url) {
        const $ = cheerio.load(html);
        const data = {
            platform: 'ubereats',
            entity: 'restaurant',
            action: 'scraper',
            title: $('title').text().trim(),
            description: $('meta[name="description"]').attr('content') || '',
            url: url,
            scrapedAt: new Date().toISOString()
        };
        const platformData = this.extractPlatformData($);
        return { ...data, ...platformData };
    }

    extractPlatformData($) {
        // Override in subclasses for platform-specific parsing
        return {};
    }

    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async scrapeMultiple(urls) {
        const results = [];
        for (const url of urls) {
            try {
                const data = await this.fetch(url);
                results.push(data);
            } catch (error) {
                console.error(`Failed to scrape ${url}: ${error.message}`);
                results.push({ url, error: error.message });
            }
        }
        return results;
    }
}

module.exports = Scraper;