import React, { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';

// Connexion au serveur Node.js sur le port 4000
const socket = io('http://localhost:4000');

function App() {
  const [data, setData] = useState({ angle: 0, distance: 0, isAnomaly: false, anomalyType: "Aucune" });
  const canvasRef = useRef(null);

  useEffect(() => {
    // Écoute des données envoyées par le serveur
    socket.on('radarData', (newData) => {
      setData(newData);
      drawRadar(newData);
    });

    return () => socket.off('radarData');
  }, []);

  const drawRadar = (radarData) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const centerX = canvas.width / 2;
    const centerY = canvas.height - 20;
    const radius = canvas.width / 2 - 40;

    // 1. Effet de traînée (fade effect)
    ctx.fillStyle = 'rgba(0, 8, 0, 0.15)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 2. Dessiner la grille du radar (cercles de distance)
    ctx.strokeStyle = '#004400';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, (radius / 4) * i, Math.PI, 2 * Math.PI);
      ctx.stroke();
    }

    // 3. Dessiner la ligne de balayage (le faisceau)
    const rad = (radarData.angle * Math.PI) / 180;
    // On inverse le cosinus car le radar va de 0 à 180 (droite à gauche)
    const x = centerX + Math.cos(Math.PI + rad) * radius;
    const y = centerY + Math.sin(Math.PI + rad) * radius;

    ctx.beginPath();
    ctx.strokeStyle = radarData.isAnomaly ? '#ff0000' : '#00ff00';
    ctx.lineWidth = 3;
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(x, y);
    ctx.stroke();

    // 4. Dessiner l'objet détecté (si la distance est inférieure au max)
    if (radarData.distance < 400) {
      const distInPixels = (radarData.distance / 400) * radius;
      const objX = centerX + Math.cos(Math.PI + rad) * distInPixels;
      const objY = centerY + Math.sin(Math.PI + rad) * distInPixels;

      ctx.fillStyle = radarData.isAnomaly ? '#ff0000' : '#ffff00';
      ctx.beginPath();
      ctx.arc(objX, objY, 6, 0, Math.PI * 2);
      ctx.fill();

      // Petit halo lumineux autour du point
      ctx.shadowBlur = 15;
      ctx.shadowColor = radarData.isAnomaly ? 'red' : 'yellow';
    } else {
      ctx.shadowBlur = 0;
    }
  };

  return (
    <div style={{
      backgroundColor: '#0a0a0a',
      minHeight: '100vh',
      color: '#00ff00',
      fontFamily: 'monospace',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px'
    }}>
      <h1 style={{ letterSpacing: '5px', textTransform: 'uppercase', marginBottom: '30px' }}>
        EMSI - Système Radar IoT
      </h1>

      <div style={{ position: 'relative', border: '2px solid #004400', borderRadius: '10px', padding: '10px', backgroundColor: '#001100' }}>
        <canvas ref={canvasRef} width={800} height={450} />
      </div>

      <div style={{
        marginTop: '30px',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '40px',
        backgroundColor: '#001a00',
        padding: '20px',
        borderRadius: '8px',
        border: '1px solid #00ff00'
      }}>
        <div style={{ fontSize: '20px' }}>
          <div>ANGLE ACTUEL: <span style={{ color: 'white' }}>{data.angle}°</span></div>
          <div>DISTANCE: <span style={{ color: 'white' }}>{data.distance} cm</span></div>
        </div>

        <div style={{ fontSize: '20px' }}>
          <div>STATUT: {data.isAnomaly ?
            <span style={{ color: '#ff0000', fontWeight: 'bold' }}>⚠️ ALERTE</span> :
            <span style={{ color: '#00ff00' }}>SÉCURISÉ</span>}
          </div>
          <div style={{ fontSize: '14px', color: data.isAnomaly ? '#ffaaaa' : '#008800' }}>
            LOG: {data.anomalyType}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;