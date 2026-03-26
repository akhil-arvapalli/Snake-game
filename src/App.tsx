/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, 
  Volume2, Trophy, Music, Gamepad2, ChevronUp, ChevronDown, 
  ChevronLeft, ChevronRight, RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Constants ---
const GRID_SIZE = 24;
const CELL_SIZE = 20;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;
const INITIAL_SPEED = 150;
const MIN_SPEED = 60;

const TRACKS = [
  {
    id: 0,
    name: "Gotham Shadows",
    artist: "Wayne Tech Audio",
    duration: 180,
    bpm: 120,
    mood: ["Dark", "Cinematic", "Deep"],
    color: "#3a7bd5",
    albumGradient: "linear-gradient(135deg, #03030a, #3a7bd533, #1e0f3a44)"
  },
  {
    id: 1,
    name: "Arkham Night",
    artist: "J. Crane",
    duration: 210,
    bpm: 140,
    mood: ["Tense", "Industrial", "Bass"],
    color: "#6b0000",
    albumGradient: "linear-gradient(135deg, #03030a, #6b000033, #1e0f3a44)"
  },
  {
    id: 2,
    name: "Wayne Manor",
    artist: "Alfred's Selection",
    duration: 240,
    bpm: 100,
    mood: ["Elegant", "Ambient", "Gold"],
    color: "#c9a227",
    albumGradient: "linear-gradient(135deg, #03030a, #c9a22733, #1e0f3a44)"
  }
];

const TRACK_PATTERNS = [
  {
    bass: [55, 0, 55, 0, 65, 0, 62, 0],
    melody: [220, 0, 247, 261, 0, 293, 0, 329],
    percussion: [1, 0, 0.5, 0, 1, 0, 0.5, 0]
  },
  {
    bass: [40, 40, 40, 40, 50, 50, 45, 45],
    melody: [110, 110, 165, 165, 110, 110, 147, 147],
    percussion: [1, 1, 1, 1, 1, 1, 1, 1]
  },
  {
    bass: [36, 0, 0, 36, 43, 0, 0, 43],
    melody: [392, 440, 493, 523, 587, 659, 698, 784],
    percussion: [0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0]
  }
];

// --- Audio Engine Hook ---
const useAudioEngine = () => {
  const audioCtx = useRef<AudioContext | null>(null);
  const masterGain = useRef<GainNode | null>(null);
  const [isReady, setIsReady] = useState(false);

  const init = useCallback(() => {
    if (audioCtx.current) return;
    const Context = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx.current = new Context();
    masterGain.current = audioCtx.current.createGain();
    masterGain.current.connect(audioCtx.current.destination);
    setIsReady(true);
  }, []);

  const playNote = useCallback((freq: number, type: OscillatorType = 'sine', duration = 0.5, volume = 0.1, time?: number) => {
    if (!audioCtx.current || !masterGain.current) return;
    const startTime = time || audioCtx.current.currentTime;
    const osc = audioCtx.current.createOscillator();
    const gain = audioCtx.current.createGain();
    
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    
    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    
    osc.connect(gain);
    gain.connect(masterGain.current);
    
    osc.start(startTime);
    osc.stop(startTime + duration);
  }, []);

  const setVolume = useCallback((val: number) => {
    if (masterGain.current && audioCtx.current) {
      masterGain.current.gain.setTargetAtTime(val / 100, audioCtx.current.currentTime, 0.1);
    }
  }, []);

  return { init, isReady, playNote, setVolume, audioCtx };
};

const BatWatermark = () => (
  <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none z-0 overflow-hidden">
    <svg viewBox="0 0 100 100" className="w-[80%] h-[80%] fill-white">
      <path d="M50,35 C45,35 40,40 35,40 C30,40 25,35 20,35 C15,35 10,40 10,50 C10,65 30,80 50,90 C70,80 90,65 90,50 C90,40 85,35 80,35 C75,35 70,40 65,40 C60,40 55,35 50,35 Z" />
    </svg>
  </div>
);

// --- Helper Components ---

const NeuButton = ({ children, onClick, active = false, className = "", neonColor = "#00f5ff" }) => (
  <button 
    onClick={onClick}
    className={`
      relative flex items-center justify-center rounded-2xl p-4 transition-all duration-150
      ${active ? 'neu-inset' : 'neu-raised'}
      active:neu-inset active:scale-95
      ${className}
    `}
    style={{ '--theme-color': neonColor } as React.CSSProperties}
  >
    <div className={`transition-all duration-300 ${active ? 'text-white' : 'text-gray-400'}`}
         style={{ filter: active ? `drop-shadow(0 0 8px ${neonColor})` : 'none' }}>
      {children}
    </div>
  </button>
);

const NeuSlider = ({ value, min, max, onChange, neonColor = "#00f5ff" }) => {
  const percentage = ((value - min) / (max - min)) * 100;
  return (
    <div className="relative w-full h-4 flex items-center px-1">
      <div className="w-full h-2 rounded-full neu-inset overflow-hidden">
        <div 
          className="h-full transition-all duration-300"
          style={{ width: `${percentage}%`, backgroundColor: neonColor, boxShadow: `0 0 10px ${neonColor}` }}
        />
      </div>
      <input 
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(parseInt(e.target.value))}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
      />
      <div 
        className="absolute w-4 h-4 rounded-full border-2 border-white shadow-lg pointer-events-none transition-all duration-100"
        style={{ 
          left: `calc(${percentage}% - 8px)`, 
          backgroundColor: neonColor,
          boxShadow: `0 0 12px ${neonColor}`
        }}
      />
    </div>
  );
};

const NeuKnob = ({ value, onChange, neonColor = "#00f5ff" }) => {
  const [isDragging, setIsDragging] = useState(false);
  const knobRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !knobRef.current) return;
    const rect = knobRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const angle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
    let normalizedAngle = (angle + 90 + 360) % 360;
    // Map 0-360 to 0-100 (with some dead zone at the bottom)
    if (normalizedAngle > 300) normalizedAngle = 300;
    if (normalizedAngle < 60 && normalizedAngle > 0) normalizedAngle = 60;
    
    const val = Math.round(((normalizedAngle - 60) / 240) * 100);
    if (val >= 0 && val <= 100) onChange(val);
  }, [isDragging, onChange]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', () => setIsDragging(false));
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [isDragging, handleMouseMove]);

  const rotation = (value / 100) * 240 + 60;

  return (
    <div 
      ref={knobRef}
      onMouseDown={() => setIsDragging(true)}
      className="relative w-24 h-24 rounded-full neu-raised flex items-center justify-center cursor-pointer group"
      style={{ '--theme-color': neonColor } as React.CSSProperties}
    >
      <div 
        className="w-16 h-16 rounded-full neu-raised flex items-center justify-center transition-transform duration-100"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <div className="absolute top-2 w-1.5 h-1.5 rounded-full" style={{ backgroundColor: neonColor, boxShadow: `0 0 8px ${neonColor}` }} />
      </div>
      <div className="absolute bottom-[-20px] text-[10px] font-display text-gray-500 uppercase tracking-widest">Volume</div>
    </div>
  );
};

const AudioVisualizer = ({ isPlaying, neonColor }) => {
  const bars = Array.from({ length: 12 });
  const [heights, setHeights] = useState(bars.map(() => 20));

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setHeights(bars.map(() => Math.floor(Math.random() * 40) + 10));
    }, 150);
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <div className="flex items-end justify-between w-full h-16 px-4">
      {heights.map((h, i) => (
        <motion.div 
          key={i}
          animate={{ height: isPlaying ? h : 4 }}
          className="w-1.5 rounded-full"
          style={{ backgroundColor: neonColor, boxShadow: `0 0 8px ${neonColor}` }}
        />
      ))}
    </div>
  );
};

// --- Main App ---

export default function App() {
  const audioEngine = useAudioEngine();
  const [audioActivated, setAudioActivated] = useState(false);

  // Music State
  const [musicState, setMusicState] = useState({
    currentTrackIndex: 0,
    isPlaying: false,
    progress: 0,
    volume: 70,
    shuffle: false,
    repeat: false
  });

  // Game State
  const [gameState, setGameState] = useState({
    snake: [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }],
    direction: { x: 0, y: -1 },
    food: { x: 5, y: 5 },
    bonusFood: null as { x: number, y: number, expires: number } | null,
    score: 0,
    highScore: parseInt(localStorage.getItem('snakebeats_highscore') || '0'),
    status: 'idle' as 'idle' | 'playing' | 'paused' | 'gameover',
    speed: INITIAL_SPEED
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const directionQueue = useRef<{ x: number, y: number }[]>([]);
  const gameLoopRef = useRef<number | null>(null);
  const musicIntervalRef = useRef<number | null>(null);

  const currentTrack = TRACKS[musicState.currentTrackIndex];
  const themeColor = currentTrack.color;

  // --- Music Logic ---

  useEffect(() => {
    if (musicState.isPlaying) {
      musicIntervalRef.current = window.setInterval(() => {
        setMusicState(prev => {
          if (prev.progress >= currentTrack.duration) {
            if (prev.repeat) return { ...prev, progress: 0 };
            const nextIndex = prev.shuffle 
              ? Math.floor(Math.random() * TRACKS.length) 
              : (prev.currentTrackIndex + 1) % TRACKS.length;
            return { ...prev, currentTrackIndex: nextIndex, progress: 0 };
          }
          return { ...prev, progress: prev.progress + 1 };
        });
      }, 1000);
    } else {
      if (musicIntervalRef.current) clearInterval(musicIntervalRef.current);
    }
    return () => {
      if (musicIntervalRef.current) clearInterval(musicIntervalRef.current);
    };
  }, [musicState.isPlaying, musicState.currentTrackIndex, currentTrack.duration]);

  const togglePlay = () => {
    if (!audioActivated) {
      audioEngine.init();
      setAudioActivated(true);
    }
    setMusicState(prev => ({ ...prev, isPlaying: !prev.isPlaying }));
  };
  const nextTrack = () => setMusicState(prev => ({ 
    ...prev, 
    currentTrackIndex: (prev.currentTrackIndex + 1) % TRACKS.length,
    progress: 0 
  }));
  const prevTrack = () => setMusicState(prev => ({ 
    ...prev, 
    currentTrackIndex: (prev.currentTrackIndex - 1 + TRACKS.length) % TRACKS.length,
    progress: 0 
  }));

  // Audio Synthesis Loop
  useEffect(() => {
    if (!musicState.isPlaying || !audioActivated) return;

    const bpm = currentTrack.bpm;
    const stepDuration = 60 / bpm / 2; // 8th notes
    let nextStepTime = audioEngine.audioCtx.current?.currentTime || 0;
    let step = 0;

    const schedule = () => {
      if (!musicState.isPlaying) return;
      
      while (nextStepTime < (audioEngine.audioCtx.current?.currentTime || 0) + 0.1) {
        const pattern = TRACK_PATTERNS[musicState.currentTrackIndex];
        const bassFreq = pattern.bass[step % pattern.bass.length];
        const melodyFreq = pattern.melody[step % pattern.melody.length];
        const perc = pattern.percussion[step % pattern.percussion.length];

        if (bassFreq > 0) audioEngine.playNote(bassFreq, 'triangle', stepDuration * 2, 0.15, nextStepTime);
        if (melodyFreq > 0) audioEngine.playNote(melodyFreq, 'sine', stepDuration, 0.08, nextStepTime);
        if (perc > 0) {
          audioEngine.playNote(100, 'square', 0.05, 0.05 * perc, nextStepTime);
        }

        nextStepTime += stepDuration;
        step++;
      }
      requestAnimationFrame(schedule);
    };

    const animId = requestAnimationFrame(schedule);
    return () => cancelAnimationFrame(animId);
  }, [musicState.isPlaying, musicState.currentTrackIndex, audioActivated, audioEngine]);

  useEffect(() => {
    audioEngine.setVolume(musicState.volume);
  }, [musicState.volume, audioEngine]);

  // --- Game Logic ---

  const spawnFood = useCallback((snake: {x: number, y: number}[]) => {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      if (!snake.some(s => s.x === newFood.x && s.y === newFood.y)) break;
    }
    return newFood;
  }, []);

  const startGame = () => {
    setGameState(prev => ({
      ...prev,
      snake: [{ x: 12, y: 12 }, { x: 12, y: 13 }, { x: 12, y: 14 }],
      direction: { x: 0, y: -1 },
      food: spawnFood([{ x: 12, y: 12 }, { x: 12, y: 13 }, { x: 12, y: 14 }]),
      score: 0,
      status: 'playing',
      speed: INITIAL_SPEED
    }));
    directionQueue.current = [];
  };

  const moveSnake = useCallback(() => {
    setGameState(prev => {
      if (prev.status !== 'playing') return prev;

      const nextDir = directionQueue.current.shift() || prev.direction;
      const newHead = {
        x: (prev.snake[0].x + nextDir.x + GRID_SIZE) % GRID_SIZE,
        y: (prev.snake[0].y + nextDir.y + GRID_SIZE) % GRID_SIZE
      };

      // Collision with self
      if (prev.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
        if (prev.score > prev.highScore) {
          localStorage.setItem('snakebeats_highscore', prev.score.toString());
        }
        return { ...prev, status: 'gameover', highScore: Math.max(prev.score, prev.highScore) };
      }

      const newSnake = [newHead, ...prev.snake];
      let newScore = prev.score;
      let newFood = prev.food;
      let newBonusFood = prev.bonusFood;
      let newSpeed = prev.speed;

      // Eat food
      if (newHead.x === prev.food.x && newHead.y === prev.food.y) {
        newScore += 1;
        newFood = spawnFood(newSnake);
        if (newScore % 5 === 0) {
          newSpeed = Math.max(MIN_SPEED, prev.speed - 5);
        }
        // Randomly spawn bonus food
        if (Math.random() > 0.8 && !newBonusFood) {
          newBonusFood = { ...spawnFood(newSnake), expires: Date.now() + 5000 };
        }
      } else if (prev.bonusFood && newHead.x === prev.bonusFood.x && newHead.y === prev.bonusFood.y) {
        newScore += 5;
        newBonusFood = null;
      } else {
        newSnake.pop();
      }

      // Check bonus food expiry
      if (newBonusFood && Date.now() > newBonusFood.expires) {
        newBonusFood = null;
      }

      return { 
        ...prev, 
        snake: newSnake, 
        direction: nextDir, 
        food: newFood, 
        bonusFood: newBonusFood,
        score: newScore,
        speed: newSpeed
      };
    });
  }, [spawnFood]);

  useEffect(() => {
    if (gameState.status === 'playing') {
      const interval = setInterval(moveSnake, gameState.speed);
      return () => clearInterval(interval);
    }
  }, [gameState.status, gameState.speed, moveSnake]);

  // --- Rendering Canvas ---

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Draw Grid Dots
      ctx.fillStyle = '#0d0d1c';
      for (let x = 0; x < GRID_SIZE; x++) {
        for (let y = 0; y < GRID_SIZE; y++) {
          ctx.beginPath();
          ctx.arc(x * CELL_SIZE + CELL_SIZE / 2, y * CELL_SIZE + CELL_SIZE / 2, 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Food
      const time = Date.now() / 400;
      const pulse = Math.sin(time) * 1.5;
      
      // Normal Food (Crimson)
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#cc0000';
      ctx.fillStyle = '#cc0000';
      ctx.beginPath();
      ctx.arc(
        gameState.food.x * CELL_SIZE + CELL_SIZE / 2, 
        gameState.food.y * CELL_SIZE + CELL_SIZE / 2, 
        6 + pulse, 0, Math.PI * 2
      );
      ctx.fill();

      // Bonus Food (Wayne Gold)
      if (gameState.bonusFood) {
        ctx.shadowColor = '#c9a227';
        ctx.fillStyle = '#c9a227';
        ctx.beginPath();
        ctx.arc(
          gameState.bonusFood.x * CELL_SIZE + CELL_SIZE / 2, 
          gameState.bonusFood.y * CELL_SIZE + CELL_SIZE / 2, 
          8 + Math.cos(time) * 2, 0, Math.PI * 2
        );
        ctx.fill();
      }

      // Draw Snake
      gameState.snake.forEach((segment, i) => {
        const isHead = i === 0;
        
        ctx.shadowBlur = isHead ? 25 : 12;
        ctx.shadowColor = isHead ? '#3a7bd5' : '#1e0f3a';
        
        if (isHead) {
          ctx.fillStyle = '#3a7bd5';
          const x = segment.x * CELL_SIZE + 2;
          const y = segment.y * CELL_SIZE + 2;
          const size = CELL_SIZE - 4;
          
          ctx.beginPath();
          ctx.roundRect(x, y, size, size, 6);
          ctx.fill();

          // Eyes
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          const eyeSize = 3;
          const { direction } = gameState;
          
          if (direction.x === 1) { // Right
            ctx.fillRect(x + size - 6, y + 4, eyeSize, eyeSize);
            ctx.fillRect(x + size - 6, y + size - 7, eyeSize, eyeSize);
          } else if (direction.x === -1) { // Left
            ctx.fillRect(x + 3, y + 4, eyeSize, eyeSize);
            ctx.fillRect(x + 3, y + size - 7, eyeSize, eyeSize);
          } else if (direction.y === -1) { // Up
            ctx.fillRect(x + 4, y + 3, eyeSize, eyeSize);
            ctx.fillRect(x + size - 7, y + 3, eyeSize, eyeSize);
          } else { // Down
            ctx.fillRect(x + 4, y + size - 6, eyeSize, eyeSize);
            ctx.fillRect(x + size - 7, y + size - 6, eyeSize, eyeSize);
          }
        } else {
          // Body segments with gradient
          const opacity = Math.max(0.2, 1 - i / gameState.snake.length);
          const gradient = ctx.createLinearGradient(
            segment.x * CELL_SIZE, segment.y * CELL_SIZE,
            (segment.x + 1) * CELL_SIZE, (segment.y + 1) * CELL_SIZE
          );
          gradient.addColorStop(0, '#3a7bd5');
          gradient.addColorStop(0.5, '#1e0f3a');
          gradient.addColorStop(1, '#03030a');
          
          ctx.fillStyle = gradient;
          ctx.globalAlpha = opacity;
          ctx.beginPath();
          ctx.roundRect(segment.x * CELL_SIZE + 4, segment.y * CELL_SIZE + 4, CELL_SIZE - 8, CELL_SIZE - 8, 4);
          ctx.fill();
          ctx.globalAlpha = 1.0;
        }
      });

      // Reset shadow for next frame
      ctx.shadowBlur = 0;
    };

    render();
  }, [gameState.snake, gameState.food, gameState.bonusFood, gameState.direction]);

  // --- Input Handling ---

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const { status, direction } = gameState;

      if (key === 'enter') {
        if (status === 'idle' || status === 'gameover') startGame();
        return;
      }
      
      if (key === ' ') {
        e.preventDefault();
        if (status === 'playing') setGameState(prev => ({ ...prev, status: 'paused' }));
        else if (status === 'paused') setGameState(prev => ({ ...prev, status: 'playing' }));
        return;
      }

      if (status !== 'playing') return;

      // Prevent scrolling with arrow keys
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        e.preventDefault();
      }

      const lastDir = directionQueue.current.length > 0 
        ? directionQueue.current[directionQueue.current.length - 1] 
        : direction;

      let newDir = null;
      if ((key === 'arrowup' || key === 'w') && lastDir.y === 0) newDir = { x: 0, y: -1 };
      if ((key === 'arrowdown' || key === 's') && lastDir.y === 0) newDir = { x: 0, y: 1 };
      if ((key === 'arrowleft' || key === 'a') && lastDir.x === 0) newDir = { x: -1, y: 0 };
      if ((key === 'arrowright' || key === 'd') && lastDir.x === 0) newDir = { x: 1, y: 0 };

      if (newDir && directionQueue.current.length < 2) {
        directionQueue.current.push(newDir);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [gameState.status, gameState.direction, startGame]);

  const setDirection = (dir: {x: number, y: number}) => {
    if (gameState.status !== 'playing') return;
    
    const { direction } = gameState;
    const lastDir = directionQueue.current.length > 0 
      ? directionQueue.current[directionQueue.current.length - 1] 
      : direction;
    
    if (directionQueue.current.length >= 2) return;

    if (dir.x !== 0 && lastDir.x === 0) directionQueue.current.push(dir);
    if (dir.y !== 0 && lastDir.y === 0) directionQueue.current.push(dir);
  };

  // --- Formatting ---
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div 
      className="flex h-screen w-full items-center justify-center p-8 gap-8 select-none outline-none"
      tabIndex={0}
      style={{ '--theme-color': themeColor } as React.CSSProperties}
    >
      {/* LEFT PANEL */}
      <div className="flex flex-col w-[280px] h-full gap-6">
        <div className="flex flex-col items-center gap-2 p-6 rounded-3xl neu-raised">
          <h1 className="text-3xl font-display font-black tracking-tighter logo-gradient italic">
            Snake<span className="text-white">Beats</span>
          </h1>
          <div className="text-[10px] uppercase tracking-[0.3em] text-gray-500 font-display">Gotham Audio Engine</div>
        </div>

        <div className="flex flex-col flex-1 gap-4 p-4 rounded-3xl neu-raised overflow-hidden">
          <div className="px-2 text-xs font-display text-gray-500 uppercase tracking-widest mb-2">Track List</div>
          <div className="flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar">
            {TRACKS.map((track, idx) => (
              <div 
                key={track.id}
                onClick={() => setMusicState(prev => ({ ...prev, currentTrackIndex: idx, progress: 0, isPlaying: true }))}
                className={`
                  flex items-center gap-4 p-3 rounded-2xl cursor-pointer transition-all duration-300
                  ${musicState.currentTrackIndex === idx ? 'neu-inset border-l-4 border-[var(--theme-color)]' : 'hover:neu-raised neon-border-glow'}
                `}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center neu-raised" style={{ background: track.albumGradient }}>
                  <Music size={16} className={musicState.currentTrackIndex === idx ? 'text-white' : 'text-gray-600'} />
                </div>
                <div className="flex flex-col overflow-hidden">
                  <div className={`text-sm font-semibold truncate ${musicState.currentTrackIndex === idx ? 'text-white' : 'text-gray-400'}`}>{track.name}</div>
                  <div className="text-[10px] text-gray-500 truncate">{track.artist}</div>
                </div>
                <div className="ml-auto text-[10px] font-display text-gray-600">{track.bpm} BPM</div>
              </div>
            ))}
          </div>
          
          <div className="mt-auto pt-4 border-t border-gray-800/50">
            <AudioVisualizer isPlaying={musicState.isPlaying} neonColor={themeColor} />
            <div className="mt-2 text-[8px] text-center text-gray-600 font-mono uppercase tracking-tighter">
              Real-time Web Audio Synthesis Active
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between p-6 rounded-3xl neu-raised">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl neu-inset text-[#ffb300]">
              <Trophy size={20} style={{ filter: 'drop-shadow(0 0 5px #ffb300)' }} />
            </div>
            <div className="flex flex-col">
              <div className="text-[10px] uppercase tracking-widest text-gray-500 font-display">High Score</div>
              <div className="text-xl font-display font-bold text-white">{gameState.highScore}</div>
            </div>
          </div>
        </div>
      </div>

      {/* CENTER PANEL */}
      <div className="flex flex-col flex-1 max-w-[560px] h-full gap-6 items-center justify-center">
        <div className="relative group">
          {/* Score Badge */}
          <motion.div 
            key={gameState.score}
            initial={{ scale: 1.4 }}
            animate={{ scale: 1 }}
            className="absolute -top-12 left-1/2 -translate-x-1/2 flex items-center gap-3 px-6 py-2 rounded-full neu-raised z-20"
          >
            <div className="text-[10px] uppercase tracking-widest text-gray-500 font-display">Score</div>
            <div className="text-2xl font-display font-black text-[#3a7bd5]" style={{ textShadow: '0 0 10px #3a7bd5' }}>
              {gameState.score}
            </div>
          </motion.div>

          {/* Game Canvas Container */}
          <div className="relative p-4 rounded-[40px] neu-raised neon-border-glow transition-all duration-500">
            <BatWatermark />
            <canvas 
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              className="relative rounded-[32px] bg-[#03030a] z-10"
            />

            {/* Overlays */}
            <AnimatePresence>
              {gameState.status !== 'playing' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-4 rounded-[32px] glass-panel flex flex-col items-center justify-center z-30"
                >
                  {gameState.status === 'idle' && (
                    <div className="flex flex-col items-center gap-6">
                      <div className="w-20 h-20 rounded-full neu-raised flex items-center justify-center text-[var(--theme-color)] animate-bounce">
                        <Gamepad2 size={40} style={{ filter: `drop-shadow(0 0 10px var(--theme-color))` }} />
                      </div>
                      <h2 className="text-4xl font-display font-black text-white tracking-tighter">READY?</h2>
                      <NeuButton onClick={startGame} className="px-12 py-4" neonColor={themeColor}>
                        <span className="font-display font-bold tracking-widest">START GAME</span>
                      </NeuButton>
                    </div>
                  )}

                  {gameState.status === 'paused' && (
                    <div className="flex flex-col items-center gap-6">
                      <h2 className="text-4xl font-display font-black text-white tracking-tighter">PAUSED</h2>
                      <NeuButton onClick={() => setGameState(prev => ({ ...prev, status: 'playing' }))} className="px-12 py-4" neonColor={themeColor}>
                        <span className="font-display font-bold tracking-widest">RESUME</span>
                      </NeuButton>
                    </div>
                  )}

                  {gameState.status === 'gameover' && (
                    <div className="flex flex-col items-center gap-6">
                      <div className="text-6xl font-display font-black text-[#6b0000] tracking-tighter" style={{ textShadow: '0 0 20px #6b0000' }}>
                        GAME OVER
                      </div>
                      <div className="flex gap-8">
                        <div className="flex flex-col items-center">
                          <div className="text-[10px] uppercase tracking-widest text-gray-500 font-display">Final Score</div>
                          <div className="text-3xl font-display font-bold text-white">{gameState.score}</div>
                        </div>
                        <div className="flex flex-col items-center">
                          <div className="text-[10px] uppercase tracking-widest text-gray-500 font-display">Best</div>
                          <div className="text-3xl font-display font-bold text-white">{gameState.highScore}</div>
                        </div>
                      </div>
                      <NeuButton onClick={startGame} className="px-12 py-4" neonColor={themeColor}>
                        <div className="flex items-center gap-3">
                          <RotateCcw size={20} />
                          <span className="font-display font-bold tracking-widest">TRY AGAIN</span>
                        </div>
                      </NeuButton>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* D-PAD & Hints */}
        <div className="flex flex-col items-center gap-6 w-full">
          <div className="flex flex-col items-center gap-2">
            <div className="flex gap-4">
              <div className="px-3 py-1 rounded-lg neu-inset text-[10px] font-display text-gray-500">WASD / ARROWS</div>
              <div className="px-3 py-1 rounded-lg neu-inset text-[10px] font-display text-gray-500">SPACE: PAUSE</div>
              <div className="px-3 py-1 rounded-lg neu-inset text-[10px] font-display text-gray-500">ENTER: START</div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div />
            <NeuButton onClick={() => setDirection({ x: 0, y: -1 })} className="w-14 h-14" neonColor={themeColor}><ChevronUp /></NeuButton>
            <div />
            <NeuButton onClick={() => setDirection({ x: -1, y: 0 })} className="w-14 h-14" neonColor={themeColor}><ChevronLeft /></NeuButton>
            <div className="w-14 h-14 rounded-2xl neu-inset flex items-center justify-center opacity-20">
              <div className="w-2 h-2 rounded-full bg-white" />
            </div>
            <NeuButton onClick={() => setDirection({ x: 1, y: 0 })} className="w-14 h-14" neonColor={themeColor}><ChevronRight /></NeuButton>
            <div />
            <NeuButton onClick={() => setDirection({ x: 0, y: 1 })} className="w-14 h-14" neonColor={themeColor}><ChevronDown /></NeuButton>
            <div />
          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="flex flex-col w-[280px] h-full gap-6">
        <div className="flex flex-col p-6 rounded-3xl neu-raised gap-6 flex-1">
          {/* Album Art */}
          <div className="relative aspect-square w-full rounded-2xl neu-inset overflow-hidden flex items-center justify-center p-4">
            <motion.div 
              key={musicState.currentTrackIndex}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full h-full rounded-xl"
              style={{ 
                background: currentTrack.albumGradient,
                animation: `breathe 3s ease-in-out infinite`
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Music size={48} className="text-white/20" />
            </div>
          </div>

          {/* Track Info */}
          <div className="flex flex-col gap-1">
            <motion.div 
              key={currentTrack.name}
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="text-xl font-display font-bold text-white truncate"
            >
              {currentTrack.name}
            </motion.div>
            <div className="text-sm text-gray-500">{currentTrack.artist}</div>
          </div>

          {/* Mood Badges */}
          <div className="flex flex-wrap gap-2">
            {currentTrack.mood.map(m => (
              <div key={m} className="px-3 py-1 rounded-full border border-gray-800 text-[10px] font-display text-gray-500 uppercase tracking-widest hover:border-[var(--theme-color)] hover:text-[var(--theme-color)] transition-colors cursor-default">
                {m}
              </div>
            ))}
          </div>

          {/* Progress */}
          <div className="flex flex-col gap-2 mt-auto">
            <NeuSlider 
              value={musicState.progress} 
              min={0} 
              max={currentTrack.duration} 
              onChange={(val) => setMusicState(prev => ({ ...prev, progress: val }))}
              neonColor={themeColor}
            />
            <div className="flex justify-between text-[10px] font-display text-gray-600">
              <span>{formatTime(musicState.progress)}</span>
              <span>{formatTime(currentTrack.duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between gap-2">
            <NeuButton onClick={prevTrack} className="w-12 h-12" neonColor={themeColor}><SkipBack size={18} /></NeuButton>
            <NeuButton onClick={togglePlay} className="w-16 h-16" active={musicState.isPlaying} neonColor={themeColor}>
              {musicState.isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
            </NeuButton>
            <NeuButton onClick={nextTrack} className="w-12 h-12" neonColor={themeColor}><SkipForward size={18} /></NeuButton>
          </div>

          <div className="flex justify-center gap-4">
            <NeuButton 
              onClick={() => setMusicState(prev => ({ ...prev, shuffle: !prev.shuffle }))} 
              className="w-10 h-10 p-2" 
              active={musicState.shuffle}
              neonColor={themeColor}
            >
              <Shuffle size={14} />
            </NeuButton>
            <NeuButton 
              onClick={() => setMusicState(prev => ({ ...prev, repeat: !prev.repeat }))} 
              className="w-10 h-10 p-2" 
              active={musicState.repeat}
              neonColor={themeColor}
            >
              <Repeat size={14} />
            </NeuButton>
          </div>
        </div>

        {/* Volume Knob */}
        <div className="flex items-center justify-center p-8 rounded-3xl neu-raised">
          <NeuKnob 
            value={musicState.volume} 
            onChange={(val) => setMusicState(prev => ({ ...prev, volume: val }))} 
            neonColor={themeColor}
          />
        </div>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #1e1e26;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: var(--theme-color);
        }
      `}</style>
    </div>
  );
}
