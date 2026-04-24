const http = require('http');
const https = require('https')
const fs = require('fs');
const path = require('path');
const mime = require('mime-types');
const client = require("./redis/client.js")

const PORT = 3000;
const NASA_API_KEY = "ngFKSv2RackTR8RuBSi4WQtYeYYSCbQ835JTyHek";
client.connect().then(()=> {console.log("redis online")})

function serveFile(res, filePath) {
    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }
        const type = mime.lookup(filePath)
        res.writeHead(200, { 'Content-Type': type });
        res.end(data);
    });
}

function fetchNasaApod(date) {
    return new Promise((resolve, reject) => {
        const url = `https://api.nasa.gov/planetary/apod?api_key=${NASA_API_KEY}&date=${date}`;

        https.get(url, (res) => {

            let body = '';

            res.on('data', (chunk) => { body += chunk; });

            res.on('end', () => {
                try {
                    const data = JSON.parse(body);

                    if (res.statusCode !== 200) {
                        reject(new Error(data.msg || `NASA API error: ${res.statusCode}`));
                    } else {
                        resolve(data);
                    }
                } catch (e) {
                    reject(new Error('Ошибка парсинга ответа NASA API'));
                }
            });
        }).on('error', (err) => {
            reject(err);
        });
    });
}

function parseQuery(url) {
    const queryStart = url.indexOf('?');
    if (queryStart === -1) return {};
    const queryString = url.slice(queryStart + 1);
    return Object.fromEntries(new URLSearchParams(queryString));
}

const server = http.createServer(async (req, res) => {
    const urlPath = req.url.split('?')[0];

    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);

    if (req.method === 'GET' && urlPath === '/api/apod') {
        const { date } = parseQuery(req.url);

        if (!date) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Параметр date обязателен (формат: YYYY-MM-DD)' }));
            return;
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Неверный формат даты. Используйте YYYY-MM-DD' }));
            return;
        }

        try {
            const cache = await client.get(`apod:${date}`)
            if(cache){
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(cache);
            return
            }
            
        const data = JSON.stringify(await fetchNasaApod(date))
        await client.set(`apod:${date}`, data, {expiration: 60 * 60 * 24})
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(data);
        return


        } catch (err) {
            console.error('NASA API error:', err.message);
            res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (req.method === 'GET' && urlPath === '/') {
        serveFile(res, path.join(__dirname, 'front/html', 'index.html'));
        return;
    }

    if (req.method === 'GET' && urlPath.startsWith('/front/')) {
        const filePath = path.join(__dirname, urlPath);
        serveFile(res, filePath);
        return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
});

server.listen(PORT, () => {
    console.log(`Сервер запущен: http://127.0.0.1:${PORT}`);
});