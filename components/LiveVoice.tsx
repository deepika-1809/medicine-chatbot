
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';

const LiveVoice: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [transcription, setTranscription] = useState<string[]>([]);
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // Helper: Decode raw PCM audio from Gemini
  async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  }

  function decode(base64: string) {
    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  function encode(bytes: Uint8Array) {
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function createBlob(data: Float32Array): any {
    const int16 = new Int16Array(data.length);
    for (let i = 0; i < data.length; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encode(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
  }

  const startSession = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = outCtx;
      inputAudioContextRef.current = inCtx;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
          systemInstruction: 'You are an empathetic, real-time medical voice assistant. Listen to the user, offer support, and help explain medical terms in simple language. Remind them to see a doctor if they sound unwell.',
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setIsActive(true);
            const source = inCtx.createMediaStreamSource(stream);
            const processor = inCtx.createScriptProcessor(4096, 1, 1);
            processor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(processor);
            processor.connect(inCtx.destination);
          },
          onmessage: async (msg) => {
            // Handle Audio Playback
            const audioData = msg.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData) {
              const buffer = await decodeAudioData(decode(audioData), outCtx, 24000, 1);
              const source = outCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outCtx.destination);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outCtx.currentTime);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }

            // Handle Interruptions
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }

            // Transcription
            if (msg.serverContent?.inputTranscription) {
               setTranscription(prev => [...prev.slice(-9), `User: ${msg.serverContent!.inputTranscription!.text}`]);
            }
            if (msg.serverContent?.outputTranscription) {
               setTranscription(prev => [...prev.slice(-9), `AI: ${msg.serverContent!.outputTranscription!.text}`]);
            }
          },
          onclose: () => setIsActive(false),
          onerror: (e) => console.error("Live Session Error:", e),
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      alert("Failed to start voice session. Check microphone permissions.");
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    setIsActive(false);
  };

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-800">Voice Assistant</h1>
        <p className="text-slate-500">Real-time hands-free medical guidance</p>
      </header>

      <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col items-center text-center">
        <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-700 ${
          isActive ? 'bg-blue-600 scale-110 shadow-xl shadow-blue-200' : 'bg-slate-100'
        }`}>
          {isActive ? (
            <div className="flex gap-1 items-end h-8">
              <div className="w-1.5 bg-white rounded-full animate-[bounce_0.8s_infinite]"></div>
              <div className="w-1.5 bg-white rounded-full animate-[bounce_1s_infinite]"></div>
              <div className="w-1.5 bg-white rounded-full animate-[bounce_1.2s_infinite]"></div>
              <div className="w-1.5 bg-white rounded-full animate-[bounce_0.9s_infinite]"></div>
            </div>
          ) : (
            <span className="text-4xl">🎙️</span>
          )}
        </div>

        <h3 className="mt-8 text-xl font-bold text-slate-800">
          {isActive ? 'Listening...' : 'Ready to talk?'}
        </h3>
        <p className="mt-2 text-slate-500 max-w-sm">
          {isActive 
            ? 'Speak naturally about your symptoms or questions. I am listening.' 
            : 'Start a voice session for immediate hands-free medical support.'}
        </p>

        <button
          onClick={isActive ? stopSession : startSession}
          className={`mt-8 px-10 py-4 rounded-2xl font-bold text-lg transition-all shadow-lg active:scale-95 ${
            isActive ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isActive ? 'End Session' : 'Start Voice Chat'}
        </button>
      </div>

      {isActive && transcription.length > 0 && (
        <div className="bg-slate-900 rounded-2xl p-6 text-slate-300 font-mono text-sm max-h-48 overflow-y-auto">
          {transcription.map((line, i) => (
            <div key={i} className={`mb-1 ${line.startsWith('User') ? 'text-blue-400' : 'text-slate-300'}`}>
              {line}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LiveVoice;
