'use client';

import { useState } from 'react';
import { PROMPT_TEMPLATES, TemplateId } from '@/lib/ai/prompts/templates';

interface TemplateListProps {
  selectedTemplate: TemplateId;
  onSelectTemplate: (id: TemplateId) => void;
  customPrompt: string;
  onCustomPromptChange: (prompt: string) => void;
  disabled?: boolean;
}

const templateBg: Record<string, string> = {
  'white-studio': 'bg-gradient-to-br from-gray-50 to-gray-100',
  'living-room':  'bg-gradient-to-br from-amber-50 to-stone-100',
  'outdoor-garden': 'bg-gradient-to-br from-emerald-50 to-green-100',
  'luxury-marble': 'bg-gradient-to-br from-slate-50 to-gray-200',
  'dark-dramatic': 'bg-gradient-to-br from-gray-800 to-gray-900',
  'beach-summer': 'bg-gradient-to-br from-sky-100 to-amber-100',
  'tech-desk':    'bg-gradient-to-br from-neutral-800 to-zinc-900',
  'pastel-flat-lay': 'bg-gradient-to-br from-pink-50 to-rose-100',
  'custom':       'bg-gradient-to-br from-violet-50 to-purple-100',
};

export function TemplateList({ selectedTemplate, onSelectTemplate, customPrompt, onCustomPromptChange, disabled }: TemplateListProps) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-zinc-200 p-5 space-y-4">
      <h2 className="text-base font-bold text-zinc-900 tracking-tight">Step 2: Choose Style</h2>
      
      {/* Template Grid */}
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(PROMPT_TEMPLATES) as TemplateId[]).map((id) => {
          const template = PROMPT_TEMPLATES[id];
          const isSelected = selectedTemplate === id;
          const isDark = id === 'dark-dramatic' || id === 'tech-desk';
          
          return (
            <button
              key={id}
              type="button"
              onClick={() => !disabled && onSelectTemplate(id)}
              disabled={disabled}
              className={`
                relative rounded-xl p-3 text-left transition-all duration-200 border-2 group
                ${isSelected 
                  ? 'border-black shadow-md scale-[1.02]' 
                  : 'border-transparent hover:border-zinc-300 hover:scale-[1.01]'
                }
                ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                ${templateBg[id] || 'bg-zinc-50'}
              `}
            >
              {/* Check badge */}
              {isSelected && (
                <span className="absolute top-2 right-2 bg-black text-white rounded-full w-4 h-4 flex items-center justify-center">
                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
              )}
              
              <div className={`text-xl mb-1.5`}>{(template as any).emoji}</div>
              <div className={`font-bold text-xs leading-tight ${isDark ? 'text-white' : 'text-zinc-900'}`}>
                {template.name}
              </div>
              <div className={`text-[10px] mt-0.5 leading-tight line-clamp-2 ${isDark ? 'text-zinc-300' : 'text-zinc-500'}`}>
                {template.description}
              </div>
            </button>
          );
        })}
      </div>

      {/* Custom Prompt Textarea — shown only when custom is selected */}
      {selectedTemplate === 'custom' && (
        <div className="space-y-1.5 pt-1 animate-in slide-in-from-top-2 duration-300">
          <label className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
            <span>✏️</span> Your Custom Scene Description
          </label>
          <textarea
            value={customPrompt}
            onChange={(e) => onCustomPromptChange(e.target.value)}
            disabled={disabled}
            placeholder="e.g. A luxury perfume bottle placed on a reflective obsidian surface with rose petals, soft pink bokeh lighting, editorial fashion photography..."
            rows={4}
            className="w-full text-xs rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-zinc-800 placeholder-zinc-400 resize-none focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent transition-all disabled:opacity-50"
          />
          <p className="text-[10px] text-zinc-400">
            Describe lighting, surface, background, mood, and camera style for best results.
          </p>
        </div>
      )}
    </div>
  );
}
