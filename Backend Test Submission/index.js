import express from 'express'
import { Log as writeLog } from '../Logging%20MiddleWare/index.js';
import urlValidator from 'valid-url'
import { nanoid as generateId } from 'nanoid';
import corsMiddleware from "cors"

const server = express();


server.use(express.json());
server.use(corsMiddleware());
const shortUrlStore = {};
const SERVER_PORT = 3001;
server.post('/shorturls',async (request,response)=>{
    const { url: targetUrl, validity: requestedTtlMinutes, shortcode: requestedCode } = request.body;
    if (!urlValidator.isWebUri(targetUrl)) {
        writeLog('backend', 'warn', 'handler', `Invalid URL format received: ${targetUrl}`);
        return response.status(400).json({ error: 'Invalid URL format.' });
    }
    try {
        let shortCode = requestedCode;
        if (shortCode) {
            if (shortUrlStore[shortCode]) {
                writeLog('backend', 'info', 'handler', `Custom shortcode '${shortCode}' already exists.`);
                return response.status(409).json({ error: 'Shortcode is already in use.' });
            }
        } else {
            shortCode = generateId(7);
            while (shortUrlStore[shortCode]) {
                shortCode = generateId(7);
            }
        }        
        const ttlMinutes = requestedTtlMinutes || 30;
        const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
        shortUrlStore[shortCode] = {
            destinationUrl: targetUrl,
            expiresAt: expiresAt.toISOString(),
            createdAt: new Date().toISOString(),
            clickEvents: [],
        };
        
        const shortUrl = `http://localhost:${SERVER_PORT}/${shortCode}`;
        writeLog('backend', 'info', 'service', `Short URL created: ${shortUrl} -> ${targetUrl}`);
        response.status(201).json({
            shortLink: shortUrl,
            expiry: expiresAt.toISOString(),
        });
    } catch (error) {
        writeLog('backend', 'error', 'service', `Error creating short URL: ${error.message}`);
        response.status(500).json({ error: 'Internal server error.' });
    }
})
server.get('/:shortcode',(request,response)=>{
    const { shortcode: shortCode } = request.params;
    const record = shortUrlStore[shortCode];

    if (!record) {
        writeLog('backend', 'warn', 'handler', `Non-existent shortcode accessed: ${shortCode}`);
        return response.status(404).json({ error: 'Shortcode not found.' });
    }
    if (new Date(record.expiresAt) < new Date()) {
        writeLog('backend', 'info', 'handler', `Expired shortcode accessed: ${shortCode}`);
        return response.status(410).json({ error: 'This link has expired.' }); // 410 Gone
    }
    record.clickEvents.push({
        timestamp: new Date().toISOString(),
        source: request.headers.referer || 'Direct',
        clientAddress: request.headers['x-forwarded-for'] || request.socket.remoteAddress,
    });

    writeLog('backend', 'info', 'service', `Redirecting shortcode ${shortCode} to ${record.destinationUrl}`);
    response.redirect(302, record.destinationUrl);
})
server.get('/shorturls/:shortcode', (request, response) => {
    const { shortcode: shortCode } = request.params;
    const record = shortUrlStore[shortCode];

    if (!record) {
        return response.status(404).json({ error: 'Shortcode not found.' });
    }
    
    const payload = {
        totalClicks: record.clickEvents.length,
        creationDate: record.createdAt,
        expiryDate: record.expiresAt,
        originalUrl: record.destinationUrl,
        clickData: record.clickEvents,
    };

    writeLog('backend', 'info', 'service', `Statistics requested for shortcode: ${shortCode}`);
    response.status(200).json(payload);
});

server.get('/shorturls', (request, response) => {
  const allShortLinks = Object.entries(shortUrlStore).map(([shortCode, data]) => ({
    shortcode: shortCode,
    shortLink: `http://localhost:${SERVER_PORT}/${shortCode}`,
    originalUrl: data.destinationUrl,
    totalClicks: data.clickEvents.length,
    expiryDate: data.expiresAt,
  }));
  response.status(200).json(allShortLinks);
});
server.listen(SERVER_PORT,()=>{
    console.log(`Server is listening on PORT: ${SERVER_PORT}`);
})