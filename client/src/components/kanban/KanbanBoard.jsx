import { DragDropProvider, useDraggable, useDroppable } from '@dnd-kit/react';
import { AlertTriangle, Calendar, GripVertical, User } from 'lucide-react';
import { formatDeadline, isTaskOverdue, PRIORITY_META } from '../../utils/taskStyles';
import Badge from '../common/Badge';

const DEFAULT_COLUMNS = [
  { id: 'todo', title: 'To Do', accent: 'bg-slate-400' },
  { id: 'in_progress', title: 'In Progress', accent: 'bg-amber-500' },
  { id: 'completed', title: 'Completed', accent: 'bg-emerald-500' },
];

function KanbanTaskCard({ task, onSelectTask }) {
  const taskId = task._id || task.id;
  const { ref, isDragging } = useDraggable({
    id: taskId,
  });

  const priorityKey = task.priority?.toLowerCase();
  const priorityMeta = PRIORITY_META[priorityKey];
  const overdue =
    typeof task.isOverdue === 'boolean'
      ? task.isOverdue
      : isTaskOverdue(task.deadline, task.status);

  return (
    <div
      ref={ref}
      className={`rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs transition-opacity ${
        isDragging
          ? 'cursor-grabbing opacity-50 ring-2 ring-indigo-500'
          : 'cursor-grab hover:border-slate-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        {onSelectTask ? (
          <button
            type="button"
            onClick={() => onSelectTask(task)}
            className="text-left text-sm font-medium text-slate-900 hover:text-indigo-600"
          >
            {task.title}
          </button>
        ) : (
          <p className="text-sm font-medium text-slate-900">{task.title}</p>
        )}
        <GripVertical className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {priorityMeta ? (
          <Badge label={priorityMeta.label} className={priorityMeta.badgeClass} />
        ) : task.priority ? (
          <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {task.priority}
          </span>
        ) : null}

        {overdue && (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
            <AlertTriangle className="h-2.5 w-2.5" />
            Overdue
          </span>
        )}
      </div>

      {(task.assignee?.name || task.deadline) && (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1 truncate">
            <User className="h-3 w-3 text-slate-400" />
            {task.assignee?.name || 'Unassigned'}
          </span>
          {task.deadline && (
            <span className={`inline-flex items-center gap-1 ${overdue ? 'font-semibold text-rose-600' : ''}`}>
              <Calendar className="h-3 w-3" />
              {formatDeadline(task.deadline)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function KanbanColumn({ column, tasks, onSelectTask }) {
  const { ref, isDropTarget } = useDroppable({
    id: column.id,
  });

  return (
    <div
      ref={ref}
      data-testid={`kanban-column-${column.id}`}
      className={`flex min-h-[280px] flex-col rounded-xl border p-4 transition-colors ${
        isDropTarget
          ? 'border-indigo-400 bg-indigo-50/50'
          : 'border-slate-200 bg-slate-100/70'
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${column.accent}`} />
          <h3 className="text-sm font-semibold text-slate-800">{column.title}</h3>
        </div>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
          {tasks.length}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5">
        {tasks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300/80 bg-white/60 p-4 text-center">
            <p className="text-xs text-slate-500">No tasks in {column.title}</p>
          </div>
        ) : (
          tasks.map((task) => (
            <KanbanTaskCard
              key={task._id || task.id}
              task={task}
              onSelectTask={onSelectTask}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Drag-and-drop Kanban board powered by @dnd-kit/react and persisted via onMoveTask.
 */
function KanbanBoard({
  columns = DEFAULT_COLUMNS,
  tasks = [],
  onMoveTask,
  onSelectTask,
}) {
  const handleDragEnd = (event) => {
    const { source, target } = event.operation || {};
    if (!source || !target || typeof onMoveTask !== 'function') {
      return;
    }
    const draggedTask = tasks.find((t) => (t._id || t.id) === source.id);
    if (draggedTask && draggedTask.status === target.id) {
      return;
    }
    onMoveTask(source.id, target.id);
  };

  return (
    <DragDropProvider onDragEnd={handleDragEnd}>
      <div className="grid gap-4 md:grid-cols-3">
        {columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasks.filter((task) => task.status === column.id)}
            onSelectTask={onSelectTask}
          />
        ))}
      </div>
    </DragDropProvider>
  );
}

export default KanbanBoard;
