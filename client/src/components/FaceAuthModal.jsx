import React, { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import toast from 'react-hot-toast';

export default function FaceAuthModal({ mode, jwtToken, onSuccess, onClose }) {
  const videoRef = useRef(null);
  const [loadingMsg, setLoadingMsg] = useState('Loading Face API Models...');
  const [stream, setStream] = useState(null);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    const loadModels = async () => {
      try {
        await faceapi.nets.ssdMobilenetv1.loadFromUri('/models');
        await faceapi.nets.faceLandmark68Net.loadFromUri('/models');
        await faceapi.nets.faceRecognitionNet.loadFromUri('/models');
        
        setLoadingMsg('Starting camera...');
        startVideo();
      } catch (err) {
        toast.error('Error loading face models');
        console.error(err);
        setLoadingMsg('Failed to load models :(');
      }
    };
    loadModels();
    
    return () => stopVideoLocal();
  }, []);

  const stopVideoLocal = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    // Handle the case where state hasn't updated yet but we have access via video element trick
    if (videoRef.current && videoRef.current.srcObject) {
       videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }
  };

  const handleClose = () => {
    stopVideoLocal();
    onClose();
  };

  const startVideo = async () => {
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
      setStream(videoStream);
      if (videoRef.current) {
        videoRef.current.srcObject = videoStream;
      }
      setLoadingMsg('');
    } catch (err) {
      toast.error('Please allow camera access!');
      console.error(err);
      setLoadingMsg('Camera Access Denied');
    }
  };

  const captureAndProcess = async () => {
    if (!videoRef.current) return;
    setCapturing(true);
    setLoadingMsg(mode === 'register' ? 'Analyzing face to assign...' : 'Verifying identity...');
    try {
      const detection = await faceapi.detectSingleFace(videoRef.current)
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setCapturing(false);
        setLoadingMsg('');
        toast.error('No face detected. Please ensure you are clearly visible in the camera.');
        return;
      }

      const descriptor = Array.from(detection.descriptor);

      const endpoint = mode === 'register' ? 'register-face' : 'verify-face';
      const res = await fetch(`http://localhost:3001/api/${endpoint}`, {
        method: 'POST',
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${jwtToken}`
        },
        body: JSON.stringify({ descriptor })
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Face processing failed");
      }
      
      toast.success(mode === 'register' ? 'Face registered successfully!' : 'Face authenticated! Proceeding...');
      stopVideoLocal();
      onSuccess(data.user); // Returns the updated user or status
    } catch (err) {
      setCapturing(false);
      setLoadingMsg('');
      toast.error(err.message, { duration: 5000 });
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-[0_0_50px_rgba(79,70,229,0.15)] relative overflow-hidden">
        
        <button onClick={handleClose} disabled={capturing} className="absolute top-4 right-4 text-gray-400 hover:text-white disabled:opacity-50 transition-colors bg-gray-800/50 p-2 rounded-full">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <div className="text-center mb-6">
          <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 border ${mode === 'register' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20 shadow-[0_0_20px_rgba(99,102,241,0.2)]' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.2)]'}`}>
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </div>
          <h2 className="text-2xl font-black text-white">
            {mode === 'register' ? 'Face Registration' : 'Face Authentication'}
          </h2>
          <p className="text-gray-400 text-sm mt-2">
            {mode === 'register' 
               ? 'You must register your face securely to vote.' 
               : 'Look directly at the camera to authorize this vote.'}
          </p>
        </div>

        <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-gray-950 border border-gray-800 shadow-inner mb-6">
          <video 
             ref={videoRef} 
             autoPlay 
             muted 
             playsInline 
             className="w-full h-full object-cover transform -scale-x-100"
          ></video>
          
          {loadingMsg && (
            <div className="absolute inset-0 bg-gray-900/80 backdrop-blur-sm flex flex-col items-center justify-center z-10 transition-opacity">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-3"></div>
              <p className="text-indigo-400 font-bold text-sm tracking-wide animate-pulse">{loadingMsg}</p>
            </div>
          )}

          {/* Scanner UI overlay */}
          {!loadingMsg && (
             <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-indigo-500/30 rounded-2xl m-4">
                <div className="absolute top-0 w-full h-1 bg-indigo-500/50 shadow-[0_0_10px_rgba(99,102,241,0.5)] animate-[scan_3s_ease-in-out_infinite]"></div>
             </div>
          )}
        </div>

        <button 
          onClick={captureAndProcess}
          disabled={loadingMsg !== '' || capturing}
          className={`w-full py-4 rounded-xl font-bold text-lg transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${mode === 'register' ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-500/20' : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'}`}
        >
          {capturing ? 'Processing...' : (mode === 'register' ? 'Register Face' : 'Verify & Cast Vote')}
        </button>

      </div>
      <style>{`
         @keyframes scan {
            0% { top: 0%; opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { top: 100%; opacity: 0; }
         }
      `}</style>
    </div>
  );
}
