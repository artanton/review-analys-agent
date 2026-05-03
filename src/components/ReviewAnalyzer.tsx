import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { motion, AnimatePresence } from 'motion/react';
import { Upload, FileText, CheckCircle2, Download, Play, AlertCircle, RefreshCw, Layers } from 'lucide-react';
import { analyzeReviewWithFallback, analyzeReviewsBatch } from '../services/geminiService';
import { ReviewRow, AnalysisResult, ProcessingState, TrainingExample } from '../types';

const BATCH_SIZE = 15;

export default function ReviewAnalyzer() {
  const [state, setState] = useState<ProcessingState>({
    total: 0,
    processed: 0,
    results: [],
    isProcessing: false,
    error: null,
    trainingExamples: [],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const trainInputRef = useRef<HTMLInputElement>(null);
  const shouldStopRef = useRef(false);

  const handleStop = () => {
    shouldStopRef.current = true;
  };

  const handleTrainUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data as any[];
        const examples: TrainingExample[] = rows.map(row => ({
          id: row.id || row.ID || row.key || Math.random().toString(36).substr(2, 9),
          text: row.text || row.review || "",
          recommended: (parseInt(row.recommended) === 0 ? 0 : 1) as any,
          reviewer_segment: (row.reviewer_segment || "overall_wearability_and_value") as any
        })).filter(ex => ex.text).slice(0, 50); // Keep more for better matching if needed

        setState(prev => ({ ...prev, trainingExamples: examples }));
      }
    });
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setState(prev => ({ ...prev, error: null, results: [], processed: 0 }));

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data as any[];
        const formattedRows: ReviewRow[] = rows.map((row) => ({
          id: row.id || row.ID || Math.random().toString(36).substr(2, 9),
          text: row.text || row.review || row.content || Object.values(row)[0] as string,
        })).filter(row => row.text);

        if (formattedRows.length === 0) {
          setState(prev => ({ ...prev, error: "No valid reviews found. Ensure it has 'id' and 'text' columns." }));
          return;
        }

        setState(prev => ({ ...prev, total: formattedRows.length }));
        startProcessing(formattedRows, state.trainingExamples);
      },
      error: (error) => {
        setState(prev => ({ ...prev, error: `CSV Error: ${error.message}` }));
      }
    });
  };

  const startProcessing = async (rows: ReviewRow[], examples: TrainingExample[]) => {
    setState(prev => ({ ...prev, isProcessing: true, error: null }));
    shouldStopRef.current = false;
    const results: AnalysisResult[] = [];
    let processedCount = 0;

    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      if (shouldStopRef.current) {
        console.log("Analysis stopped by user");
        break;
      }

      const chunk = rows.slice(i, i + BATCH_SIZE);
      try {
        const batchResults = await analyzeReviewsBatch(chunk, examples);
        results.push(...batchResults);
        processedCount += chunk.length;

        setState(prev => ({
          ...prev,
          processed: processedCount,
          results: [...results]
        }));
      } catch (err: any) {
        console.error("Critical error in batch processing loop:", err);
        setState(prev => ({ ...prev, error: `Batch processing error: ${err?.message || "Unknown error"}` }));
        break;
      }
    }

    setState(prev => ({ ...prev, isProcessing: false }));
  };

  const exportToCSV = () => {
    const csvData = state.results.map(r => ({
      id: r.id,
      recommended: r.recommended,
      reviewer_segment: r.reviewer_segment
    }));

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'analysis_results.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const progress = state.total > 0 ? (state.processed / state.total) * 100 : 0;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8" id="analyzer-container">
      <header className="text-center space-y-4">
        <div className="inline-flex items-center justify-center p-3 bg-blue-100 text-blue-600 rounded-2xl mb-2">
          <Layers className="w-8 h-8" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-gray-900">Customer Intelligence Agent</h1>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Transform raw reviews into structured business insights. Upload your test.csv to predict loyalty and identify growth segments.
        </p>
      </header>

      {/* Main Action Area */}
      <div className="grid md:grid-cols-3 gap-8">
        {/* Upload Section */}
        <div className="md:col-span-1 space-y-6">
          {/* Training Upload (Optional) */}
          <div className="bg-blue-50 border border-blue-100 p-6 rounded-3xl space-y-4">
            <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4" />
              1. Training Knowledge (Few-Shot)
            </h3>
            <p className="text-xs text-blue-600 leading-relaxed">
              Upload <b>train.csv</b> to give the agent real-world examples. This significantly improves accuracy.
            </p>
            <input 
              type="file" 
              ref={trainInputRef}
              onChange={handleTrainUpload} 
              accept=".csv" 
              className="hidden" 
            />
            <button
              onClick={() => trainInputRef.current?.click()}
              className={`w-full py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2
                ${state.trainingExamples.length > 0 
                  ? 'bg-green-600 text-white shadow-lg shadow-green-100' 
                  : 'bg-emerald-600 text-white shadow-lg shadow-emerald-100'}`}
            >
              {state.trainingExamples.length > 0 
                ? <><CheckCircle2 className="w-4 h-4" /> Custom Examples Loaded</>
                : <><CheckCircle2 className="w-4 h-4" /> 16 Base Examples Active</>}
            </button>
            {state.trainingExamples.length === 0 && (
              <p className="text-[10px] text-blue-400 text-center uppercase tracking-tighter font-bold">
                * You can still upload train.csv to override defaults
              </p>
            )}
          </div>

          <div 
            className={`relative group border-2 border-dashed rounded-3xl p-8 text-center transition-all cursor-pointer bg-white
              ${state.isProcessing ? 'opacity-50 pointer-events-none' : 'hover:border-blue-400 hover:bg-blue-50'}
              ${state.total > 0 && !state.isProcessing ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}
            onClick={() => fileInputRef.current?.click()}
            id="dropzone"
          >
            <input 
              type="file" 
              ref={fileInputRef}
              onChange={handleFileUpload} 
              accept=".csv" 
              className="hidden" 
            />
            <div className="space-y-4">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto group-hover:bg-blue-100 transition-colors">
                <Upload className="w-8 h-8 text-gray-400 group-hover:text-blue-500" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 leading-tight">2. Upload test.csv</p>
                <p className="text-sm text-gray-500 mt-1">Start mass analysis</p>
              </div>
            </div>
          </div>

          {state.error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-50 text-red-700 rounded-2xl flex items-start gap-3 border border-red-100"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm">{state.error}</p>
            </motion.div>
          )}

          {state.total > 0 && (
            <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 space-y-4">
              <div className="flex justify-between items-center text-sm font-medium">
                <span className="text-gray-600">Processing Progress</span>
                <span className="text-blue-600 font-bold">{Math.round(progress)}%</span>
              </div>
              <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-blue-500"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                />
              </div>
              <div className="text-xs text-gray-500 flex justify-between uppercase tracking-wider">
                <span>{state.processed} analyzed</span>
                <span>{state.total} total</span>
              </div>

              {state.isProcessing && (
                <button
                  onClick={handleStop}
                  className="w-full py-3 px-6 bg-red-50 text-red-600 hover:bg-red-100 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all border border-red-100"
                  id="stop-btn"
                >
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Stop Analysis
                </button>
              )}

              {!state.isProcessing && state.processed === state.total && state.total > 0 && (
                <button
                  onClick={exportToCSV}
                  className="w-full py-4 px-6 bg-green-600 hover:bg-green-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg shadow-green-100"
                  id="download-btn"
                >
                  <Download className="w-5 h-5" />
                  Download submission.csv
                </button>
              )}
            </div>
          )}
        </div>

        {/* Results Preview Section */}
        <div className="md:col-span-2">
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden h-[600px] flex flex-col">
            <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-blue-500" />
                Real-time Analysis Preview
              </h2>
              {state.isProcessing && (
                <div className="flex items-center gap-2 text-sm text-blue-600 animate-pulse font-medium">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Agent is working...
                </div>
              )}
            </div>
            
            <div className="flex-1 overflow-auto p-4">
              {state.results.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4 p-8 text-center">
                  <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center">
                    <Layers className="w-10 h-10 opacity-20" />
                  </div>
                  <p className="max-w-[240px]">No data processed yet. Upload a file to start the analysis.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {[...state.results].reverse().map((result, idx) => (
                      <motion.div
                        key={result.id + idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="p-4 bg-gray-50 rounded-2xl border border-gray-100 flex items-start gap-4 hover:shadow-md transition-shadow group"
                      >
                        <div className={`mt-1 h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${result.recommended === 1 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-gray-400">ID: {result.id}</span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                              result.recommended === 1 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {result.recommended === 1 ? 'Advocate (1)' : 'Detractor (0)'}
                            </span>
                            <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-md text-[10px] font-bold uppercase tracking-wider">
                              {(result.reviewer_segment || "overall_wearability_and_value").replace(/_/g, ' ')}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )).slice(0, 50)} {/* Show last 50 for performance */}
                  </AnimatePresence>
                </div>
              )}
            </div>
            
            <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-center text-xs text-gray-400 italic">
              Showing the latest analysis results... {state.results.length} total processed.
            </div>
          </div>
        </div>
      </div>

      {/* Methodology Section */}
      <div className="bg-blue-600 rounded-[2rem] p-10 text-white shadow-2xl shadow-blue-200">
        <div className="grid md:grid-cols-3 gap-10">
          <div className="space-y-4">
            <div className="w-12 h-12 bg-blue-500/50 rounded-xl flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold">Smart Segmentation</h3>
            <p className="text-blue-100 text-sm leading-relaxed">
              Our agent automatically categorizes feedback into Fit, Quality, Style, or Value, allowing you to prioritize the right business decisions.
            </p>
          </div>
          <div className="space-y-4">
            <div className="w-12 h-12 bg-blue-500/50 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold">Loyalty Prediction</h3>
            <p className="text-blue-100 text-sm leading-relaxed">
              Using advanced NLP, we determine if a customer will become a brand advocate (1) or if they are at risk of churning (0).
            </p>
          </div>
          <div className="space-y-4">
            <div className="w-12 h-12 bg-blue-500/50 rounded-xl flex items-center justify-center">
              <Play className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold">Kaggle-Ready Results</h3>
            <p className="text-blue-100 text-sm leading-relaxed">
              Download your results in the strict CSV format required for sample_submission.csv, perfectly mapped to the challenge categories.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
