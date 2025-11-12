const db = require('../config/db');
const clients = require('../config/clients');

exports.get = (req, res) => {
    res.send("Server is working!");
}

exports.connect = async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    clients.push({ res });

    req.on('close', () => {
        clients.splice(clients.indexOf(res), 1);
    });
}