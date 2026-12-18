"use client";

/** What editors need on top of the list. Loaded only for them, drag library included. */
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  ArrowRightLeft,
  Edit,
  GripVertical,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RecentlyDeleted } from "@/components/ui/recently-deleted";
import { faqVersion } from "@/lib/faq-text";
import { cn } from "@/lib/utils";
import type { FAQ } from "@/types";
import type { FaqRowProps } from "./faq-row";

export { FAQDialog } from "./faq-dialog";

const MENU_ITEM = "min-h-[2.75rem] cursor-pointer gap-2 sm:min-h-0";

type RowParts = Pick<FaqRowProps, "handle" | "menu" | "rowRef" | "style" | "isDragging">;

interface EditableFaqGroupProps {
  /** The entries that can be moved among themselves, in display order. */
  faqs: FAQ[];
  /** False while searching, when positions on screen are not the real ones. */
  canReorder: boolean;
  /** True while a new order is being saved. */
  isSaving: boolean;
  onMove: (id: string, targetId: string) => void;
  onEdit: (faq: FAQ) => void;
  onDelete: (faq: FAQ) => void;
  /** Moves a fix between the main list and Original GFWL. */
  onSwitchVersion: (faq: FAQ) => void;
  renderRow: (faq: FAQ, parts: RowParts) => ReactNode;
}

/** One group of fixes: drag to reorder, and the rest in a menu. */
export function EditableFaqGroup(props: EditableFaqGroupProps) {
  const { faqs, onMove } = props;
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Spoken to screen reader users while they carry a row with the keyboard.
  const titleOf = (id: string | number) => faqs.find((faq) => faq._id === id)?.title ?? "fix";
  const placeOf = (id: string | number) => faqs.findIndex((faq) => faq._id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${titleOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${titleOf(active.id)} is over position ${placeOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${titleOf(active.id)} dropped at position ${placeOf(over.id)}.`
        : `${titleOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `${titleOf(active.id)} was not moved.`,
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) onMove(String(active.id), String(over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements }}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={faqs.map((faq) => faq._id)} strategy={verticalListSortingStrategy}>
        <ul>
          {faqs.map((faq, index) => (
            <SortableFaq key={faq._id} {...props} faq={faq} index={index} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function SortableFaq({
  faq,
  index,
  faqs,
  canReorder,
  isSaving,
  onMove,
  onEdit,
  onDelete,
  onSwitchVersion,
  renderRow,
}: EditableFaqGroupProps & { faq: FAQ; index: number }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: faq._id, disabled: !canReorder || isSaving });

  // Rows only travel up and down. The one being carried sits a little larger.
  const move = transform ? CSS.Translate.toString({ ...transform, x: 0 }) : "";

  const handle = canReorder ? (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`Reorder ${faq.title}`}
      className={cn(
        "group/handle flex w-11 shrink-0 touch-none items-center justify-center self-stretch focus:outline-none",
        isDragging ? "cursor-grabbing" : "cursor-grab"
      )}
    >
      {/* The highlight is smaller than the press area, so it stays clear of the title. */}
      <span className="flex h-8 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover/handle:bg-muted group-hover/handle:text-foreground group-focus-visible/handle:ring-2 group-focus-visible/handle:ring-ring">
        <GripVertical className="h-4 w-4" aria-hidden="true" />
      </span>
    </button>
  ) : undefined;

  const menu = (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="mr-1 h-11 w-11 shrink-0 touch-manipulation self-center sm:mr-2 sm:h-9 sm:w-9"
          aria-label={`Actions for ${faq.title}`}
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[11rem]">
        <DropdownMenuItem className={MENU_ITEM} onSelect={() => onEdit(faq)}>
          <Edit className="h-4 w-4" aria-hidden="true" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem className={MENU_ITEM} onSelect={() => onSwitchVersion(faq)}>
          <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
          {faqVersion(faq) === "gfwl" ? "Move to main list" : "Move to Original GFWL"}
        </DropdownMenuItem>
        {canReorder ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={MENU_ITEM}
              disabled={index === 0 || isSaving}
              onSelect={() => onMove(faq._id, faqs[0]._id)}
            >
              <ArrowUpToLine className="h-4 w-4" aria-hidden="true" />
              Move to top
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ITEM}
              disabled={index === 0 || isSaving}
              onSelect={() => onMove(faq._id, faqs[index - 1]._id)}
            >
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
              Move up
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ITEM}
              disabled={index === faqs.length - 1 || isSaving}
              onSelect={() => onMove(faq._id, faqs[index + 1]._id)}
            >
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
              Move down
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className={cn(MENU_ITEM, "text-red-400 focus:bg-red-500/15 focus:text-red-300")}
          onSelect={() => onDelete(faq)}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return renderRow(faq, {
    handle,
    menu,
    rowRef: setNodeRef,
    style: {
      transform: isDragging ? `${move} scale(1.02)` : move || undefined,
      transition,
    },
    isDragging,
  });
}

const faqUrl = (id: string) => `/api/faqs/${id}`;

export function DeletedFaqs(props: { version: number; onRestore: (id: string) => Promise<void> }) {
  return (
    <RecentlyDeleted
      {...props}
      listUrl="/api/faqs/deleted"
      itemUrl={faqUrl}
      noun="fix"
      consequence="will be removed."
    />
  );
}
