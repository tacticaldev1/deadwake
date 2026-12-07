import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useMenuNavigation } from '../hooks/use-menu-navigation';
import { DialogueSequence, DialogueChoice, NPC_PORTRAITS } from '../game/dialogue';
import { PlayerProfile, resolveDialogueText } from '../game/profile';
import { FriendshipProgress } from '../game/friendship';
import { sfxButtonClick } from '../game/sfx';

// Voices that aren't villagers: no friendship meter, styled as narration.
const SPECIAL_SPEAKERS: Record<string, { emoji: string; color: string; name: string }> = {
  narrator: { emoji: '~', color: 'hsl(210, 15%, 70%)', name: '' },
  father: { emoji: '✎', color: 'hsl(40, 45%, 65%)', name: "Father's hand" },
};

interface DialogueBoxProps {
  sequence: DialogueSequence;
  onComplete: (action?: string) => void;
  onChoice?: (choice: DialogueChoice) => void;
  profile: PlayerProfile;
  villageName?: string;
  // Friendship meter for whoever is speaking — undefined for narrator/letter
  // sequences with no trackable NPC (see pickNpcDialogue's callers).
  friendshipProgress?: FriendshipProgress;
}

const DialogueBox: React.FC<DialogueBoxProps> = ({ sequence, onComplete, onChoice, profile, villageName, friendshipProgress }) => {
  const [lineIndex, setLineIndex] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(true);

  const currentLine = sequence.lines[lineIndex];
  const npcInfo = SPECIAL_SPEAKERS[currentLine?.speaker] || NPC_PORTRAITS[currentLine?.speaker] || { emoji: '?', color: 'hsl(0,0%,50%)', name: '???' };
  const isNarration = currentLine?.speaker === 'narrator' || currentLine?.speaker === 'father';
  const choicesRef = useRef<HTMLDivElement>(null);
  const resolvedText = currentLine ? resolveDialogueText(currentLine.text, profile, villageName) : '';
  const isChoiceLine = !isTyping && !!currentLine?.choices?.length;

  useEffect(() => {
    setLineIndex(0);
  }, [sequence]);

  useEffect(() => {
    if (!currentLine) return;
    setDisplayedText('');
    setIsTyping(true);
    let i = 0;
    const text = resolvedText;
    const interval = setInterval(() => {
      i++;
      setDisplayedText(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(interval);
        setIsTyping(false);
      }
    }, 30);
    return () => clearInterval(interval);
  }, [lineIndex, currentLine, resolvedText]);

  const handleAdvance = useCallback(() => {
    if (isChoiceLine) return;
    if (isTyping) {
      setDisplayedText(resolvedText);
      setIsTyping(false);
      return;
    }
    if (lineIndex < sequence.lines.length - 1) {
      setLineIndex(lineIndex + 1);
    } else {
      onComplete(sequence.onComplete);
    }
  }, [isTyping, isChoiceLine, lineIndex, sequence, resolvedText, onComplete]);

  const handleChoice = (choice: DialogueChoice) => {
    sfxButtonClick();
    onChoice?.(choice);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (e.repeat) return; // holding E shouldn't blast through a whole conversation
        handleAdvance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleAdvance]);

  useMenuNavigation(choicesRef, { active: isChoiceLine, autoFocus: true, armDelayMs: 650 });

  if (!currentLine) return null;

  return (
    <div className="absolute inset-x-0 bottom-0 z-50 p-4" onClick={isChoiceLine ? undefined : handleAdvance}>
      <div className="max-w-xl mx-auto">
        <div className="pixel-border bg-card/95 overflow-hidden animate-fade-in">
          {/* Speaker */}
          <div className="flex items-center gap-2 px-4 py-2 border-b-2 border-border bg-black/20">
            <span className="font-display text-xs" style={{ color: npcInfo.color, textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
              {npcInfo.emoji}
            </span>
            <span className="font-display text-xs" style={{ color: npcInfo.color, textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}>
              {npcInfo.name}
            </span>
            {sequence.lines.length > 1 && (
              <span className="font-display text-[7px] text-muted-foreground/70">{lineIndex + 1}/{sequence.lines.length}</span>
            )}
            {friendshipProgress && (
              <div className="ml-auto flex flex-col items-end gap-0.5 min-w-[84px]">
                <span className="font-display text-[6px] text-muted-foreground">
                  {friendshipProgress.tierName.toUpperCase()}
                  {friendshipProgress.nextThreshold != null ? ` ${friendshipProgress.level}/${friendshipProgress.nextThreshold}` : ' ★ MAX'}
                </span>
                <div className="w-full h-1.5 bg-muted/40 border border-border">
                  <div
                    className="h-full bg-primary transition-[width]"
                    style={{ width: `${friendshipProgress.pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Text */}
          <div className="px-4 py-3 min-h-[60px] flex items-center">
            <p className={`font-body text-xl leading-relaxed ${isNarration ? 'italic text-foreground/80' : 'text-foreground'}`}>
              {displayedText}
              {isTyping && <span className="animate-typewriter-cursor text-primary">_</span>}
            </p>
          </div>

          {/* Choices */}
          {isChoiceLine ? (
            <div ref={choicesRef} className="px-4 pb-4 flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
              {currentLine.choices!.map((choice, i) => (
                <button
                  key={i}
                  onClick={() => handleChoice(choice)}
                  className="text-left px-3 py-2 pixel-border bg-secondary/70 hover:bg-primary/30 hover:text-primary transition-colors font-body text-lg text-foreground pixel-btn"
                >
                  ▸ {choice.label}
                </button>
              ))}
              <span className="font-body text-xs text-muted-foreground text-right" data-nav-skip>W/S or ↑/↓ to choose · E to answer</span>
            </div>
          ) : (
            /* Prompt */
            <div className="px-4 pb-2 flex justify-end">
              <span className="font-body text-sm text-muted-foreground">
                {isTyping ? '[E / click]' : lineIndex < sequence.lines.length - 1 ? '[E · continue ▸]' : '[E · close ▸]'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DialogueBox;
