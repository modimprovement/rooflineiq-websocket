const WebSocket = require('ws');
const http = require('http');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

const devices = new Map();

wss.on('connection', (ws, req) => {
  console.log('New WebSocket connection');
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      console.log('Received:', message);
      
      if (message.type === 'hello') {
        devices.set(message.deviceId, ws);
        ws.send(JSON.stringify({
          type: 'welcome',
          deviceId: message.deviceId,
          timestamp: Date.now()
        }));
      }
      
      if (message.type === 'heartbeat') {
        ws.send(JSON.stringify({
          type: 'heartbeat_ack',
          timestamp: Date.now()
        }));
      }
      
    } catch (e) {
      console.error('Parse error:', e);
    }
  });
  
  ws.on('close', () => {
    console.log('WebSocket disconnected');
    for (const [deviceId, deviceWs] of devices) {
      if (deviceWs === ws) {
        devices.delete(deviceId);
        break;
      }
    }
  });
});

server.on('request', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  if (req.method === 'POST' && req.url.startsWith('/send/')) {
    const deviceId = req.url.slice('/send/'.length);
    const device = devices.get(deviceId);
    
    if (device && device.readyState === WebSocket.OPEN) {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        try {
          const cmd = JSON.parse(body);
          cmd.commandId = cmd.commandId || `cmd_${Date.now()}`;
          device.send(JSON.stringify(cmd));
          res.end(JSON.stringify({ ok: true, commandId: cmd.commandId }));
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
        }
      });
    } else {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Device offline' }));
    }
  } else {
    res.end('RooflineIQ WebSocket Server');
  }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
});