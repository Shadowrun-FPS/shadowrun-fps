"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FAQ_LIMITS, MAX_LIST_ITEMS } from "@/lib/faq-input";
import { splitPastedSteps } from "@/lib/faq-text";
import { cn } from "@/lib/utils";

export interface Step {
  id: string;
  text: string;
}

let lastStepId = 0;
export const newStep = (text = ""): Step => ({ id: `step-${++lastStepId}`, text });

interface StepsFieldProps {
  steps: Step[];
  onChange: (steps: Step[]) => void;
  /** Escape has to put a carried step back, not close the window. */
  onDraggingChange: (isDragging: boolean) => void;
  /** Says when pasted steps did not all fit. */
  onOverflow: () => void;
}

/** The steps of a fix: drag to reorder, Enter for the next, paste a whole list. */
export function StepsField({ steps, onChange, onDraggingChange, onOverflow }: StepsFieldProps) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const focusId = useRef<string | null>(null);

  useEffect(() => {
    if (!focusId.current) return;
    document.getElementById(focusId.current)?.focus();
    focusId.current = null;
  }, [steps]);

  const insertAfter = (index: number) => {
    if (steps.length >= MAX_LIST_ITEMS) return;
    const step = newStep();
    focusId.current = step.id;
    onChange([...steps.slice(0, index + 1), step, ...steps.slice(index + 1)]);
  };

  const remove = (index: number) => {
    focusId.current = steps[Math.max(0, index - 1)]?.id ?? null;
    onChange(steps.length > 1 ? steps.filter((_, i) => i !== index) : [newStep()]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, index: number) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      insertAfter(index);
    } else if (event.key === "Backspace" && !steps[index].text && steps.length > 1) {
      event.preventDefault();
      remove(index);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>, index: number) => {
    const pasted = event.clipboardData.getData("text");
    if (!pasted.includes("\n")) return;
    const lines = splitPastedSteps(pasted);
    if (lines.length === 0) return;
    event.preventDefault();

    const { selectionStart, selectionEnd } = event.currentTarget;
    const { text } = steps[index];
    lines[0] = text.slice(0, selectionStart ?? text.length) + lines[0];
    lines[lines.length - 1] += text.slice(selectionEnd ?? text.length);

    const added = lines.map((line, i) =>
      i === 0 ? { ...steps[index], text: line } : newStep(line)
    );
    const next = [...steps.slice(0, index), ...added, ...steps.slice(index + 1)];
    if (next.length > MAX_LIST_ITEMS) onOverflow();
    onChange(next.slice(0, MAX_LIST_ITEMS));
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    onDraggingChange(false);
    if (!over || active.id === over.id) return;
    const from = steps.findIndex((step) => step.id === active.id);
    const to = steps.findIndex((step) => step.id === over.id);
    onChange(arrayMove(steps, from, to));
  };

  return (
    <div className="space-y-2">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={() => onDraggingChange(true)}
        onDragCancel={() => onDraggingChange(false)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={steps.map((step) => step.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {steps.map((step, index) => (
              <StepRow
                key={step.id}
                step={step}
                number={index + 1}
                canDrag={steps.length > 1}
                onText={(text) =>
                  onChange(steps.map((entry) => (entry.id === step.id ? { ...entry, text } : entry)))
                }
                onKeyDown={(event) => handleKeyDown(event, index)}
                onPaste={(event) => handlePaste(event, index)}
                onRemove={() => remove(index)}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <Button
        type="button"
        variant="outline"
        onClick={() => insertAfter(steps.length - 1)}
        disabled={steps.length >= MAX_LIST_ITEMS}
        className="h-11 w-full gap-2 touch-manipulation sm:h-10 sm:w-auto"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add step
      </Button>
    </div>
  );
}

interface StepRowProps {
  step: Step;
  number: number;
  canDrag: boolean;
  onText: (text: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  onRemove: () => void;
}

function StepRow({ step, number, canDrag, onText, onKeyDown, onPaste, onRemove }: StepRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.id, disabled: !canDrag });
  const move = transform ? CSS.Translate.toString({ ...transform, x: 0 }) : "";

  // The box grows with its text, so a long step is never cut off.
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
  }, [step.text]);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: isDragging ? `${move} scale(1.02)` : move || undefined, transition }}
      className={cn(
        "relative flex items-center gap-1 rounded-md bg-background",
        isDragging && "z-10 shadow-xl shadow-black/70"
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Reorder step ${number}`}
        className={cn(
          "flex h-11 w-8 !min-w-0 shrink-0 touch-none items-center justify-center rounded-md text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-10",
          canDrag ? "cursor-grab hover:bg-muted hover:text-foreground" : "opacity-40"
        )}
      >
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </button>
      <Textarea
        ref={fieldRef}
        rows={1}
        id={step.id}
        value={step.text}
        maxLength={FAQ_LIMITS.item}
        // A step is one line of text, so typed or dropped breaks become spaces.
        onChange={(event) => onText(event.target.value.replace(/[\r\n]+/g, " "))}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        aria-label={`Step ${number}`}
        placeholder={`Step ${number}`}
        className="min-h-[44px] flex-1 resize-none overflow-hidden border-2 py-2.5 text-base leading-snug touch-manipulation transition-colors focus:border-primary/50 sm:min-h-[40px] sm:py-2 sm:text-sm"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onRemove}
        className="h-11 w-11 shrink-0 touch-manipulation text-muted-foreground hover:bg-red-500/15 hover:text-red-300 sm:h-10 sm:w-10"
        aria-label={`Remove step ${number}`}
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </Button>
    </li>
  );
}
