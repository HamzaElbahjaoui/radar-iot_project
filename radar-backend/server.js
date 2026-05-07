const mqtt = require('mqtt');
const mongoose = require('mongoose');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

// --- INITIALISATION DU SERVEUR WEB ---
const app = express();
app.use(cors()); // Permet à React de communiquer avec ce serveur
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173", // L'URL par défaut de ton projet Vite/React
        methods: ["GET", "POST"]
    }
});

console.log("🚀 Initialisation du serveur Radar...");

// --- 1. CONNEXION MONGODB ATLAS ---
const mongoUri = 'mongodb://hamza:hamza@ac-w7sxxna-shard-00-00.6snmxei.mongodb.net:27017,ac-w7sxxna-shard-00-01.6snmxei.mongodb.net:27017,ac-w7sxxna-shard-00-02.6snmxei.mongodb.net:27017/radar_iot?ssl=true&replicaSet=atlas-w73xe1-shard-0&authSource=admin&appName=Cluster0';

mongoose.connect(mongoUri)
    .then(() => console.log('🟢 Connecté à MongoDB Atlas avec succès !'))
    .catch(err => console.error('🔴 Erreur de connexion MongoDB :', err));

const RadarLogSchema = new mongoose.Schema({
    timestamp: { type: Date, default: Date.now },
    angle: Number,
    raw_distance: Number,
    filtered_distance: Number,
    is_anomaly: Boolean,
    anomaly_type: String
});
const RadarLog = mongoose.model('RadarLog', RadarLogSchema);

// --- 2. CONNEXION MQTT ---
const brokerUrl = 'mqtt://broker.hivemq.com:1883';
const topic = 'emsi/radar/data';
const client = mqtt.connect(brokerUrl);

const history = {};

client.on('connect', () => {
    console.log('🟢 Connecté au Broker MQTT HiveMQ !');
    client.subscribe(topic);
});

// --- 3. TRAITEMENT ET DIFFUSION TEMPS RÉEL ---
client.on('message', async (topic, message) => {
    try {
        const rawData = JSON.parse(message.toString());
        const angle = rawData.angle;
        const currentDistance = rawData.distance;

        // --- A. ALGORITHME DE LISSAGE ---
        if (!history[angle]) history[angle] = [];
        history[angle].push(currentDistance);
        if (history[angle].length > 3) history[angle].shift();

        const sum = history[angle].reduce((a, b) => a + b, 0);
        const filteredDistance = Math.round(sum / history[angle].length);

        // --- B. DÉTECTION D'ANOMALIES ---
        let isAnomaly = false;
        let anomalyType = "Aucune";

        if (filteredDistance < 15) {
            isAnomaly = true;
            anomalyType = "Intrusion Critique (<15cm)";
        } else if (history[angle].length === 3) {
            const prevDistance = history[angle][1];
            if (Math.abs(currentDistance - prevDistance) > 150) {
                isAnomaly = true;
                anomalyType = "Bruit / Erreur Capteur (Variation >150cm)";
            }
        }

        // --- C. ENVOI VERS REACT VIA SOCKET.IO ---
        // On envoie un objet propre que React pourra dessiner immédiatement
        io.emit('radarData', {
            angle: angle,
            distance: filteredDistance,
            rawDistance: currentDistance,
            isAnomaly: isAnomaly,
            anomalyType: anomalyType
        });

        // --- D. STOCKAGE DANS MONGODB ---
        const newLog = new RadarLog({
            angle: angle,
            raw_distance: currentDistance,
            filtered_distance: filteredDistance,
            is_anomaly: isAnomaly,
            anomaly_type: anomalyType
        });
        await newLog.save();

        // Log console pour débogage
        console.log(`📡 [${angle}°] Dist: ${filteredDistance}cm | Socket envoyé ✅`);

    } catch (error) {
        console.error('⚠️ Erreur traitement :', error.message);
    }
});

// --- Lancement du serveur sur le port 4000 ---
const PORT = 4000;
server.listen(PORT, () => {
    console.log(`✨ Serveur temps réel prêt sur http://localhost:${PORT}`);
});